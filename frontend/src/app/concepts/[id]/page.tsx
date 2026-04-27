"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api, ConceptDetail } from "@/lib/api";
import { formatRelativeDate } from "@/lib/youtube";

const RELATION_LABEL: Record<string, string> = {
  "related-to": "Related",
  "part-of": "Part of",
  prerequisite: "Prerequisite",
  "contrasts-with": "Contrasts with",
};

export default function ConceptDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [concept, setConcept] = useState<ConceptDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getConcept(id).then(setConcept).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <SkeletonDetail />;
  if (!concept)
    return <main className="mx-auto max-w-2xl px-8 py-16 text-sm text-rose-500">Not found.</main>;

  const allLinks = [...concept.outgoing_links, ...concept.incoming_links];
  const linksByRelation = allLinks.reduce<Record<string, typeof allLinks>>((acc, link) => {
    (acc[link.relation] ??= []).push(link);
    return acc;
  }, {});

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-100 bg-stone-50/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-8 py-3">
          <Link
            href="/concepts"
            className="inline-flex items-center gap-1.5 text-sm text-stone-400 transition hover:text-stone-900"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            All concepts
          </Link>
          <span className="text-xs text-stone-300">
            {concept.note_count} {concept.note_count === 1 ? "note" : "notes"}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-8 py-12">
        {/* Wiki-style header */}
        <div className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-indigo-500">
          Concept
        </div>
        <h1 className="text-[40px] font-semibold leading-[1.1] tracking-tight text-stone-900">
          {concept.name}
        </h1>
        {concept.aliases.length > 0 && (
          <p className="mt-2 text-sm text-stone-400">
            also known as <span className="text-stone-600">{concept.aliases.join(", ")}</span>
          </p>
        )}

        {/* Wiki description — magazine paragraph */}
        {concept.description ? (
          <p className="mt-8 text-[18px] leading-[1.7] tracking-[-0.005em] text-stone-700 first-letter:text-[44px] first-letter:font-semibold first-letter:float-left first-letter:mr-2 first-letter:mt-1.5 first-letter:leading-none first-letter:text-indigo-500">
            {concept.description}
          </p>
        ) : (
          <p className="mt-8 text-sm italic text-stone-400">
            Wiki entry will be generated as you add more related notes.
          </p>
        )}

        {/* Related concepts */}
        {Object.keys(linksByRelation).length > 0 && (
          <Section label="Related concepts" className="mt-14">
            <div className="space-y-5">
              {Object.entries(linksByRelation).map(([relation, links]) => (
                <div key={relation}>
                  <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.14em] text-stone-400">
                    {RELATION_LABEL[relation] ?? relation}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {links.map((link) => (
                      <Link
                        key={`${relation}-${link.id}`}
                        href={`/concepts/${link.id}`}
                        className="group inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-700 transition hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700"
                      >
                        <span>{link.name}</span>
                        <span className="text-stone-300 group-hover:text-indigo-300">
                          {link.note_count}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Source notes */}
        <Section label="Sources" className="mt-14">
          {concept.notes.length === 0 ? (
            <p className="text-sm text-stone-400">No notes yet.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {concept.notes.map((n) => (
                <Link
                  key={n.id}
                  href={`/notes/${n.id}`}
                  className="rounded-xl border border-stone-100 bg-white px-4 py-3 transition hover:border-indigo-100 hover:bg-indigo-50/20"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="line-clamp-1 text-sm font-medium text-stone-800">
                      {n.title ?? "Untitled"}
                    </p>
                    <RelevanceBar value={n.relevance} />
                  </div>
                  {n.summary && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">
                      {n.summary}
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-stone-300">
                    {n.category && <span>{n.category}</span>}
                    {n.category && <span>·</span>}
                    <span>{formatRelativeDate(n.created_at)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Section>
      </main>
    </>
  );
}

function RelevanceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <div className="h-1 w-10 rounded-full bg-stone-100 overflow-hidden">
        <div
          className="h-full rounded-full bg-indigo-400/70"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[10px] tabular-nums text-stone-300">{pct}</span>
    </div>
  );
}

function Section({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`mb-10 ${className}`}>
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
      <div className="space-y-3">
        <div className="h-3 w-16 animate-pulse rounded bg-stone-100" />
        <div className="h-10 w-2/3 animate-pulse rounded bg-stone-100" />
        <div className="space-y-2 pt-6">
          <div className="h-3.5 w-full animate-pulse rounded bg-stone-100" />
          <div className="h-3.5 w-full animate-pulse rounded bg-stone-100" />
          <div className="h-3.5 w-3/4 animate-pulse rounded bg-stone-100" />
        </div>
      </div>
    </main>
  );
}
