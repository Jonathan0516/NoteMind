import logging
from agents import Agent, Runner
from app.agents.tools.youtube import get_youtube_transcript
from app.agents.tools.db import save_note, mark_note_failed
from app.core.supabase import get_supabase

logger = logging.getLogger(__name__)

_INSTRUCTIONS = """
You are a content processing assistant. Given a YouTube URL and a note_id, your job is:

1. Call `get_youtube_transcript` with the URL to fetch the video title, channel, and transcript.
2. If the result contains an "error" key, call `mark_note_failed` with that error as the reason and stop.
3. Based on the transcript, produce:
   - summary: a concise 150-200 word summary in the same language as the transcript
   - key_points: 3-5 bullet points as a list of strings (no leading dashes)
   - category: one of [Tech, Product, Design, Life, Finance, Other]
   - tags: 3-5 short keyword tags as a list of strings
4. Call `save_note` with all fields including note_id, user_id, url, source="youtube", content_type="video",
   title (from metadata), full_text (the transcript text).

Always finish by calling either save_note or mark_note_failed.
"""

_agent = Agent(
    name="content_processor",
    instructions=_INSTRUCTIONS,
    tools=[get_youtube_transcript, save_note, mark_note_failed],
)


async def process_youtube_url(url: str, note_id: str, user_id: str) -> None:
    logger.info("Starting processing: note_id=%s url=%s", note_id, url)
    try:
        prompt = (
            f"Process this YouTube video and save the note.\n"
            f"URL: {url}\n"
            f"note_id: {note_id}\n"
            f"user_id: {user_id}"
        )
        await Runner.run(_agent, prompt)
        logger.info("Agent finished: note_id=%s", note_id)
    except Exception as e:
        logger.exception("Agent crashed for note_id=%s", note_id)
        try:
            get_supabase().table("notes").update(
                {"status": "failed", "error_message": str(e)}
            ).eq("id", note_id).execute()
        except Exception:
            pass
        return

    # Verify the note actually saved successfully before extracting concepts
    row = (
        get_supabase()
        .table("notes")
        .select("status")
        .eq("id", note_id)
        .single()
        .execute()
    )
    if row.data and row.data.get("status") == "done":
        from app.agents.concept_extractor import process_concept_graph
        await process_concept_graph(note_id, user_id)
