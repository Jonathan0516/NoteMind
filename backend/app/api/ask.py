from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.agents.knowledge_agent import ask
from app.core.config import settings

router = APIRouter(prefix="/api/ask", tags=["ask"])


class Message(BaseModel):
    role: str   # "user" | "assistant"
    content: str


class AskRequest(BaseModel):
    question: str
    user_id: str | None = None
    history: list[Message] = []


class AskResponse(BaseModel):
    answer: str


@router.post("/", response_model=AskResponse)
async def ask_endpoint(body: AskRequest):
    user_id = body.user_id or settings.default_user_id
    history = [m.model_dump() for m in body.history]
    answer = await ask(body.question, user_id, history)
    return AskResponse(answer=answer)
