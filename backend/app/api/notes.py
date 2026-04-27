from fastapi import APIRouter, BackgroundTasks, HTTPException
from app.core.supabase import get_supabase
from app.core.config import settings
from app.models.note import NoteCreate, NoteUpdate, Note, NoteListItem
from app.agents.processor import process_youtube_url

router = APIRouter(prefix="/api/notes", tags=["notes"])


def _resolve_user(user_id: str | None) -> str:
    uid = user_id or settings.default_user_id
    if not uid:
        raise HTTPException(status_code=400, detail="user_id required")
    return uid


@router.post("/submit", response_model=dict, status_code=202)
async def submit_note(body: NoteCreate, background_tasks: BackgroundTasks):
    user_id = _resolve_user(body.user_id)
    client = get_supabase()

    row = (
        client.table("notes")
        .insert(
            {
                "user_id": user_id,
                "url": body.url,
                "source": "youtube",
                "content_type": "video",
                "status": "processing",
            }
        )
        .execute()
    )
    note_id = row.data[0]["id"]

    background_tasks.add_task(process_youtube_url, body.url, note_id, user_id)

    return {"note_id": note_id, "status": "processing"}


@router.get("/", response_model=list[NoteListItem])
async def list_notes(user_id: str | None = None, category: str | None = None, limit: int = 50):
    uid = _resolve_user(user_id)
    client = get_supabase()

    query = (
        client.table("notes")
        .select("id,title,source,url,summary,tags,category,status,created_at")
        .eq("user_id", uid)
        .order("created_at", desc=True)
        .limit(limit)
    )
    if category:
        query = query.eq("category", category)

    result = query.execute()
    return result.data


@router.get("/{note_id}", response_model=Note)
async def get_note(note_id: str, user_id: str | None = None):
    uid = _resolve_user(user_id)
    client = get_supabase()

    result = (
        client.table("notes")
        .select("*")
        .eq("id", note_id)
        .eq("user_id", uid)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Note not found")
    return result.data


@router.patch("/{note_id}", response_model=dict)
async def update_note(note_id: str, body: NoteUpdate, user_id: str | None = None):
    uid = _resolve_user(user_id)
    client = get_supabase()

    updates = body.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")

    result = (
        client.table("notes")
        .update(updates)
        .eq("id", note_id)
        .eq("user_id", uid)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Note not found")
    return {"ok": True}


@router.delete("/{note_id}", response_model=dict)
async def delete_note(note_id: str, user_id: str | None = None):
    uid = _resolve_user(user_id)
    client = get_supabase()

    client.table("notes").delete().eq("id", note_id).eq("user_id", uid).execute()
    return {"ok": True}
