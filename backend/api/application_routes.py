from fastapi import APIRouter, HTTPException, Depends
from typing import List
from models import ApplicationCreate, Application
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/applications", tags=["applications"])

@router.post("/posts/{post_id}/apply", response_model=Application)
async def apply_to_post(post_id: str, application: ApplicationCreate, current_user = Depends(get_current_user)):
    db = get_db()

    post = db.table("posts").select("*").eq("id", post_id).maybe_single().execute()
    if not post.data:
        raise HTTPException(status_code=404, detail="Post not found")

    if post.data["owner_id"] == current_user["id"]:
        raise HTTPException(status_code=400, detail="Cannot apply to your own post")

    app_data = {
        "post_id": post_id,
        "applicant_id": current_user["id"],
        "message": application.message
    }

    result = db.table("applications").insert(app_data).execute()
    return result.data[0]

@router.get("/posts/{post_id}", response_model=List[Application])
async def get_applications(post_id: str, current_user = Depends(get_current_user)):
    db = get_db()

    post = db.table("posts").select("owner_id").eq("id", post_id).maybe_single().execute()
    if not post.data:
        raise HTTPException(status_code=404, detail="Post not found")

    if post.data["owner_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    result = db.table("applications").select("""
        *,
        applicant:profiles!applications_applicant_id_fkey(*)
    """).eq("post_id", post_id).order("created_at", desc=True).execute()

    return result.data or []

@router.post("/{application_id}/approve")
async def approve_application(application_id: str, current_user = Depends(get_current_user)):
    db = get_db()

    app = db.table("applications").select("*, post:posts(*)").eq("id", application_id).maybe_single().execute()
    if not app.data:
        raise HTTPException(status_code=404, detail="Application not found")

    post = app.data["post"]
    if post["owner_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    profile = db.table("profiles").select("points").eq("user_id", current_user["id"]).single().execute()
    if profile.data["points"] < post["extra_reward"]:
        raise HTTPException(status_code=400, detail="Insufficient points")

    db.table("profiles").update({
        "points": profile.data["points"] - post["extra_reward"]
    }).eq("user_id", current_user["id"]).execute()

    db.table("point_transactions").insert({
        "user_id": current_user["id"],
        "delta": -post["extra_reward"],
        "reason": "RESERVE",
        "ref_id": post["id"]
    }).execute()

    db.table("applications").update({"status": "APPROVED"}).eq("id", application_id).execute()

    db.table("posts").update({"status": "MATCHED"}).eq("id", app.data["post_id"]).execute()

    db.table("matches").insert({
        "post_id": app.data["post_id"],
        "helper_id": app.data["applicant_id"],
        "reserved_extra": post["extra_reward"]
    }).execute()

    db.table("chats").insert({
        "post_id": app.data["post_id"],
        "helper_id": app.data["applicant_id"]
    }).execute()

    return {"message": "Application approved"}


# ------------------------------
# ✅ ここから“追加”分（必要最小限）
# Bさんのプロフィール「受けた依頼」表示用API
# /applications/helped_posts/{user_id}
# ------------------------------
@router.get("/helped_posts/{user_id}")
async def get_helped_posts(user_id: str, current_user = Depends(get_current_user)):
    """
    指定user_id（=応募者）の「受けた依頼(Post一覧)」を返す。
    - 認可: 自分自身の一覧のみ取得可（必要に応じて緩めてもOK）
    """
    if user_id != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    db = get_db()

    # 応募済みのpost_id一覧を取得
    apps = db.table("applications").select("post_id").eq("applicant_id", user_id).execute()
    app_rows = apps.data or []
    post_ids = [row["post_id"] for row in app_rows]

    if not post_ids:
        return []

    # 対象Postを取得（必要ならownerのプロファイルもjoin可能）
    posts = db.table("posts").select("""
        *
    """).in_("id", post_ids).order("created_at", desc=True).execute()

    return posts.data or []
