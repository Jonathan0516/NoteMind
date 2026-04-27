from fastapi import APIRouter, HTTPException
from app.core.supabase import get_supabase
from app.core.config import settings

router = APIRouter(prefix="/api/concepts", tags=["concepts"])


def _user(user_id: str | None) -> str:
    uid = user_id or settings.default_user_id
    if not uid:
        raise HTTPException(status_code=400, detail="user_id required")
    return uid


@router.get("/")
async def list_concepts(user_id: str | None = None, sort: str = "count", limit: int = 100):
    uid = _user(user_id)
    client = get_supabase()

    order_col = "note_count" if sort == "count" else "updated_at"
    result = (
        client.table("concepts")
        .select("id,name,aliases,description,category,note_count,updated_at")
        .eq("user_id", uid)
        .order(order_col, desc=True)
        .limit(limit)
        .execute()
    )
    return result.data or []


@router.get("/{concept_id}")
async def get_concept(concept_id: str, user_id: str | None = None):
    uid = _user(user_id)
    client = get_supabase()

    concept = (
        client.table("concepts")
        .select("*")
        .eq("id", concept_id)
        .eq("user_id", uid)
        .single()
        .execute()
    )
    if not concept.data:
        raise HTTPException(status_code=404, detail="Concept not found")

    # Notes that reference this concept
    notes_link = (
        client.table("note_concepts")
        .select("relevance,notes(id,title,summary,url,category,created_at)")
        .eq("concept_id", concept_id)
        .order("relevance", desc=True)
        .execute()
    )
    notes = []
    for row in notes_link.data or []:
        n = row.get("notes")
        if n:
            notes.append({**n, "relevance": row["relevance"]})

    # Outgoing links: this concept → others
    out_links = (
        client.table("concept_links")
        .select("relation,description,to:concepts!concept_links_to_id_fkey(id,name,note_count)")
        .eq("from_id", concept_id)
        .execute()
    )
    outgoing = [
        {"relation": r["relation"], "description": r.get("description"), **r["to"]}
        for r in (out_links.data or [])
        if r.get("to")
    ]

    # Incoming links: others → this concept
    in_links = (
        client.table("concept_links")
        .select("relation,description,from:concepts!concept_links_from_id_fkey(id,name,note_count)")
        .eq("to_id", concept_id)
        .execute()
    )
    incoming = [
        {"relation": r["relation"], "description": r.get("description"), **r["from"]}
        for r in (in_links.data or [])
        if r.get("from")
    ]

    return {
        **concept.data,
        "notes": notes,
        "outgoing_links": outgoing,
        "incoming_links": incoming,
    }


@router.get("/by-note/{note_id}")
async def concepts_for_note(note_id: str, user_id: str | None = None):
    """Concepts linked to a given note (used in note detail page)."""
    _user(user_id)
    client = get_supabase()
    result = (
        client.table("note_concepts")
        .select("relevance,concepts(id,name,description,note_count)")
        .eq("note_id", note_id)
        .order("relevance", desc=True)
        .execute()
    )
    return [
        {**r["concepts"], "relevance": r["relevance"]}
        for r in (result.data or [])
        if r.get("concepts")
    ]


@router.get("/graph/data")
async def graph_data(user_id: str | None = None):
    """
    Knowledge graph for visualization. Returns:
      nodes: concepts (always) + notes (only those linked to ≥1 concept)
      links: note→concept (relevance) + concept→concept (relation)
    """
    uid = _user(user_id)
    client = get_supabase()

    # All concepts
    concepts_res = (
        client.table("concepts")
        .select("id,name,note_count,category")
        .eq("user_id", uid)
        .execute()
    )
    concepts = concepts_res.data or []
    concept_ids = {c["id"] for c in concepts}

    # Notes that have at least one concept link
    nc_res = (
        client.table("note_concepts")
        .select("note_id,concept_id,relevance,notes(id,title,user_id,status)")
        .in_("concept_id", list(concept_ids) if concept_ids else ["00000000-0000-0000-0000-000000000000"])
        .execute()
    )

    note_map: dict[str, dict] = {}
    note_links: list[dict] = []
    for row in nc_res.data or []:
        n = row.get("notes")
        if not n or n.get("user_id") != uid or n.get("status") != "done":
            continue
        nid = n["id"]
        if nid not in note_map:
            note_map[nid] = {"id": nid, "title": n.get("title")}
        note_links.append({
            "source": f"n:{nid}",
            "target": f"c:{row['concept_id']}",
            "type": "mentions",
            "weight": float(row.get("relevance") or 0.5),
        })

    # Concept-concept links
    cc_res = (
        client.table("concept_links")
        .select("from_id,to_id,relation")
        .in_("from_id", list(concept_ids) if concept_ids else ["00000000-0000-0000-0000-000000000000"])
        .execute()
    )
    concept_links = [
        {
            "source": f"c:{r['from_id']}",
            "target": f"c:{r['to_id']}",
            "type": r["relation"],
            "weight": 1.0,
        }
        for r in (cc_res.data or [])
        if r["to_id"] in concept_ids
    ]

    nodes = (
        [
            {
                "id": f"c:{c['id']}",
                "ref_id": c["id"],
                "type": "concept",
                "label": c["name"],
                "weight": int(c.get("note_count") or 0),
                "category": c.get("category"),
            }
            for c in concepts
        ]
        + [
            {
                "id": f"n:{nid}",
                "ref_id": nid,
                "type": "note",
                "label": n.get("title") or "Untitled",
                "weight": 1,
            }
            for nid, n in note_map.items()
        ]
    )

    return {"nodes": nodes, "links": note_links + concept_links}


@router.get("/related-notes/{note_id}")
async def related_notes(note_id: str, user_id: str | None = None, limit: int = 10):
    """Other notes that share concepts with this note."""
    uid = _user(user_id)
    client = get_supabase()

    # Get concepts of this note
    concept_rows = (
        client.table("note_concepts")
        .select("concept_id")
        .eq("note_id", note_id)
        .execute()
    )
    concept_ids = [r["concept_id"] for r in (concept_rows.data or [])]
    if not concept_ids:
        return []

    # Find other notes that share any of these concepts
    other = (
        client.table("note_concepts")
        .select("note_id,concept_id,notes(id,title,summary,category,status,created_at,user_id)")
        .in_("concept_id", concept_ids)
        .neq("note_id", note_id)
        .execute()
    )

    # Aggregate by note_id, count shared concepts
    bucket: dict[str, dict] = {}
    for row in other.data or []:
        n = row.get("notes")
        if not n or n.get("user_id") != uid or n.get("status") != "done":
            continue
        nid = n["id"]
        if nid not in bucket:
            bucket[nid] = {**{k: v for k, v in n.items() if k != "user_id"}, "shared_count": 0}
        bucket[nid]["shared_count"] += 1

    ranked = sorted(bucket.values(), key=lambda x: x["shared_count"], reverse=True)
    return ranked[:limit]
