"use client";

import { useEffect, useState } from "react";
import { api, GraphData } from "@/lib/api";
import ForceGraph from "./ForceGraph";

export default function GraphPage() {
  const [data, setData] = useState<GraphData | null>(null);
  const [filter, setFilter] = useState("");
  const [showNotes, setShowNotes] = useState(true);

  useEffect(() => {
    api.getGraph().then(setData);
  }, []);

  const conceptCount = data?.nodes.filter((n) => n.type === "concept").length ?? 0;
  const noteCount = data?.nodes.filter((n) => n.type === "note").length ?? 0;
  const linkCount = data?.links.length ?? 0;

  return (
    <div className="relative h-screen w-full overflow-hidden">
      {data && data.nodes.length > 0 ? (
        <ForceGraph data={data} filter={filter} showNotes={showNotes} />
      ) : (
        <div className="flex h-full items-center justify-center bg-stone-50">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="5" cy="6" r="2.2" /><circle cx="19" cy="6" r="2.2" /><circle cx="12" cy="13" r="2.2" />
                <circle cx="5" cy="19" r="2.2" /><circle cx="19" cy="19" r="2.2" />
                <path d="M7 7l3.5 4.5M17 7l-3.5 4.5M7 18l3.5-4M17 18l-3.5-4" />
              </svg>
            </div>
            <p className="text-sm text-stone-500">
              {data ? "Your graph will appear once concepts emerge from your notes." : "Loading…"}
            </p>
          </div>
        </div>
      )}

      {/* Floating control panel */}
      <div className="pointer-events-none absolute left-6 top-6 flex flex-col gap-3">
        <div className="pointer-events-auto rounded-2xl border border-stone-200 bg-white/85 px-4 py-3.5 backdrop-blur-md shadow-sm w-[268px]">
          <div className="mb-3 flex items-baseline justify-between">
            <h1 className="text-[15px] font-semibold tracking-tight text-stone-900">
              Knowledge Graph
            </h1>
            <span className="text-[10px] tabular-nums text-stone-300">
              {conceptCount}·{noteCount}·{linkCount}
            </span>
          </div>

          <div className="relative">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter…"
              className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pl-7 pr-3 text-xs placeholder-stone-400 focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <label className="mt-3 flex cursor-pointer items-center justify-between text-xs text-stone-600">
            <span>Show notes</span>
            <button
              onClick={() => setShowNotes((v) => !v)}
              className={`relative h-4 w-7 rounded-full transition ${
                showNotes ? "bg-indigo-500" : "bg-stone-200"
              }`}
            >
              <span
                className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition ${
                  showNotes ? "left-3.5" : "left-0.5"
                }`}
              />
            </button>
          </label>

          <div className="mt-3 flex items-center gap-3 border-t border-stone-100 pt-3 text-[10px] text-stone-400">
            <Legend color="#6366f1" label="Concept" />
            <Legend color="#9ca3af" label="Note" />
          </div>
        </div>

        <p className="pointer-events-none px-1 text-[10px] text-stone-400">
          Click a node to open · drag to rearrange
        </p>
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      <span>{label}</span>
    </div>
  );
}
