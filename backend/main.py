from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api import auth_routes, post_routes, application_routes, chat_routes, ai_routes, genre_routes, user_routes, shop_routes

app = FastAPI(title="TasukeAi API", version="1.0.0")

# フロントのオリジンを許可
origins = [
    "http://localhost:5173",  # Vite
    # 必要なら他のオリジンも追加
]


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(post_routes.router)
app.include_router(application_routes.router)
app.include_router(chat_routes.router)
app.include_router(ai_routes.router)
app.include_router(genre_routes.router)
app.include_router(user_routes.router)
app.include_router(shop_routes.router)

@app.get("/")
async def root():
    return {"message": "TasukeAi API"}

@app.get("/health")
async def health():
    return {"status": "ok"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
