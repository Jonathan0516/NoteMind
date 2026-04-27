import logging
from agents import Agent, Runner
from app.agents.tools.search import (
    search_notes,
    get_note_content,
    list_all_notes,
    search_concepts,
    get_concept_detail,
)

logger = logging.getLogger(__name__)

_INSTRUCTIONS = """
You are a knowledgeable personal assistant with access to the user's knowledge graph.
The graph has two layers: NOTES (raw saved content) and CONCEPTS (auto-extracted wiki entries).

When the user asks a question:

1. Identify the topic. If it sounds like a defined concept (e.g., "Redis", "缓存", "Prompt Caching"),
   call `search_concepts` first — concepts are the cleanest entry points.

2. For broad / "what have I learned" questions, call `list_all_notes`.
   For specific factual questions, call `search_notes` with relevant keywords.

3. To deepen: call `get_concept_detail(concept_id)` to expand a concept's subgraph
   (its description, source notes, and linked concepts), or `get_note_content(note_id)`
   for a specific note's full transcript.

4. Synthesize a clear, focused answer.

Always:
- Cite specific notes inline like: [Note Title](note_id) → these become clickable links
- If no relevant material exists, say so honestly.
- Answer in the same language as the question.
- Keep it concise. Use bullet points when listing multiple items.
"""

_agent = Agent(
    name="knowledge_agent",
    instructions=_INSTRUCTIONS,
    tools=[
        search_concepts,
        get_concept_detail,
        search_notes,
        get_note_content,
        list_all_notes,
    ],
)


async def ask(question: str, user_id: str, history: list[dict] | None = None) -> str:
    if history:
        history_text = "\n".join(
            f"{m['role'].upper()}: {m['content']}" for m in history[-10:]
        )
        prompt = f"[user_id: {user_id}]\n\nConversation so far:\n{history_text}\n\nUSER: {question}"
    else:
        prompt = f"[user_id: {user_id}]\n\nUSER: {question}"

    logger.info("KnowledgeAgent ask: user_id=%s question=%r", user_id, question[:80])
    result = await Runner.run(_agent, prompt)
    return str(result.final_output or "")
