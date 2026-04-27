from agents import function_tool
from app.core.supabase import get_supabase


@function_tool
def save_note(
    user_id: str,
    url: str,
    title: str,
    source: str,
    content_type: str,
    summary: str,
    key_points: list[str],
    full_text: str,
    category: str,
    tags: list[str],
    note_id: str,
) -> dict:
    """Save the processed note to Supabase. note_id is the pre-created record to update."""
    client = get_supabase()
    result = (
        client.table("notes")
        .update(
            {
                "title": title,
                "summary": summary,
                "key_points": key_points,
                "full_text": full_text,
                "category": category,
                "tags": tags,
                "status": "done",
                "error_message": None,
            }
        )
        .eq("id", note_id)
        .execute()
    )
    if result.data:
        return {"ok": True, "note_id": note_id}
    return {"ok": False, "error": "Update returned no rows"}


@function_tool
def mark_note_failed(note_id: str, reason: str) -> dict:
    """Mark a note as failed with an error message."""
    client = get_supabase()
    client.table("notes").update(
        {"status": "failed", "error_message": reason}
    ).eq("id", note_id).execute()
    return {"ok": True}
