import os
import logging
from fastapi import FastAPI

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
from fastapi.middleware.cors import CORSMiddleware
from app.api.notes import router as notes_router
from app.api.ask import router as ask_router
from app.api.concepts import router as concepts_router
from app.core.config import settings

os.environ["OPENAI_API_KEY"] = settings.openai_api_key

app = FastAPI(title="LearnBot API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(notes_router)
app.include_router(ask_router)
app.include_router(concepts_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
