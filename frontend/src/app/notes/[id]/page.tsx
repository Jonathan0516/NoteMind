"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, Note, ConceptOnNote, RelatedNote } from "@/lib/api";
import { youtubeThumbnail, formatRelativeDate } from "@/lib/youtube";

export default function NoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [concepts, setConcepts] = useState<ConceptOnNote[]>([]);
  const [related, setRelated] = useState<RelatedNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    async function loadEnrichments() {
      const [c, r] = await Promise.all([
        api.conceptsForNote(id).catch(() => []),
        api.relatedNotes(id).catch(() => []),
      ]);
      setConcepts(c);
      setRelated(r);
    }
    async function load() {
      try {
        const data = await api.getNote(id);
        setNote(data);
        if (data.status === "done") {
          loadEnrichments();
        } else if (data.status === "processing") {
          interval = setInterval(async () => {
            const updated = await api.getNote(id);
            setNote(updated);
            if (updated.status !== "processing") {
              clearInterval(interval);
              if (updated.status === "done") loadEnrichments();
            }
          }, 4000);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
    return () => clearInterval(interval);
  }, [id]);

  async function handleDelete() {
    if (!confirm("Delete this note?")) return;
    await api.deleteNote(id);
    router.push("/");
  }

  if (loading) return <SkeletonDetail />;
  if (!note)
    return (
      <main className="mx-auto max-w-2xl px-8 py-16 text-sm text-rose-500">
        Note not found.
      </main>
    );

  const thumb = youtubeThumbnail(note.url, "max") ?? youtubeThumbnail(note.url, "hq");

  return (
    <>
      {/* Sticky header */}
      <header className="sticky top-0 z-30 border-b border-stone-100 bg-stone-50/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-8 py-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-stone-400 transition hover:text-stone-900"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            Back
          </Link>
          <div className="flex items-center gap-3">
            <a
              href={note.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-stone-400 transition hover:text-stone-900"
            >
              Open original ↗
            </a>
            <button
              onClick={handleDelete}
              className="text-xs text-stone-300 transition hover:text-rose-500"
            >
              Delete
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-8 py-10">
        {/* Hero */}
        {thumb && (
          <a
            href={note.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group mb-8 block overflow-hidden rounded-2xl bg-stone-100 shadow-sm transition hover:shadow-md"
          >
            <div className="relative aspect-video">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumb}
                alt=""
                className="h-full w-full object-cover transition group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/10">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-stone-900 opacity-0 shadow-lg transition group-hover:opacity-100">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                </div>
              </div>
            </div>
          </a>
        )}

        {/* Title + meta */}
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-stone-400">
            {note.category && <span>{note.category}</span>}
            {note.category && <span className="text-stone-200">·</span>}
            <span>{note.source}</span>
            <span className="text-stone-200">·</span>
            <span>{formatRelativeDate(note.created_at)}</span>
          </div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-stone-900">
            {note.title ?? note.url}
          </h1>
        </div>

        {note.status === "processing" && (
          <div className="mb-8 flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-sm text-amber-700">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
            Capturing knowledge — this can take up to a minute…
          </div>
        )}

        {note.status === "failed" && (
          <div className="mb-8 rounded-2xl border border-rose-100 bg-rose-50/60 px-4 py-3 text-sm text-rose-700">
            <strong className="font-medium">Couldn&apos;t process this video.</strong>
            <p className="mt-0.5 text-xs text-rose-500">{note.error_message}</p>
          </div>
        )}

        {/* Summary — feature paragraph */}
        {note.summary && (
          <p className="mb-10 text-[17px] leading-[1.7] tracking-[-0.005em] text-stone-700">
            {note.summary}
          </p>
        )}

        {/* Key Points */}
        {note.key_points.length > 0 && (
          <Section label="Key points">
            <ul className="space-y-3">
              {note.key_points.map((pt, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-[1.65] text-stone-700">
                  <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-indigo-400" />
                  {pt}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Concepts */}
        {concepts.length > 0 && (
          <Section label="Concepts">
            <div className="flex flex-wrap gap-1.5">
              {concepts.map((c) => (
                <Link
                  key={c.id}
                  href={`/concepts/${c.id}`}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-700 transition hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700"
                >
                  <span>{c.name}</span>
                  <span className="text-stone-300 group-hover:text-indigo-300">{c.note_count}</span>
                </Link>
              ))}
            </div>
          </Section>
        )}

        {/* Related */}
        {related.length > 0 && (
          <Section label="Related notes">
            <div className="flex flex-col gap-1.5">
              {related.map((n) => (
                <Link
                  key={n.id}
                  href={`/notes/${n.id}`}
                  className="rounded-xl border border-stone-100 bg-white px-4 py-3 transition hover:border-indigo-100 hover:bg-indigo-50/20"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="line-clamp-1 text-sm font-medium text-stone-800">
                      {n.title ?? "Untitled"}
                    </p>
                    <span className="shrink-0 text-[10px] text-stone-300">
                      {n.shared_count} shared
                    </span>
                  </div>
                  {n.summary && (
                    <p className="mt-1 line-clamp-1 text-xs text-stone-400">{n.summary}</p>
                  )}
                </Link>
              ))}
            </div>
          </Section>
        )}

        {/* Tags */}
        {note.tags.length > 0 && (
          <Section label="Tags">
            <div className="flex flex-wrap gap-1.5">
              {note.tags.map((t) => (
                <span key={t} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-500">
                  #{t}
                </span>
              ))}
            </div>
          </Section>
        )}

        {/* Transcript */}
        {note.full_text && (
          <section className="mb-10">
            <button
              onClick={() => setShowTranscript((v) => !v)}
              className="text-[10px] font-medium uppercase tracking-[0.14em] text-stone-400 transition hover:text-stone-700"
            >
              {showTranscript ? "▾" : "▸"} Full transcript
            </button>
            {showTranscript && (
              <div className="mt-4 rounded-2xl bg-white border border-stone-100 p-5">
                <p className="whitespace-pre-wrap text-[13px] leading-[1.7] text-stone-500">
                  {note.full_text}
                </p>
              </div>
            )}
          </section>
        )}
      </main>
    </>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="mb-4 text-[10px] font-medium uppercase tracking-[0.14em] text-stone-400">
        {label}
      </h2>
      {children}
    </section>
  );
}

function SkeletonDetail() {
  return (
    <main className="mx-auto max-w-2xl px-8 py-12">
      <div className="mb-8 aspect-video animate-pulse rounded-2xl bg-stone-100" />
      <div className="space-y-3">
        <div className="h-3 w-24 animate-pulse rounded bg-stone-100" />
        <div className="h-7 w-3/4 animate-pulse rounded bg-stone-100" />
        <div className="space-y-2 pt-4">
          <div className="h-3 w-full animate-pulse rounded bg-stone-100" />
          <div className="h-3 w-full animate-pulse rounded bg-stone-100" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-stone-100" />
        </div>
      </div>
    </main>
  );
}
