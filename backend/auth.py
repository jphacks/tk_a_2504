from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from database import get_db
from config import settings

# bcryptを使用する（72バイト制限に注意）
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# --- パスワード関連関数 ---
def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    パスワードを検証する。bcryptは72バイトまでなので安全に切り捨ててから比較。
    """
    safe_password = plain_password[:72]
    return pwd_context.verify(safe_password, hashed_password)


def get_password_hash(password: str) -> str:
    """
    パスワードをハッシュ化。bcryptは72バイト以上でエラーを出すため、超過部分は切り捨て。
    """
    safe_password = password[:72]
    return pwd_context.hash(safe_password)


# --- JWTトークン関連 ---
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """
    JWTアクセストークンを作成。
    """
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.access_token_expire_minutes))
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return encoded_jwt


# --- 現在のユーザーを取得 ---
async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """
    Authorizationヘッダーから現在ログイン中のユーザーを特定。
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        token = credentials.credentials
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    db = get_db()
    result = db.table("users").select("*, profiles(*)").eq("id", user_id).maybe_single().execute()

    if not result or not getattr(result, "data", None):
        raise credentials_exception

    return result.data


# --- ログイン認証 ---
def authenticate_user(email: str, password: str):
    """
    emailとpasswordからユーザーを認証。
    """
    db = get_db()
    result = db.table("users").select("*").eq("email", email).maybe_single().execute()

    if not result or not getattr(result, "data", None):
        return None

    user = result.data
    if not verify_password(password, user["password_hash"]):
        return None

    return user

