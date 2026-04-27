"""Tools for the ConceptExtractionAgent."""
import logging
from agents import function_tool
from app.core.supabase import get_supabase

logger = logging.getLogger(__name__)


@function_tool
def get_note_summary(note_id: str) -> dict:
    """Get a note's title, summary, key_points, tags for concept extraction."""
    client = get_supabase()
    result = (
        client.table("notes")
        .select("id,title,summary,key_points,tags,category")
        .eq("id", note_id)
        .single()
        .execute()
    )
    return result.data or {"error": "note not found"}


@function_tool
def find_or_create_concept(
    name: str,
    user_id: str,
    aliases: list[str] | None = None,
    description: str | None = None,
    category: str | None = None,
) -> dict:
    """
    Find a concept by name for this user (case-insensitive), or create it if missing.
    Pass any synonyms/abbreviations as `aliases`. Returns {id, name, created}.
    """
    client = get_supabase()
    name_clean = name.strip()
    if not name_clean:
        return {"error": "empty name"}

    try:
        # Case-insensitive exact name match
        existing = (
            client.table("concepts")
            .select("id,name")
            .eq("user_id", user_id)
            .ilike("name", name_clean)
            .limit(1)
            .execute()
        )
        if existing.data:
            return {
                "id": existing.data[0]["id"],
                "name": existing.data[0]["name"],
                "created": False,
            }

        # Insert; rely on unique (user_id, name) to catch races
        inserted = (
            client.table("concepts")
            .insert(
                {
                    "user_id": user_id,
                    "name": name_clean,
                    "aliases": aliases or [],
                    "description": description,
                    "category": category,
                }
            )
            .execute()
        )
        row = inserted.data[0]
        logger.info("Created concept: %s (id=%s)", row["name"], row["id"])
        return {"id": row["id"], "name": row["name"], "created": True}

    except Exception as e:
        # Race / unique violation → fetch existing
        msg = str(e)
        if "duplicate" in msg.lower() or "unique" in msg.lower() or "23505" in msg:
            try:
                refetch = (
                    client.table("concepts")
                    .select("id,name")
                    .eq("user_id", user_id)
                    .ilike("name", name_clean)
                    .limit(1)
                    .execute()
                )
                if refetch.data:
                    return {
                        "id": refetch.data[0]["id"],
                        "name": refetch.data[0]["name"],
                        "created": False,
                    }
            except Exception:
                pass
        logger.exception("find_or_create_concept failed for %r", name_clean)
        return {"error": f"failed to upsert concept: {e}"}


@function_tool
def link_note_to_concept(note_id: str, concept_id: str, relevance: float = 0.7) -> dict:
    """Create or update a note↔concept link."""
    client = get_supabase()
    client.table("note_concepts").upsert(
        {"note_id": note_id, "concept_id": concept_id, "relevance": relevance},
        on_conflict="note_id,concept_id",
    ).execute()
    return {"ok": True}


@function_tool
def link_concepts(
    from_concept_id: str,
    to_concept_id: str,
    relation: str = "related-to",
    description: str | None = None,
) -> dict:
    """
    Create an edge between two concepts. relation must be one of:
    related-to | part-of | prerequisite | contrasts-with
    """
    if from_concept_id == to_concept_id:
        return {"error": "self-link not allowed"}

    client = get_supabase()
    client.table("concept_links").upsert(
        {
            "from_id": from_concept_id,
            "to_id": to_concept_id,
            "relation": relation,
            "description": description,
        },
        on_conflict="from_id,to_id,relation",
    ).execute()
    return {"ok": True}


@function_tool
def get_concept_notes_summary(concept_id: str) -> dict:
    """
    Get the concept and all notes that reference it (titles + summaries),
    used for synthesizing a wiki description.
    """
    client = get_supabase()

    concept = (
        client.table("concepts")
        .select("id,name,aliases,description,category")
        .eq("id", concept_id)
        .single()
        .execute()
    )
    if not concept.data:
        return {"error": "concept not found"}

    links = (
        client.table("note_concepts")
        .select("note_id,relevance,notes(id,title,summary,key_points)")
        .eq("concept_id", concept_id)
        .order("relevance", desc=True)
        .limit(20)
        .execute()
    )

    notes = []
    for link in links.data or []:
        n = link.get("notes")
        if n:
            notes.append({
                "id": n["id"],
                "title": n.get("title"),
                "summary": n.get("summary"),
                "key_points": n.get("key_points") or [],
            })

    return {"concept": concept.data, "notes": notes}


@function_tool
def update_concept_description(concept_id: str, description: str) -> dict:
    """Update the wiki description of a concept."""
    client = get_supabase()
    client.table("concepts").update(
        {"description": description}
    ).eq("id", concept_id).execute()
    return {"ok": True}
