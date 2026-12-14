export function cairoParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** Midnight at the start of a Cairo calendar day, stored as a UTC instant. */
export function cairoMidnight(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, -2, 0, 0, 0));
}

export function addFrequency(date: Date, frequency: string): Date {
  const next = new Date(date.getTime());
  if (frequency === "DAILY") next.setUTCDate(next.getUTCDate() + 1);
  else if (frequency === "WEEKLY") next.setUTCDate(next.getUTCDate() + 7);
  else if (frequency === "MONTHLY") next.setUTCMonth(next.getUTCMonth() + 1);
  else if (frequency === "Q3") next.setUTCMonth(next.getUTCMonth() + 3);
  else if (frequency === "Q6") next.setUTCMonth(next.getUTCMonth() + 6);
  else next.setUTCMonth(next.getUTCMonth() + 12);
  return next;
}

export function occurrencesInRange(
  anchor: Date,
  frequency: string,
  rangeStart: Date,
  rangeEnd: Date,
  until: Date,
): Date[] {
  const found: Date[] = [];
  let cursor = new Date(anchor.getTime());
  let guard = 0;
  while (cursor < rangeStart && guard < 8000) {
    cursor = addFrequency(cursor, frequency);
    guard += 1;
  }
  while (cursor < rangeEnd && cursor.getTime() <= until.getTime() && guard < 8000) {
    if (cursor >= rangeStart) found.push(new Date(cursor.getTime()));
    cursor = addFrequency(cursor, frequency);
    guard += 1;
  }
  return found;
}

export type Period = {
  key: string;
  start: Date;
  end: Date;
  days: number;
};

export function periodFromKey(raw: string | undefined, now = new Date()): Period {
  const current = cairoParts(now);
  let key = raw && raw.length > 0 ? raw : `${current.year}-${String(current.month).padStart(2, "0")}`;
  const quarter = /^(\d{4})-Q([1-4])$/.exec(key);
  if (quarter) {
    const year = Number(quarter[1]);
    const q = Number(quarter[2]);
    const month = (q - 1) * 3 + 1;
    const start = cairoMidnight(year, month, 1);
    const end = cairoMidnight(year, month + 3, 1);
    return { key, start, end, days: Math.round((end.getTime() - start.getTime()) / 86400000) };
  }
  const monthMatch = /^(\d{4})-(\d{2})$/.exec(key);
  if (!monthMatch) {
    key = `${current.year}-${String(current.month).padStart(2, "0")}`;
  }
  const match = /^(\d{4})-(\d{2})$/.exec(key)!;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const start = cairoMidnight(year, month, 1);
  const end = cairoMidnight(year, month + 1, 1);
  return { key, start, end, days: Math.round((end.getTime() - start.getTime()) / 86400000) };
}

export function overlapDays(start: Date, end: Date, rangeStart: Date, rangeEnd: Date): number {
  const from = Math.max(start.getTime(), rangeStart.getTime());
  const to = Math.min(end.getTime(), rangeEnd.getTime());
  if (to <= from) return 0;
  return (to - from) / 86400000;
}
