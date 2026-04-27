export function extractYouTubeId(url: string): string | null {
  const match = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export function youtubeThumbnail(url: string, quality: "mq" | "hq" | "max" = "mq"): string | null {
  const id = extractYouTubeId(url);
  if (!id) return null;
  const map = { mq: "mqdefault", hq: "hqdefault", max: "maxresdefault" };
  return `https://i.ytimg.com/vi/${id}/${map[quality]}.jpg`;
}

export function formatRelativeDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const ms = now.getTime() - d.getTime();
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function groupByTime<T extends { created_at: string }>(items: T[]): Array<{ label: string; items: T[] }> {
  const today: T[] = [];
  const week: T[] = [];
  const month: T[] = [];
  const earlier: T[] = [];
  const now = new Date();

  for (const item of items) {
    const days = Math.floor((now.getTime() - new Date(item.created_at).getTime()) / (1000 * 60 * 60 * 24));
    if (days < 1) today.push(item);
    else if (days < 7) week.push(item);
    else if (days < 30) month.push(item);
    else earlier.push(item);
  }

  return [
    { label: "Today", items: today },
    { label: "This week", items: week },
    { label: "This month", items: month },
    { label: "Earlier", items: earlier },
  ].filter((g) => g.items.length > 0);
}
