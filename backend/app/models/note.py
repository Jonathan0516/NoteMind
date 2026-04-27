from pydantic import BaseModel
from typing import Literal
from datetime import datetime


class NoteCreate(BaseModel):
    url: str
    user_id: str | None = None


class NoteUpdate(BaseModel):
    tags: list[str] | None = None
    category: str | None = None


class Note(BaseModel):
    id: str
    user_id: str
    title: str | None
    source: str
    url: str
    content_type: str
    summary: str | None
    key_points: list[str]
    full_text: str | None
    category: str | None
    tags: list[str]
    status: Literal["processing", "done", "failed"]
    error_message: str | None = None
    created_at: datetime


class NoteListItem(BaseModel):
    id: str
    title: str | None
    source: str
    url: str
    summary: str | None
    tags: list[str]
    category: str | None
    status: str
    created_at: datetime
