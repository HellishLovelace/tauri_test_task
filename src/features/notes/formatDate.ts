const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatUpdatedAt(timestampMs: number): string {
  return dateFormat.format(new Date(timestampMs));
}
