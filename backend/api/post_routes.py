from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional, List
from models import PostCreate, Post
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/posts", tags=["posts"])

@router.get("", response_model=List[Post])
async def get_posts(
    q: Optional[str] = None,
    genre_ids: Optional[List[str]] = Query(None),
    min_reward: Optional[int] = None,
    deadline_to: Optional[str] = None,
    is_meet: Optional[bool] = None,
    sort: str = "new"
):
    db = get_db()
    query = db.table("posts").select("""
        *,
        owner:profiles!posts_owner_id_fkey(*),
        genres:post_genres(genre:genres(*))
    """).eq("status", "OPEN")

    if is_meet is not None:
        query = query.eq("is_meet", is_meet)

    if min_reward:
        query = query.gte("extra_reward", min_reward - 10)

    if deadline_to:
        query = query.lte("deadline", deadline_to)

    if sort == "new":
        query = query.order("created_at", desc=True)
    elif sort == "deadline":
        query = query.order("deadline", desc=False)
    elif sort == "reward":
        query = query.order("extra_reward", desc=True)

    result = query.execute()
    posts = result.data or []

    for post in posts:
        if post.get("genres"):
            post["genres"] = [g["genre"] for g in post["genres"]]

    if q:
        posts = [p for p in posts if q.lower() in p["title"].lower() or q.lower() in p["description"].lower()]

    if genre_ids:
        posts = [p for p in posts if any(g["id"] in genre_ids for g in (p.get("genres") or []))]

    return posts

@router.get("/{post_id}", response_model=Post)
async def get_post(post_id: str):
    db = get_db()
    result = db.table("posts").select("""
        *,
        owner:profiles!posts_owner_id_fkey(*),
        genres:post_genres(genre:genres(*))
    """).eq("id", post_id).maybe_single().execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="Post not found")

    post = result.data
    if post.get("genres"):
        post["genres"] = [g["genre"] for g in post["genres"]]

    return post

@router.post("", response_model=Post)
async def create_post(post: PostCreate, current_user = Depends(get_current_user)):
    db = get_db()

    profile = db.table("profiles").select("points").eq("user_id", current_user["id"]).single().execute()
    if profile.data["points"] < post.extra_reward:
        raise HTTPException(status_code=400, detail="Insufficient points")

    post_data = {
        "owner_id": current_user["id"],
        "title": post.title,
        "description": post.description,
        "is_meet": post.is_meet,
        "address": post.address or "",
        "lat": post.lat,
        "lng": post.lng,
        "deadline": post.deadline.isoformat(),
        "extra_reward": post.extra_reward,
        "gender_display": post.gender_display
    }

    result = db.table("posts").insert(post_data).execute()
    new_post = result.data[0]

    if post.genre_ids:
        genre_inserts = [{"post_id": new_post["id"], "genre_id": gid} for gid in post.genre_ids]
        db.table("post_genres").insert(genre_inserts).execute()

    return await get_post(new_post["id"])

@router.delete("/{post_id}")
async def delete_post(post_id: str, current_user = Depends(get_current_user)):
    db = get_db()

    post = db.table("posts").select("owner_id").eq("id", post_id).maybe_single().execute()
    if not post.data:
        raise HTTPException(status_code=404, detail="Post not found")

    if post.data["owner_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")

    db.table("posts").delete().eq("id", post_id).execute()
    return {"message": "Post deleted"}
