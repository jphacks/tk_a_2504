from fastapi import APIRouter, HTTPException, Depends
from typing import List
import re
from models import AIRecommendation, AIWritingRequest, AIWritingSuggestion
from auth import get_current_user
from database import get_db

router = APIRouter(prefix="/ai", tags=["ai"])

@router.get("/recommendations", response_model=List[AIRecommendation])
async def get_recommendations(current_user = Depends(get_current_user)):
    db = get_db()

    # ✅ profiles に対応する行が無い場合に備えて安全に取得
    profile_result = db.table("profiles").select("*").eq("user_id", current_user["id"]).maybe_single().execute()
    if profile_result and getattr(profile_result, "data", None):
        profile = profile_result.data
    else:
        profile = {}

    # 投稿データを取得
    posts_result = db.table("posts").select("""
        *,
        owner:profiles!posts_owner_id_fkey(*),
        genres:post_genres(genre:genres(*))
    """).eq("status", "OPEN").limit(20).execute()

    posts = posts_result.data or []

    recommendations = []
    for post in posts:
        score = 0.0
        reasons = []

        # 投稿のジャンル
        post_genres = [g["genre"]["name"] for g in (post.get("genres") or [])]
        skilled = profile.get("skilled_genres") or []  # ✅ 安全な取得
        skill_match = [g for g in post_genres if g in skilled]

        # 得意ジャンルとの一致でスコア加算
        if skill_match:
            score += 4 * (len(skill_match) / max(len(post_genres), 1))
            reasons.append(f'得意ジャンル「{skill_match[0]}」一致')

        # 対面 or 非対面の加点
        if post["is_meet"] and post.get("lat") and post.get("lng"):
            distance = 5  # ※ダミー値（将来的に距離計算に変更可）
            score += 3 / (1 + distance / 5)
            reasons.append(f'距離{distance}km')
        elif not post["is_meet"]:
            score += 2.4
            reasons.append('非対面で参加しやすい')

        # 締切が近いか
        from datetime import datetime
        deadline = datetime.fromisoformat(post["deadline"])
        days_until = (deadline - datetime.now()).days
        if days_until <= 3:
            score += 2
            reasons.append('締切が近い')

        # 追加報酬の加点
        score += post["extra_reward"] / 50

        # ジャンル整形
        if post.get("genres"):
            post["genres"] = [g["genre"] for g in post["genres"]]

        recommendations.append({
            "post_id": post["id"],
            "post": post,
            "score": score,
            "reason": "・".join(reasons[:2]) if reasons else "新しい挑戦"
        })

    # スコア順に並び替えて上位5件を返す
    recommendations.sort(key=lambda x: x["score"], reverse=True)
    return recommendations[:5]


# ✨ 投稿タイトル・要約・文章のAIアシスト
@router.post("/writing-assist", response_model=AIWritingSuggestion)
async def writing_assist(request: AIWritingRequest):
    # 危険なパターン検出（電話番号、SNS IDなど）
    dangerous_patterns = [
        r'\d{2,4}-\d{2,4}-\d{4}',  # 電話番号など
        r'\d{10,11}',              # 10〜11桁数字（電話番号）
        r'@\w+',                   # SNS IDなど
        r'line.*id',               # LINE ID
    ]

    has_danger = any(
        re.search(pattern, request.title, re.IGNORECASE) or
        re.search(pattern, request.description, re.IGNORECASE)
        for pattern in dangerous_patterns
    )

    warning = None
    if has_danger:
        warning = '⚠️ 個人情報（電話番号、SNS IDなど）が含まれている可能性があります。'

    suggestions = []

    # タスク別に提案を生成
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
        sentences = [s for s in request.description.split('。') if s.strip()]
        half = max(1, len(sentences) // 2)
        suggestions.append('。'.join(sentences[:half]) + '。')

    return AIWritingSuggestion(suggestions=suggestions, warning=warning)
