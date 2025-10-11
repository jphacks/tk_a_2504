from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import date, datetime

class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class Profile(BaseModel):
    user_id: str
    name: str
    icon_url: str
    gender: str
    age_band: str
    bio: str
    trust_level: int
    points: int
    skilled_genres: List[str]

class Genre(BaseModel):
    id: str
    name: str

class PostCreate(BaseModel):
    title: str = Field(min_length=1, max_length=80)
    description: str = Field(min_length=10, max_length=2000)
    is_meet: bool
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    deadline: date
    extra_reward: int = Field(ge=0, le=100)
    gender_display: str
    genre_ids: List[str]

class Post(BaseModel):
    id: str
    owner_id: str
    title: str
    description: str
    is_meet: bool
    address: str
    lat: Optional[float]
    lng: Optional[float]
    deadline: date
    min_reward: int
    extra_reward: int
    status: str
    gender_display: str
    created_at: datetime
    owner: Optional[Profile] = None
    genres: Optional[List[Genre]] = None

class ApplicationCreate(BaseModel):
    message: str = ""

class Application(BaseModel):
    id: str
    post_id: str
    applicant_id: str
    message: str
    status: str
    created_at: datetime
    applicant: Optional[Profile] = None

class MessageCreate(BaseModel):
    text: str

class Message(BaseModel):
    id: str
    chat_id: str
    sender_id: str
    text: str
    image_url: str
    created_at: datetime
    sender: Optional[Profile] = None

class RatingCreate(BaseModel):
    ratee_id: str
    score: int = Field(ge=1, le=5)
    comment: str = ""

class AIRecommendation(BaseModel):
    post_id: str
    post: Post
    score: float
    reason: str

class AIWritingRequest(BaseModel):
    title: str = ""
    description: str
    task: str
    tone: str = "polite"

class AIWritingSuggestion(BaseModel):
    suggestions: List[str]
    warning: Optional[str] = None
