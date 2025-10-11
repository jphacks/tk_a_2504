from fastapi import APIRouter
from typing import List
from models import Genre
from database import get_db

router = APIRouter(prefix="/genres", tags=["genres"])

@router.get("", response_model=List[Genre])
async def get_genres():
    db = get_db()
    result = db.table("genres").select("*").order("name").execute()
    return result.data or []
