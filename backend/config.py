from pydantic_settings import BaseSettings
import os

class Settings(BaseSettings):
    supabase_url: str
    supabase_key: str
    jwt_secret_key: str = "your-secret-key-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    model_dir: str = os.path.join(os.path.dirname(__file__), "model_store")

    class Config:
        env_file = ".env"

settings = Settings()
