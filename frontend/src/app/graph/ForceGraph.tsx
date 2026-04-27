"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { GraphData, GraphNode, GraphLink } from "@/lib/api";

// react-force-graph uses canvas → must load client-only
const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false }) as any;

const COLOR = {
  concept: "#6366f1",
  conceptMuted: "#c7d2fe",
  note: "#9ca3af",
  noteMuted: "#e5e7eb",
  highlight: "#0ea5e9",
  bg: "#fafafa",
} as const;

interface Props {
  data: GraphData;
  filter: string;
  showNotes: boolean;
}

export default function ForceGraph({ data, filter, showNotes }: Props) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hoverId, setHoverId] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const obs = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: width, h: height });
    });
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  // Filter graph
  const filteredData = (() => {
    let nodes = data.nodes;
    if (!showNotes) nodes = nodes.filter((n) => n.type === "concept");
    if (filter.trim()) {
      const q = filter.toLowerCase();
      nodes = nodes.filter((n) => n.label.toLowerCase().includes(q));
    }
    const ids = new Set(nodes.map((n) => n.id));
    const links = data.links.filter((l) => {
      const s = typeof l.source === "string" ? l.source : (l.source as GraphNode).id;
      const t = typeof l.target === "string" ? l.target : (l.target as GraphNode).id;
      return ids.has(s) && ids.has(t);
    });
    return { nodes, links };
  })();

  const isHighlighted = useCallback(
    (node: GraphNode) => {
      if (!hoverId) return true;
      if (node.id === hoverId) return true;
      return data.links.some((l) => {
        const s = typeof l.source === "string" ? l.source : (l.source as GraphNode).id;
        const t = typeof l.target === "string" ? l.target : (l.target as GraphNode).id;
        return (s === hoverId && t === node.id) || (t === hoverId && s === node.id);
      });
    },
    [hoverId, data.links],
  );

  const linkHighlighted = useCallback(
    (link: GraphLink) => {
      if (!hoverId) return true;
      const s = typeof link.source === "string" ? link.source : (link.source as GraphNode).id;
      const t = typeof link.target === "string" ? link.target : (link.target as GraphNode).id;
      return s === hoverId || t === hoverId;
    },
    [hoverId],
  );

  return (
    <div ref={containerRef} className="absolute inset-0 bg-[#fafafa]">
      {size.w > 0 && (
        <ForceGraph2D
          graphData={filteredData}
          width={size.w}
          height={size.h}
          backgroundColor={COLOR.bg}
          nodeRelSize={4}
          nodeVal={(n: GraphNode) =>
            n.type === "concept" ? 1 + Math.sqrt(n.weight) * 1.5 : 0.6
          }
          linkColor={(l: GraphLink) =>
            linkHighlighted(l) ? "rgba(99, 102, 241, 0.35)" : "rgba(0, 0, 0, 0.04)"
          }
          linkWidth={(l: GraphLink) => (linkHighlighted(l) ? 1.2 : 0.6)}
          nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, scale: number) => {
            const n = node as GraphNode & { x: number; y: number };
            const highlighted = isHighlighted(n);
            const r = n.type === "concept" ? 3.5 + Math.sqrt(n.weight) * 1.4 : 2.5;

            ctx.beginPath();
            ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
            ctx.fillStyle =
              n.id === hoverId
                ? COLOR.highlight
                : highlighted
                ? n.type === "concept"
                  ? COLOR.concept
                  : COLOR.note
                : n.type === "concept"
                ? COLOR.conceptMuted
                : COLOR.noteMuted;
            ctx.fill();

            const showLabel =
              n.id === hoverId || (n.type === "concept" && (scale > 1.3 || n.weight >= 2));
            if (showLabel) {
              const fontSize = 11 / scale;
              ctx.font = `${fontSize}px ui-sans-serif, system-ui, sans-serif`;
              ctx.fillStyle = highlighted ? "#1f2937" : "#9ca3af";
              ctx.textAlign = "center";
              ctx.textBaseline = "top";
              const label = n.label.length > 24 ? n.label.slice(0, 23) + "…" : n.label;
              ctx.fillText(label, n.x, n.y + r + 2);
            }
          }}
          onNodeHover={(node: any) => {
            setHoverId(node ? (node as GraphNode).id : null);
            if (containerRef.current) {
              containerRef.current.style.cursor = node ? "pointer" : "default";
            }
          }}
          onNodeClick={(node: any) => {
            const n = node as GraphNode;
            if (n.type === "concept") router.push(`/concepts/${n.ref_id}`);
            else router.push(`/notes/${n.ref_id}`);
          }}
          cooldownTicks={120}
          warmupTicks={60}
        />
      )}
    </div>
  );
}
