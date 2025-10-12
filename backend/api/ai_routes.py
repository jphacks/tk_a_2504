from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
from datetime import datetime
from pathlib import Path
import re

from config import settings              # ← backend. なし
from reco.models import Recommender      # ← backend. なし
from models import AIRecommendation, AIWritingRequest, AIWritingSuggestion
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/ai", tags=["ai"])

# ===== Recommender のロード =====
RECO = None
RECO_LOAD_ERROR = None
try:
    # settings.model_dir が未定義/空なら backend/model_store を使う
    model_dir = getattr(settings, "model_dir", None) or str(
        Path(__file__).resolve().parents[1] / "model_store"
    )
    RECO = Recommender(model_dir)
    print(f"[ai] Recommender loaded from: {model_dir}")
except Exception as e:
    RECO_LOAD_ERROR = e
    print(f"[ai] Recommender load failed: {e}  (fallback to heuristic)")

# ---------- プロフィール安全取得 ----------
def _get_profile(db, user_id: str) -> Dict[str, Any]:
    res = (
        db.table("profiles")
        .select("*")
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )
    if res and getattr(res, "data", None):
        return res.data
    return {}

# ---------- 投稿の埋め込み選択子 ----------
_POST_SELECT = """
    *,
    owner:profiles!posts_owner_id_fkey(*),
    genres:post_genres(genre:genres(*))
"""

# ---------- ヒューリスティック ----------
def _heuristic_score_and_reason(post: Dict[str, Any], profile: Dict[str, Any]) -> (float, str):
    score = 0.0
    reasons = []

    post_genres = [g["genre"]["name"] for g in (post.get("genres") or [])]
    skilled = profile.get("skilled_genres") or []
    skill_match = [g for g in post_genres if g in skilled]
    if skill_match:
        score += 4 * (len(skill_match) / max(len(post_genres), 1))
        reasons.append(f'得意ジャンル「{skill_match[0]}」一致')

    if post.get("is_meet") and post.get("lat") and post.get("lng"):
        distance = 5  # ダミー
        score += 3 / (1 + distance / 5)
        reasons.append(f'距離{distance}km')
    elif not post.get("is_meet"):
        score += 2.4
        reasons.append('非対面で参加しやすい')

    try:
        deadline = datetime.fromisoformat(post["deadline"])
        days_until = (deadline - datetime.now()).days
        if days_until <= 3:
            score += 2
            reasons.append('締切が近い')
    except Exception:
        pass

    try:
        score += (post.get("extra_reward") or 0) / 50
    except Exception:
        pass

    return score, ("・".join(reasons[:2]) if reasons else "新しい挑戦")

def _sort_posts_by_id_order(posts: List[Dict[str, Any]], id_order: List[str]) -> List[Dict[str, Any]]:
    pos = {pid: i for i, pid in enumerate(id_order)}
    return sorted(posts, key=lambda p: pos.get(p["id"], 10**12))

def _business_filter(user_id: str, posts: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    filtered = [p for p in posts if p.get("owner_id") != user_id]
    out = []
    for p in filtered:
        try:
            deadline = datetime.fromisoformat(p["deadline"])
            if deadline >= datetime.now():
                out.append(p)
        except Exception:
            out.append(p)
    return out

@router.get("/recommendations", response_model=List[AIRecommendation])
async def get_recommendations(current_user=Depends(get_current_user)):
    if not current_user:
        raise HTTPException(401, "Unauthorized")

    db = get_db()
    user_id = current_user["id"] if isinstance(current_user, dict) else getattr(current_user, "id", None)
    if not user_id:
        raise HTTPException(401, "Unauthorized")

    profile = _get_profile(db, user_id)

    # A) モデルが使えるとき
    if RECO is not None:
        try:
            top_ids = RECO.topk_for_user(user_id, k=20)
            if top_ids:
                posts_res = (
                    db.table("posts")
                    .select(_POST_SELECT)
                    .in_("id", top_ids)
                    .eq("status", "OPEN")
                    .execute()
                )
                posts = posts_res.data or []
                posts = _sort_posts_by_id_order(posts, top_ids)
                posts = _business_filter(user_id, posts)

                recs: List[AIRecommendation] = []
                for rank, p in enumerate(posts[:10]):
                    _, reason = _heuristic_score_and_reason(p, profile)
                    pseudo_score = max(0.0, 5.0 - rank * 0.3)
                    if p.get("genres"):
                        p["genres"] = [g["genre"] for g in p["genres"]]
                    recs.append({
                        "post_id": p["id"],
                        "post": p,
                        "score": float(pseudo_score),
                        "reason": reason or "AI推定上位"
                    })
                return recs[:5]
        except Exception:
            pass  # フォールバックへ

    # B) フォールバック
    posts_res = (
        db.table("posts")
        .select(_POST_SELECT)
        .eq("status", "OPEN")
        .limit(50)
        .execute()
    )
    posts = posts_res.data or []
    posts = _business_filter(user_id, posts)

    recommendations: List[AIRecommendation] = []
    for p in posts:
        if p.get("genres"):
            p["genres"] = [g["genre"] for g in p["genres"]]
        score, reason = _heuristic_score_and_reason(p, profile)
        recommendations.append({
            "post_id": p["id"],
            "post": p,
            "score": float(score),
            "reason": reason
        })

    recommendations.sort(key=lambda x: x["score"], reverse=True)
    return recommendations[:5]

@router.post("/writing-assist", response_model=AIWritingSuggestion)
async def writing_assist(request: AIWritingRequest):
    dangerous = [
        r'\d{2,4}-\d{2,4}-\d{4}',  # 電話
        r'\d{10,11}',              # 10-11桁
        r'@\w+',                   # SNS
        r'line.*id',               # LINE
    ]
    has_danger = any(
        re.search(p, request.title, re.IGNORECASE) or
        re.search(p, request.description, re.IGNORECASE) for p in dangerous
    )
    warning = '⚠️ 個人情報（電話番号、SNS IDなど）が含まれている可能性があります。' if has_danger else None

    suggestions: List[str] = []
    if request.task == "title":
        suggestions = [
            f'{request.description[:15]}のお願い',
            f'助けてください：{request.description[:20]}',
            f'【急募】{request.description[:18]}',
            f'お手伝い募集：{request.description[:15]}',
            f'協力者求む：{request.description[:18]}'
        ]
    elif request.task == "summary":
        suggestions.append(
            request.description[:140] + '...' if len(request.description) > 140 else request.description
        )
    elif request.task == "polish":
        if request.tone == "polite":
            suggestions.append(f'お世話になります。{request.description}何卒よろしくお願いいたします。')
        elif request.tone == "friendly":
            suggestions.append(f'こんにちは！{request.description}よろしくお願いします😊')
        else:
            suggestions.append(f'{request.description}よろしく！')
    elif request.task == "shorten":
        sents = [s for s in request.description.split('。') if s.strip()]
        half = max(1, len(sents) // 2)
        suggestions.append('。'.join(sents[:half]) + '。')

    return AIWritingSuggestion(suggestions=suggestions, warning=warning)