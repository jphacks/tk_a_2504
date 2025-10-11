# backend/api/user_routes.py

from fastapi import APIRouter, HTTPException, Depends
from auth import get_current_user
from database import get_db

# ★ 先頭で router を定義（Pylance対策）
router = APIRouter(prefix="", tags=["users"])


# ----------------------------
# Notifications
# ----------------------------
@router.get("/me/notifications")
async def my_notifications(current_user = Depends(get_current_user)):
    db = get_db()
    res = db.table("notifications").select("*")\
        .eq("user_id", current_user["id"])\
        .order("created_at", desc=True)\
        .limit(50).execute()
    return res.data or []

@router.post("/me/notifications/{notif_id}/read")
async def read_notification(notif_id: str, current_user = Depends(get_current_user)):
    db = get_db()
    n = db.table("notifications").select("user_id").eq("id", notif_id).maybe_single().execute()
    if not n.data:
        raise HTTPException(status_code=404, detail="Notification not found")
    if n.data["user_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    db.table("notifications").update({"is_read": True}).eq("id", notif_id).execute()
    return {"ok": True}


# ----------------------------
# Matches
# ----------------------------
@router.get("/me/matches")
async def get_my_matches(current_user = Depends(get_current_user)):
    """
    自分が関わるマッチ一覧（募集者としてのマッチ + ヘルパーとしてのマッチ）
    - matches(post_id, helper_id, reserved_extra, started_at, id)
    - posts(id, owner_id, title, status)
    """
    db = get_db()

    # 自分がオーナーの投稿ID一覧
    owner_posts_res = db.table("posts").select("id").eq("owner_id", current_user["id"]).execute()
    owner_post_ids = [p["id"] for p in (owner_posts_res.data or [])]

    # オーナー側（自分の投稿に対するマッチ）
    mine_owner = []
    if owner_post_ids:
        mine_owner = db.table("matches").select("""
            *,
            post:posts(id, title, status, owner_id)
        """).in_("post_id", owner_post_ids).execute().data or []

    # ヘルパー側（自分がhelperのマッチ）
    mine_helper = db.table("matches").select("""
        *,
        post:posts(id, title, status, owner_id)
    """).eq("helper_id", current_user["id"]).execute().data or []

    rows = mine_owner + mine_helper

    # partner_id 付与
    out = []
    for r in rows:
        post = r.get("post") or {}
        owner_id = post.get("owner_id")
        helper_id = r.get("helper_id")
        partner_id = helper_id if owner_id == current_user["id"] else owner_id
        out.append({
            "post_id": r.get("post_id"),
            "match_id": r.get("id"),
            "title": post.get("title"),
            "status": post.get("status"),
            "partner_id": partner_id,
            "reserved_extra": r.get("reserved_extra"),
            "started_at": r.get("started_at"),
        })
    return out


# ----------------------------
# Profiles / Posts / Ratings / Badges
# ----------------------------
@router.get("/profiles/{user_id}")
async def get_profile(user_id: str):
    db = get_db()
    result = db.table("profiles").select("*").eq("user_id", user_id).maybe_single().execute()
    if not result or not getattr(result, "data", None):
        raise HTTPException(status_code=404, detail="Profile not found")

    profile = result.data

    # badges 付与
    badges_res = db.table("user_badges").select("*, badge:badges(*)").eq("user_id", user_id).execute()
    profile["badges"] = badges_res.data or []

    # rating 集計
    ratings_res = db.table("ratings").select("score").eq("ratee_id", user_id).execute()
    ratings = ratings_res.data or []
    if ratings:
        scores = [r["score"] for r in ratings if r.get("score") is not None]
        avg = (sum(scores) / len(scores)) if scores else None
    else:
        avg = None
    profile["rating_avg"] = avg
    profile["rating_count"] = len(ratings)

    return profile


@router.get("/users/{user_id}/posts")
async def get_user_posts(user_id: str):
    db = get_db()
    result = db.table("posts").select(
        "*, genres:post_genres(genre:genres(*))"
    ).eq("owner_id", user_id).order("created_at", desc=True).execute()

    posts = result.data or []
    for post in posts:
        if post.get("genres"):
            post["genres"] = [g["genre"] for g in post["genres"]]
    return posts


@router.get("/users/{user_id}/helped_posts")
async def get_user_helped_posts(user_id: str):
    """
    ユーザーがヘルパーとして関与した（matchesテーブル）投稿一覧
    """
    db = get_db()
    matches = db.table("matches").select(
        "post_id, reserved_extra, started_at"
    ).eq("helper_id", user_id).execute()

    match_rows = matches.data or []
    posts = []
    for m in match_rows:
        p = db.table("posts").select(
            "*, genres:post_genres(genre:genres(*))"
        ).eq("id", m["post_id"]).maybe_single().execute()

        if p and getattr(p, "data", None):
            post = p.data
            if post.get("genres"):
                post["genres"] = [g["genre"] for g in post["genres"]]
            post["match_info"] = {
                "reserved_extra": m.get("reserved_extra"),
                "started_at": m.get("started_at"),
            }
            posts.append(post)
    return posts


@router.get("/users/{user_id}/ratings")
async def get_user_ratings(user_id: str):
    db = get_db()
    result = db.table("ratings").select("*").eq("ratee_id", user_id)\
        .order("created_at", desc=True).execute()
    return result.data or []


@router.get("/users/{user_id}/badges")
async def get_user_badges(user_id: str):
    db = get_db()
    result = db.table("user_badges").select(
        "*, badge:badges(*)"
    ).eq("user_id", user_id).order("granted_at", desc=True).execute()
    return result.data or []

@router.get("/users/{user_id}/applications")
async def get_user_applications(user_id: str, current_user = Depends(get_current_user)):
    db = get_db()
    if user_id != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    # 1) 応募行を取得
    apps_res = db.table("applications").select(
        "id, post_id, applicant_id, message, status, created_at"
    ).eq("applicant_id", user_id).order("created_at", desc=True).execute()
    apps = apps_res.data or []
    if not apps:
        return []

    # 2) 応募先 post_id を一括収集して posts を一括取得
    post_ids = list({a["post_id"] for a in apps if a.get("post_id")})
    posts_map = {}
    if post_ids:
        posts_res = db.table("posts").select("id, title, status, owner_id").in_("id", post_ids).execute()
        for p in (posts_res.data or []):
            posts_map[p["id"]] = p

    # 3) マージして返す（必ず post を付ける。無い場合は None）
    out = []
    for a in apps:
        post = posts_map.get(a["post_id"])
        out.append({
            **a,
            "post": post  # -> フロントで a.post?.title を安全に参照できる
        })
    return out