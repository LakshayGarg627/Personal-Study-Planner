from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers.auth import router as auth_router
from app.routers.planner import router as planner_router
from app.routers.questions import router as questions_router
from app.routers.settings import router as settings_router
from app.routers.topic_guides import router as topic_guides_router
import os

from app.db import check_database_connection

app = FastAPI(title="Personal Study Planner API")
frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url, "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(questions_router)
app.include_router(planner_router)
app.include_router(settings_router)
app.include_router(topic_guides_router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/db-health")
def database_health_check():
    check_database_connection()
    return {"database": "connected"}
