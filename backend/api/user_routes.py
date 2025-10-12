from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="", tags=["users"])


@router.get("/profiles/{user_id}")
async def get_profile(user_id: str):
    db = get_db()
    result = db.table("profiles").select("*").eq("user_id", user_id).maybe_single().execute()
    if not result or not getattr(result, "data", None):
        raise HTTPException(status_code=404, detail="Profile not found")

    profile = result.data

    # attach badges
    badges_res = db.table("user_badges").select("*, badge:badges(*)").eq("user_id", user_id).execute()
    profile["badges"] = badges_res.data or []

    # average rating and rating count
    ratings_res = db.table("ratings").select("score").eq("ratee_id", user_id).execute()
    ratings = ratings_res.data or []
    if ratings:
        scores = [r["score"] for r in ratings if r.get("score") is not None]
        avg = sum(scores) / len(scores) if scores else None
    else:
        avg = None
    profile["rating_avg"] = avg
    profile["rating_count"] = len(ratings)

    return profile


@router.get("/users/{user_id}/posts")
async def get_user_posts(user_id: str):
    db = get_db()
    result = db.table("posts").select("*, genres:post_genres(genre:genres(*))").eq("owner_id", user_id).order("created_at", desc=True).execute()
    posts = result.data or []
    for post in posts:
        if post.get("genres"):
            post["genres"] = [g["genre"] for g in post["genres"]]
    return posts


@router.get("/users/{user_id}/helped_posts")
async def get_user_helped_posts(user_id: str):
    """ユーザーがヘルパーとして関与した（matchesテーブル）投稿を返す"""
    db = get_db()
    # join matches -> posts
    # supabase client doesn't support complex SQL joins easily here, so fetch matches then related posts
    matches = db.table("matches").select("post_id, reserved_extra, started_at").eq("helper_id", user_id).execute()
    match_rows = matches.data or []
    posts = []
    for m in match_rows:
        p = db.table("posts").select("*, genres:post_genres(genre:genres(*))").eq("id", m["post_id"]).maybe_single().execute()
        if p and getattr(p, "data", None):
            post = p.data
            if post.get("genres"):
                post["genres"] = [g["genre"] for g in post["genres"]]
            post["match_info"] = {"reserved_extra": m.get("reserved_extra"), "started_at": m.get("started_at")}
            posts.append(post)
    return posts


@router.get("/users/{user_id}/ratings")
async def get_user_ratings(user_id: str):
    db = get_db()
    result = db.table("ratings").select("*").eq("ratee_id", user_id).order("created_at", desc=True).execute()
    return result.data or []


@router.get("/users/{user_id}/badges")
async def get_user_badges(user_id: str):
    db = get_db()
    result = db.table("user_badges").select("*, badge:badges(*)").eq("user_id", user_id).order("granted_at", desc=True).execute()
    return result.data or []
