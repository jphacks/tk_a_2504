from fastapi import APIRouter, HTTPException, Depends
from typing import List
from models import MessageCreate, Message, RatingCreate
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/chats", tags=["chats"])

@router.get("/{post_id}/messages", response_model=List[Message])
async def get_messages(post_id: str, current_user = Depends(get_current_user)):
    db = get_db()

    chat = db.table("chats").select("id, helper_id, post:posts(owner_id)").eq("post_id", post_id).maybe_single().execute()

    if not chat.data:
        return []

    post_owner = chat.data["post"]["owner_id"]
    helper = chat.data["helper_id"]

    if current_user["id"] not in [post_owner, helper]:
        raise HTTPException(status_code=403, detail="Not authorized")

    result = db.table("messages").select("""
        *,
        sender:profiles!messages_sender_id_fkey(*)
    """).eq("chat_id", chat.data["id"]).order("created_at", desc=False).execute()

    return result.data or []

@router.post("/{post_id}/messages", response_model=Message)
async def send_message(post_id: str, message: MessageCreate, current_user = Depends(get_current_user)):
    db = get_db()

    chat = db.table("chats").select("id, helper_id, post:posts(owner_id)").eq("post_id", post_id).maybe_single().execute()

    if not chat.data:
        raise HTTPException(status_code=404, detail="Chat not found")

    post_owner = chat.data["post"]["owner_id"]
    helper = chat.data["helper_id"]

    if current_user["id"] not in [post_owner, helper]:
        raise HTTPException(status_code=403, detail="Not authorized")

    msg_data = {
        "chat_id": chat.data["id"],
        "sender_id": current_user["id"],
        "text": message.text
    }

    result = db.table("messages").insert(msg_data).execute()

    # メッセージ送信時の通知（相手へ）
    peer_id = post_owner if current_user["id"] == helper else helper
    db.table("notifications").insert({
        "user_id": peer_id,
        "type": "new_message",
        "title": "新着メッセージ",
        "body": message.text[:100] if message.text else "",
        "ref_kind": "post",
        "ref_id": post_id,
    }).execute()

    return result.data[0]

@router.post("/{post_id}/complete")
async def complete_post(post_id: str, current_user = Depends(get_current_user)):
    db = get_db()

    post = db.table("posts").select("owner_id").eq("id", post_id).maybe_single().execute()
    if not post.data:
        raise HTTPException(status_code=404, detail="Post not found")

    db.table("posts").update({"status": "IN_PROGRESS"}).eq("id", post_id).execute()

    return {"message": "Post marked for completion"}

@router.post("/{post_id}/rate")
async def rate_user(post_id: str, rating: RatingCreate, current_user = Depends(get_current_user)):
    db = get_db()

    rating_data = {
        "post_id": post_id,
        "rater_id": current_user["id"],
        "ratee_id": rating.ratee_id,
        "score": rating.score,
        "comment": rating.comment
    }

    db.table("ratings").insert(rating_data).execute()

    ratings = db.table("ratings").select("*").eq("post_id", post_id).execute()

    if len(ratings.data) == 2:
        match = db.table("matches").select("*").eq("post_id", post_id).maybe_single().execute()

        if match.data:
            total_reward = 10 + match.data["reserved_extra"]

            helper_profile = db.table("profiles").select("points").eq("user_id", match.data["helper_id"]).single().execute()
            db.table("profiles").update({
                "points": helper_profile.data["points"] + total_reward
            }).eq("user_id", match.data["helper_id"]).execute()

            db.table("point_transactions").insert({
                "user_id": match.data["helper_id"],
                "delta": total_reward,
                "reason": "REWARD",
                "ref_id": post_id
            }).execute()

            db.table("posts").update({"status": "COMPLETED"}).eq("id", post_id).execute()

            db.table("chats").update({"closed_at": "now()"}).eq("post_id", post_id).execute()

    return {"message": "Rating submitted"}
