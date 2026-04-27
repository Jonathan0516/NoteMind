"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { api, ConceptListItem } from "@/lib/api";

function StatPill({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="text-[15px] font-semibold tabular-nums text-stone-900">{value}</span>
      <span className="text-xs text-stone-400">{label}</span>
    </div>
  );
}

export default function ConceptsPage() {
  const [concepts, setConcepts] = useState<ConceptListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"count" | "updated">("count");
  const [filter, setFilter] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.listConcepts({ sort, limit: 200 }).then((data) => {
      if (active) {
        setConcepts(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [sort]);

  const filtered = useMemo(() => {
    if (!filter) return concepts;
    const q = filter.toLowerCase();
    return concepts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.aliases.some((a) => a.toLowerCase().includes(q)) ||
        c.description?.toLowerCase().includes(q),
    );
  }, [concepts, filter]);

  const totalNotes = useMemo(
    () => concepts.reduce((sum, c) => sum + c.note_count, 0),
    [concepts],
  );

  return (
    <main className="mx-auto max-w-4xl px-8 py-12">
      {/* Header */}
      <header className="mb-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-stone-400">
          Knowledge graph
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">
          Concepts
        </h1>
        <div className="mt-3 flex items-center gap-5">
          <StatPill value={concepts.length} label="concepts" />
          <StatPill value={totalNotes} label="references" />
        </div>
      </header>

      {/* Controls */}
      <div className="mb-8 flex items-center gap-3">
        <div className="relative flex-1">
          <svg
            width="14" height="14" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter concepts…"
            className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm placeholder-stone-400 focus:border-indigo-300 focus:outline-none focus:ring-4 focus:ring-indigo-50"
          />
        </div>
        <div className="flex rounded-xl border border-stone-200 bg-white p-1 text-xs">
          <button
            onClick={() => setSort("count")}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              sort === "count" ? "bg-stone-900 text-white" : "text-stone-500 hover:text-stone-900"
            }`}
          >
            Most referenced
          </button>
          <button
            onClick={() => setSort("updated")}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              sort === "updated" ? "bg-stone-900 text-white" : "text-stone-500 hover:text-stone-900"
            }`}
          >
            Recent
          </button>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <SkeletonGrid />
      ) : filtered.length === 0 ? (
        <EmptyState hasConcepts={concepts.length > 0} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <ConceptCard key={c.id} c={c} />
          ))}
        </div>
      )}
    </main>
  );
}

function ConceptCard({ c }: { c: ConceptListItem }) {
  return (
    <Link
      href={`/concepts/${c.id}`}
      className="group flex h-full flex-col rounded-2xl border border-stone-100 bg-white p-4 transition hover:border-indigo-200 hover:bg-indigo-50/20"
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <h3 className="line-clamp-1 text-[15px] font-medium tracking-tight text-stone-900 group-hover:text-indigo-700">
          {c.name}
        </h3>
        <div className="shrink-0 flex items-center gap-1 rounded-full bg-stone-50 px-2 py-0.5 text-[10px] tabular-nums text-stone-500">
          {c.note_count}
        </div>
      </div>
      {c.description ? (
        <p className="line-clamp-3 text-[12.5px] leading-[1.55] text-stone-500">
          {c.description}
        </p>
      ) : (
        <p className="text-[12px] italic text-stone-300">No description yet</p>
      )}
      {c.aliases.length > 0 && (
        <p className="mt-3 truncate text-[10px] uppercase tracking-wider text-stone-300">
          {c.aliases.slice(0, 3).join(" · ")}
        </p>
      )}
    </Link>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-32 animate-pulse rounded-2xl border border-stone-100 bg-white" />
      ))}
    </div>
  );
}

function EmptyState({ hasConcepts }: { hasConcepts: boolean }) {
  return (
    <div className="rounded-3xl border border-dashed border-stone-200 bg-white px-6 py-16 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" /><circle cx="6" cy="6" r="2" /><circle cx="18" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" />
          <path d="M9.5 9.5 7 7M14.5 9.5 17 7M9.5 14.5 7 17M14.5 14.5 17 17" />
        </svg>
      </div>
      <h3 className="text-base font-medium text-stone-900">
        {hasConcepts ? "Nothing matches" : "No concepts yet"}
      </h3>
      <p className="mx-auto mt-1.5 max-w-xs text-sm text-stone-500">
        {hasConcepts
          ? "Try a different search term."
          : "Capture a few notes — concepts appear automatically."}
      </p>
    </div>
  );
}
