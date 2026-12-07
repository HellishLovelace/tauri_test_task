const timeFormat = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "сегодня, 14:05", "вчера, 09:30" or "03.12.2026" for older notes. */
export function formatUpdatedAt(timestampMs: number, now: Date = new Date()): string {
  const date = new Date(timestampMs);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) {
    return `сегодня, ${timeFormat.format(date)}`;
  }
  if (days === 1) {
    return `вчера, ${timeFormat.format(date)}`;
  }
  return dateFormat.format(date);
}

/** First non-empty line of a note body, for the list preview. */
export function notePreview(body: string): string {
  return (
    body
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? ""
  );
}
