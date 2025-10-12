from fastapi import APIRouter, HTTPException, Depends
from typing import List
from models import ApplicationCreate, Application
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/applications", tags=["applications"])

@router.post("/posts/{post_id}/apply")
async def apply_to_post(post_id: str, application: ApplicationCreate, current_user = Depends(get_current_user)):
    db = get_db()
    try:
        # 1) 投稿の存在＆状態チェック（OPEN 以外は応募不可にする）
        post_res = db.table("posts").select("*").eq("id", post_id).maybe_single().execute()
        if getattr(post_res, "error", None):
            raise HTTPException(status_code=500, detail=f"DB error(posts): {post_res.error}")
        post = getattr(post_res, "data", None)
        if not post:
            raise HTTPException(status_code=404, detail="Post not found")
        if post.get("status") not in (None, "OPEN"):
            raise HTTPException(status_code=409, detail="Post is not open for applications")

        # 2) 自分応募禁止
        if post.get("owner_id") == current_user["id"]:
            raise HTTPException(status_code=400, detail="Cannot apply to your own post")

        # 3) 重複応募チェック（応募者単位）
        ex_res = (
            db.table("applications")
              .select("id,status")
              .eq("post_id", post_id)
              .eq("applicant_id", current_user["id"])
              .maybe_single()
              .execute()
        )
        if getattr(ex_res, "error", None):
            raise HTTPException(status_code=500, detail=f"DB error(applications select): {ex_res.error}")
        if getattr(ex_res, "data", None):
            raise HTTPException(status_code=409, detail="Already applied")

                # 4) 挿入
        ins_res = db.table("applications").insert({
            "post_id": post_id,
            "applicant_id": current_user["id"],
            "message": getattr(application, "message", None),
        }).execute()
        if getattr(ins_res, "error", None):
            raise HTTPException(status_code=400, detail=f"DB error(applications insert): {ins_res.error}")
        rows = getattr(ins_res, "data", None) or []
        if not rows:
            raise HTTPException(status_code=500, detail="Insert returned no rows")

        # 🔔 投稿者に即時通知（承認不要）
        db.table("notifications").insert({
            "user_id": post["owner_id"],
            "type": "application_received",
            "title": "新しい応募がありました",
            "body": "応募メッセージを確認してチャットを開始できます。",
            "ref_kind": "post",
            "ref_id": post_id,
        }).execute()

        # 💬 チャット（post_id で 1:1 想定）を作成 or 既存チェック
        chat_existing = db.table("chats").select("id").eq("post_id", post_id).maybe_single().execute()
        if not chat_existing.data:
            db.table("chats").insert({
                "post_id": post_id,
                "helper_id": current_user["id"]  # 応募者
            }).execute()

        return rows[0]

        # 5) 投稿者へ通知（応募が来たことを即時通知）
        applicant_name = (current_user.get("name") or current_user.get("email") or "ユーザー")
        nres = db.table("notifications").insert({
            "user_id": post["owner_id"],
            "type": "application_received",
            "title": "新しい応募がありました",
            "body": f"{applicant_name} さんから応募が届きました。チャットを開始できます。",
            "ref_kind": "post",
            "ref_id": post_id,
        }).execute()
        # 失敗しても応募自体は成功扱い
        if getattr(nres, "error", None):
            import logging; logging.warning(f"notify(owner) failed: {nres.error}")

        # 6) 応募者にも「チャット開始可」を通知（任意：付けておくと双方にわかりやすい）
        nres2 = db.table("notifications").insert({
            "user_id": current_user["id"],
            "type": "application_auto_approved",
            "title": "応募が受け付けられました",
            "body": "チャットが開始できる状態になりました。",
            "ref_kind": "post",
            "ref_id": post_id,
        }).execute()
        if getattr(nres2, "error", None):
            import logging; logging.warning(f"notify(applicant) failed: {nres2.error}")

        # 7) 投稿状態を IN_PROGRESS に更新（承認なしで即チャット可にするため）
        #    複数応募の同時到着競合を避ける目的で、status が OPEN の時のみ更新
        up_post = db.table("posts").update({"status": "IN_PROGRESS"}).eq("id", post_id).eq("status", "OPEN").execute()
        if getattr(up_post, "error", None):
            import logging; logging.warning(f"post status update failed: {up_post.error}")

        # 8) マッチを作成（ポイントの仮押さえをしない版）
        #    もし extra_reward の事前リザーブが要るなら、approve の処理をここへ移植する
        mres = db.table("matches").insert({
            "post_id": post_id,
            "helper_id": current_user["id"],
            "reserved_extra": 0,  # ここではポイントを確保しない運用
        }).execute()
        if getattr(mres, "error", None):
            import logging; logging.warning(f"match create failed: {mres.error}")

        # 9) チャットが無ければ作成（1:1想定）
        chat_existing = db.table("chats").select("id").eq("post_id", post_id).maybe_single().execute()
        if not getattr(chat_existing, "data", None):
            cres = db.table("chats").insert({
                "post_id": post_id,
                "helper_id": current_user["id"],
            }).execute()
            if getattr(cres, "error", None):
                import logging; logging.warning(f"chat create failed: {cres.error}")

        return app_row

    except HTTPException:
        raise
    except Exception as e:
        import traceback; traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Server error: {e}")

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
