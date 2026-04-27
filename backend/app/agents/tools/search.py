import logging
from agents import function_tool
from app.core.supabase import get_supabase

logger = logging.getLogger(__name__)


@function_tool
def search_notes(query: str, user_id: str) -> list[dict]:
    """
    Search the user's knowledge base for notes relevant to the query.
    Returns a list of notes with id, title, summary, key_points, tags, category, url.
    Call this with different phrasings if the first search returns few results.
    """
    client = get_supabase()

    # Try PostgreSQL full-text search first
    try:
        result = (
            client.table("notes")
            .select("id,title,summary,key_points,tags,category,url,source")
            .eq("user_id", user_id)
            .eq("status", "done")
            .text_search("fts", query, config="english")
            .limit(8)
            .execute()
        )
        if result.data:
            logger.info("FTS returned %d notes for query=%r", len(result.data), query)
            return result.data
    except Exception as e:
        logger.warning("FTS failed (%s), falling back to ilike", e)

    # Fallback: ilike on title + summary
    result = (
        client.table("notes")
        .select("id,title,summary,key_points,tags,category,url,source")
        .eq("user_id", user_id)
        .eq("status", "done")
        .or_(f"title.ilike.%{query}%,summary.ilike.%{query}%")
        .limit(8)
        .execute()
    )
    logger.info("ilike returned %d notes for query=%r", len(result.data), query)
    return result.data or []


@function_tool
def get_note_content(note_id: str, user_id: str) -> dict:
    """
    Get the full content of a specific note including its full transcript.
    Use this when you need more detail than the summary provides.
    """
    client = get_supabase()
    result = (
        client.table("notes")
        .select("id,title,summary,key_points,full_text,tags,category,url")
        .eq("id", note_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )
    if not result.data:
        return {"error": f"Note {note_id} not found"}
    return result.data


@function_tool
def search_concepts(query: str, user_id: str) -> list[dict]:
    """
    Search the user's knowledge graph for concepts. Returns concepts with their
    description, note_count, and a few related concepts.
    """
    client = get_supabase()
    try:
        result = (
            client.table("concepts")
            .select("id,name,aliases,description,note_count")
            .eq("user_id", user_id)
            .text_search("fts", query, config="simple")
            .limit(8)
            .execute()
        )
        if result.data:
            logger.info("Concept FTS returned %d for %r", len(result.data), query)
            return result.data
    except Exception as e:
        logger.warning("Concept FTS failed: %s", e)

    result = (
        client.table("concepts")
        .select("id,name,aliases,description,note_count")
        .eq("user_id", user_id)
        .ilike("name", f"%{query}%")
        .limit(8)
        .execute()
    )
    return result.data or []


@function_tool
def get_concept_detail(concept_id: str) -> dict:
    """
    Get a concept's full detail: description, notes that mention it,
    and linked concepts (the local subgraph).
    """
    client = get_supabase()
    concept = (
        client.table("concepts")
        .select("id,name,description,note_count")
        .eq("id", concept_id)
        .single()
        .execute()
    )
    if not concept.data:
        return {"error": "concept not found"}

    notes = (
        client.table("note_concepts")
        .select("relevance,notes(id,title,summary)")
        .eq("concept_id", concept_id)
        .order("relevance", desc=True)
        .limit(10)
        .execute()
    )

    out_links = (
        client.table("concept_links")
        .select("relation,to:concepts!concept_links_to_id_fkey(id,name)")
        .eq("from_id", concept_id)
        .execute()
    )

    return {
        **concept.data,
        "notes": [
            {**(r["notes"] or {}), "relevance": r["relevance"]}
            for r in (notes.data or [])
            if r.get("notes")
        ],
        "related_concepts": [
            {"relation": r["relation"], **(r["to"] or {})}
            for r in (out_links.data or [])
            if r.get("to")
        ],
    }


@function_tool
def list_all_notes(user_id: str) -> list[dict]:
    """
    List all notes in the user's knowledge base (title, category, tags only).
    Use this to get an overview before deciding which notes to search in detail.
    """
    client = get_supabase()
    result = (
        client.table("notes")
        .select("id,title,category,tags,created_at")
        .eq("user_id", user_id)
        .eq("status", "done")
        .order("created_at", desc=True)
        .limit(100)
        .execute()
    )
    return result.data or []
