"""ConceptExtractionAgent: runs after a note is saved to build the knowledge graph."""
import logging
from agents import Agent, Runner
from app.agents.tools.concepts import (
    get_note_summary,
    find_or_create_concept,
    link_note_to_concept,
    link_concepts,
    get_concept_notes_summary,
    update_concept_description,
)

logger = logging.getLogger(__name__)


_EXTRACT_INSTRUCTIONS = """
You build a personal knowledge graph (LLM Wiki + Obsidian style).

Given a note_id and user_id, your job:

STEP 1 — Read the note:
  Call `get_note_summary(note_id)`.

STEP 2 — Extract concepts:
  Identify 4-8 atomic CONCEPTS this note is about. A concept is:
  · A named technique, tool, framework, idea, principle, or domain term
  · NOT a generic word ("learning", "thing"), NOT a person's name
  · Examples: "Redis", "LRU Cache", "Vector Database", "Prompt Caching"
  Use the same language as the note (Chinese notes → Chinese concept names).

STEP 3 — Resolve each concept:
  For each, call `find_or_create_concept(name, user_id, aliases=[...])`.
  Provide 1-2 aliases (synonyms / common abbreviations) where applicable.
  Collect the returned concept_ids.

STEP 4 — Link note to concepts:
  For each concept, call `link_note_to_concept(note_id, concept_id, relevance)`
  where relevance is 0.5-1.0 based on how central the concept is to the note.

STEP 5 — Link concepts to each other:
  Identify 2-5 meaningful relationships AMONG the extracted concepts.
  For each pair, call `link_concepts(from_id, to_id, relation)` where relation is:
   - "part-of"        : A is a component/aspect of B
   - "prerequisite"   : A is needed to understand B
   - "contrasts-with" : A and B are alternatives or opposites
   - "related-to"     : default, weaker association
  Only create links you're confident about. Quality > quantity.

End by briefly summarizing what you did. Do NOT call any tool not listed above.
"""


_extract_agent = Agent(
    name="concept_extractor",
    instructions=_EXTRACT_INSTRUCTIONS,
    tools=[
        get_note_summary,
        find_or_create_concept,
        link_note_to_concept,
        link_concepts,
    ],
)


_ENRICH_INSTRUCTIONS = """
You write concise wiki entries for concepts in a personal knowledge base.

Given a concept_id:

STEP 1 — Call `get_concept_notes_summary(concept_id)` to get:
  · The concept's current name and description
  · All notes that mention this concept (titles, summaries, key_points)

STEP 2 — Synthesize a 2-4 sentence wiki description:
  · Write in the same language as the source notes
  · Define what the concept is, then what's distinctive or important
  · Pull insights from across all the notes (don't just repeat one)
  · Be specific and informative; avoid generic platitudes
  · Do NOT include citations or "according to note X" — just clean prose

STEP 3 — Call `update_concept_description(concept_id, description)`.

End by briefly stating what you wrote.
"""


_enrich_agent = Agent(
    name="concept_enricher",
    instructions=_ENRICH_INSTRUCTIONS,
    tools=[get_concept_notes_summary, update_concept_description],
)


async def extract_concepts_for_note(note_id: str, user_id: str) -> list[str]:
    """
    Run extraction agent. Returns list of concept_ids that were linked to the note.
    """
    logger.info("Concept extraction starting: note_id=%s", note_id)
    prompt = f"Extract concepts and build the graph.\nnote_id: {note_id}\nuser_id: {user_id}"
    try:
        await Runner.run(_extract_agent, prompt)
        logger.info("Concept extraction finished: note_id=%s", note_id)
    except Exception:
        logger.exception("Concept extraction failed: note_id=%s", note_id)
        return []

    # Read back which concepts were linked
    from app.core.supabase import get_supabase
    rows = (
        get_supabase()
        .table("note_concepts")
        .select("concept_id")
        .eq("note_id", note_id)
        .execute()
    )
    return [r["concept_id"] for r in (rows.data or [])]


async def enrich_concept(concept_id: str) -> None:
    """Regenerate the wiki description for a single concept."""
    logger.info("Enriching concept: %s", concept_id)
    prompt = f"Synthesize a wiki description.\nconcept_id: {concept_id}"
    try:
        await Runner.run(_enrich_agent, prompt)
    except Exception:
        logger.exception("Concept enrichment failed: %s", concept_id)


async def process_concept_graph(note_id: str, user_id: str) -> None:
    """
    Full pipeline triggered after a note is saved:
    1. Extract & link concepts for this note
    2. Enrich the description of each linked concept
    """
    concept_ids = await extract_concepts_for_note(note_id, user_id)
    for cid in concept_ids:
        await enrich_concept(cid)
    logger.info("Concept graph done: note_id=%s, %d concepts", note_id, len(concept_ids))
