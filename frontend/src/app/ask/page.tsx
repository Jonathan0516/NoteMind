"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED = [
  { icon: "🧭", text: "What have I learned recently?" },
  { icon: "🔬", text: "Summarize my Tech notes" },
  { icon: "🧩", text: "How do these concepts connect?" },
  { icon: "💡", text: "What's a recurring theme in my notes?" },
];

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";

  const renderContent = (text: string) => {
    const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
    return parts.map((part, i) => {
      const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (match) {
        return (
          <Link
            key={i}
            href={`/notes/${match[2]}`}
            className="rounded-md bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700 transition hover:bg-indigo-100"
          >
            {match[1]}
          </Link>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} animate-in fade-in slide-in-from-bottom-1 duration-300`}>
      <div
        className={`max-w-[82%] text-[14.5px] leading-[1.65] ${
          isUser
            ? "rounded-2xl rounded-br-md bg-stone-900 px-4 py-2.5 text-white"
            : "px-1 text-stone-800"
        }`}
      >
        {isUser ? <span className="whitespace-pre-wrap">{msg.content}</span> : renderContent(msg.content)}
      </div>
    </div>
  );
}

export default function AskPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function send(question: string) {
    if (!question.trim() || loading) return;
    const userMsg: Message = { role: "user", content: question };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setLoading(true);

    try {
      const history = next.slice(0, -1);
      const { answer } = await api.ask(question, history);
      setMessages([...next, { role: "assistant", content: answer }]);
    } catch {
      setMessages([
        ...next,
        { role: "assistant", content: "Something went wrong. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    send(input);
  }

  const empty = messages.length === 0;

  return (
    <div className="flex h-screen flex-col bg-stone-50">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-2xl flex-col px-8 pb-8 pt-12">
          {empty ? (
            <Welcome onSelect={send} />
          ) : (
            <div className="flex flex-col gap-5">
              {messages.map((msg, i) => (
                <MessageBubble key={i} msg={msg} />
              ))}
              {loading && (
                <div className="flex items-center gap-1.5 px-1 text-stone-400">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400" style={{ animationDelay: "0ms" }} />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400" style={{ animationDelay: "150ms" }} />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400" style={{ animationDelay: "300ms" }} />
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input — sticky bottom */}
      <div className="border-t border-stone-100 bg-stone-50/80 backdrop-blur-md">
        <div className="mx-auto max-w-2xl px-8 py-4">
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-sm transition focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-50"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your notes…"
              disabled={loading}
              className="flex-1 bg-transparent px-3 py-2 text-[15px] placeholder-stone-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white transition hover:bg-stone-700 disabled:opacity-30"
              aria-label="Send"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </button>
          </form>
          <p className="mt-2 text-center text-[11px] text-stone-300">
            Answers cite the notes they came from
          </p>
        </div>
      </div>
    </div>
  );
}

function Welcome({ onSelect }: { onSelect: (q: string) => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-xl text-white shadow-lg shadow-indigo-200/50">
        ✦
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
        Ask your knowledge base
      </h1>
      <p className="mt-2 max-w-sm text-sm text-stone-500">
        I&apos;ve read all your notes. Ask anything, and I&apos;ll cite my sources.
      </p>

      <div className="mt-10 grid w-full max-w-md grid-cols-1 gap-2 sm:grid-cols-2">
        {SUGGESTED.map((s) => (
          <button
            key={s.text}
            onClick={() => onSelect(s.text)}
            className="group flex items-center gap-3 rounded-2xl border border-stone-100 bg-white px-4 py-3 text-left transition hover:border-indigo-200 hover:bg-indigo-50/30"
          >
            <span className="text-base">{s.icon}</span>
            <span className="text-[13px] text-stone-700 group-hover:text-indigo-700">
              {s.text}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
