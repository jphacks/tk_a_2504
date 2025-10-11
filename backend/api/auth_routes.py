from fastapi import APIRouter, HTTPException, Depends
from datetime import timedelta
from models import UserCreate, UserLogin, Token
from auth import get_password_hash, authenticate_user, create_access_token, get_current_user
from database import get_db
from config import settings

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=Token)
async def register(user: UserCreate):
    db = get_db()

    # --- 既存ユーザー確認 ---
    existing = db.table("users").select("id").eq("email", user.email).maybe_single().execute()
    if existing and getattr(existing, "data", None):
        raise HTTPException(status_code=400, detail="Email already registered")

    # --- パスワードハッシュ化 ---
    try:
        # bcrypt の仕様により 72 バイトを超えるとエラーになるのでカット
        safe_password = user.password[:72]
        password_hash = get_password_hash(safe_password)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Password hash failed: {str(e)}")

    # --- users テーブルに追加 ---
    user_data = {
        "email": user.email,
        "password_hash": password_hash,
        "is_active": True
    }

    result = db.table("users").insert(user_data).execute()
    if not result or not getattr(result, "data", None):
        raise HTTPException(status_code=500, detail="User insertion failed")

    new_user = result.data[0]

    # --- profiles テーブルに初期プロフィール作成 ---
    db.table("profiles").insert({
        "user_id": new_user["id"],
        "name": user.name,
        "points": 100
    }).execute()

    # --- 初期ポイント履歴を登録 ---
    db.table("point_transactions").insert({
        "user_id": new_user["id"],
        "delta": 100,
        "reason": "INITIAL"
    }).execute()

    # --- JWT発行 ---
    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": new_user["id"]},
        expires_delta=access_token_expires
    )

    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/login", response_model=Token)
async def login(user: UserLogin):
    authenticated_user = authenticate_user(user.email, user.password)
    if not authenticated_user:
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": authenticated_user["id"]},
        expires_delta=access_token_expires
    )

    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me")
async def get_me(current_user=Depends(get_current_user)):
    return current_user
