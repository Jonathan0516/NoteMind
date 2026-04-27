"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { api, NoteListItem } from "@/lib/api";
import { youtubeThumbnail, formatRelativeDate, groupByTime } from "@/lib/youtube";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function SubmitHero({ onSubmitted }: { onSubmitted: () => void }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    try {
      await api.submitNote(url.trim());
      setUrl("");
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={handleSubmit}
        className={`group relative flex items-center gap-2 rounded-2xl border bg-white p-1.5 shadow-sm transition ${
          focused ? "border-indigo-300 ring-4 ring-indigo-50" : "border-stone-200"
        }`}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center text-stone-400">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
        </div>
        <input
          type="url"
          placeholder="Paste a YouTube link to capture…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="flex-1 bg-transparent text-[15px] placeholder-stone-400 focus:outline-none"
          required
        />
        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:opacity-30"
        >
          {loading ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-1 animate-pulse rounded-full bg-white" />
              <span>Saving</span>
            </span>
          ) : (
            "Capture"
          )}
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

function NoteCard({ note, onDelete }: { note: NoteListItem; onDelete: () => void }) {
  const thumb = youtubeThumbnail(note.url, "mq");

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Delete this note?")) return;
    await api.deleteNote(note.id);
    onDelete();
  }

  return (
    <Link href={`/notes/${note.id}`} className="group block">
      <article className="flex gap-4 rounded-2xl border border-stone-100 bg-white p-3 transition hover:border-stone-200 hover:shadow-sm">
        {/* Thumbnail */}
        <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-stone-100">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-stone-300">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2s-.2-1.4-.8-2c-.8-.8-1.6-.8-2-.9C16 4 12 4 12 4s-4 0-6.8.3c-.4.1-1.2.1-2 .9-.6.6-.8 2-.8 2S2 8.9 2 10.6v1.6c0 1.7.2 3.4.2 3.4s.2 1.4.8 2c.8.8 1.8.8 2.3.9C7 18.7 12 18.8 12 18.8s4 0 6.8-.3c.4-.1 1.2-.1 2-.9.6-.6.8-2 .8-2s.2-1.7.2-3.4v-1.6c0-1.7-.2-3.4-.2-3.4zM10 14V8l5 3-5 3z" /></svg>
            </div>
          )}
          {note.status === "processing" && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[2px]">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-amber-500" />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col min-w-0">
          <div className="flex items-start justify-between gap-3">
            <h3 className="line-clamp-1 text-[15px] font-medium tracking-tight text-stone-900">
              {note.title ?? note.url}
            </h3>
            <button
              onClick={handleDelete}
              className="opacity-0 text-stone-300 transition hover:text-rose-500 group-hover:opacity-100"
              aria-label="Delete"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-2 14H7L5 6m5 0V4a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v2" /></svg>
            </button>
          </div>

          {note.summary ? (
            <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-stone-500">
              {note.summary}
            </p>
          ) : (
            note.status === "processing" && (
              <p className="mt-1 text-[13px] text-amber-600/80">Capturing knowledge…</p>
            )
          )}

          <div className="mt-auto flex items-center gap-2 pt-2 text-[11px] text-stone-400">
            {note.category && (
              <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-medium text-stone-600">
                {note.category}
              </span>
            )}
            {note.tags.slice(0, 2).map((t) => (
              <span key={t}>#{t}</span>
            ))}
            <span className="ml-auto">{formatRelativeDate(note.created_at)}</span>
          </div>
        </div>
      </article>
    </Link>
  );
}

function StatPill({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="text-[15px] font-semibold tabular-nums text-stone-900">{value}</span>
      <span className="text-xs text-stone-400">{label}</span>
    </div>
  );
}

export default function InboxPage() {
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotes = useCallback(async () => {
    try {
      const data = await api.listNotes();
      setNotes(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotes();
    const interval = setInterval(fetchNotes, 5000);
    return () => clearInterval(interval);
  }, [fetchNotes]);

  const groups = useMemo(() => groupByTime(notes), [notes]);
  const todayCount = useMemo(
    () => notes.filter((n) => formatRelativeDate(n.created_at) === "Today").length,
    [notes],
  );
  const processing = notes.filter((n) => n.status === "processing").length;

  return (
    <main className="mx-auto max-w-3xl px-8 py-12">
      {/* Greeting */}
      <header className="mb-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-stone-400">
          {greeting()}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">
          Your Inbox
        </h1>
        <div className="mt-3 flex items-center gap-5">
          <StatPill value={notes.length} label="notes" />
          {todayCount > 0 && <StatPill value={`+${todayCount}`} label="today" />}
          {processing > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-600">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
              {processing} processing
            </span>
          )}
        </div>
      </header>

      {/* Submit */}
      <div className="mb-10">
        <SubmitHero onSubmitted={fetchNotes} />
      </div>

      {/* List */}
      {loading ? (
        <SkeletonList />
      ) : notes.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => (
            <section key={group.label}>
              <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-stone-400">
                {group.label}
              </h2>
              <div className="flex flex-col gap-2">
                {group.items.map((n) => (
                  <NoteCard key={n.id} note={n} onDelete={fetchNotes} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

function SkeletonList() {
  return (
    <div className="flex flex-col gap-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-4 rounded-2xl border border-stone-100 bg-white p-3">
          <div className="h-20 w-32 shrink-0 animate-pulse rounded-lg bg-stone-100" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-3.5 w-3/4 animate-pulse rounded bg-stone-100" />
            <div className="h-3 w-full animate-pulse rounded bg-stone-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-stone-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-3xl border border-dashed border-stone-200 bg-white px-6 py-16 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
        </svg>
      </div>
      <h3 className="text-base font-medium text-stone-900">Start capturing</h3>
      <p className="mx-auto mt-1.5 max-w-xs text-sm text-stone-500">
        Paste a YouTube link above. We&apos;ll summarize, tag, and weave it into your knowledge graph.
      </p>
    </div>
  );
}
