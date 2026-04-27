const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface Note {
  id: string;
  user_id: string;
  title: string | null;
  source: string;
  url: string;
  content_type: string;
  summary: string | null;
  key_points: string[];
  full_text: string | null;
  category: string | null;
  tags: string[];
  status: "processing" | "done" | "failed";
  error_message: string | null;
  created_at: string;
}

export type NoteListItem = Pick<
  Note,
  "id" | "title" | "source" | "url" | "summary" | "tags" | "category" | "status" | "created_at"
>;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json();
}

export const api = {
  submitNote: (url: string) =>
    request<{ note_id: string; status: string }>("/api/notes/submit", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),

  listNotes: (params?: { category?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set("category", params.category);
    if (params?.limit) qs.set("limit", String(params.limit));
    return request<NoteListItem[]>(`/api/notes/?${qs}`);
  },

  getNote: (id: string) => request<Note>(`/api/notes/${id}`),

  updateNote: (id: string, body: { tags?: string[]; category?: string }) =>
    request<{ ok: boolean }>(`/api/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteNote: (id: string) =>
    request<{ ok: boolean }>(`/api/notes/${id}`, { method: "DELETE" }),

  ask: (question: string, history: { role: string; content: string }[]) =>
    request<{ answer: string }>("/api/ask/", {
      method: "POST",
      body: JSON.stringify({ question, history }),
    }),

  listConcepts: (params?: { sort?: "count" | "updated"; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.sort) qs.set("sort", params.sort);
    if (params?.limit) qs.set("limit", String(params.limit));
    return request<ConceptListItem[]>(`/api/concepts/?${qs}`);
  },

  getConcept: (id: string) => request<ConceptDetail>(`/api/concepts/${id}`),

  conceptsForNote: (noteId: string) =>
    request<ConceptOnNote[]>(`/api/concepts/by-note/${noteId}`),

  relatedNotes: (noteId: string) =>
    request<RelatedNote[]>(`/api/concepts/related-notes/${noteId}`),

  getGraph: () => request<GraphData>("/api/concepts/graph/data"),
};

export interface GraphNode {
  id: string;
  ref_id: string;
  type: "concept" | "note";
  label: string;
  weight: number;
  category?: string | null;
}

export interface GraphLink {
  source: string;
  target: string;
  type: string;
  weight: number;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

export interface ConceptListItem {
  id: string;
  name: string;
  aliases: string[];
  description: string | null;
  category: string | null;
  note_count: number;
  updated_at: string;
}

export interface ConceptOnNote {
  id: string;
  name: string;
  description: string | null;
  note_count: number;
  relevance: number;
}

export interface ConceptLink {
  id: string;
  name: string;
  note_count: number;
  relation: string;
  description: string | null;
}

export interface ConceptDetail extends ConceptListItem {
  notes: Array<{
    id: string;
    title: string | null;
    summary: string | null;
    url: string;
    category: string | null;
    created_at: string;
    relevance: number;
  }>;
  outgoing_links: ConceptLink[];
  incoming_links: ConceptLink[];
}

export interface RelatedNote {
  id: string;
  title: string | null;
  summary: string | null;
  category: string | null;
  created_at: string;
  shared_count: number;
}
