import type { ContributionDay, StreakStats } from "@/lib/types";

const DAY_MS = 86_400_000;
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export interface MonthLabel {
  col: number;
  label: string;
}

export function parseDayMs(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function dayKeyFromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function localDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Weekday of the first day, using 0 = Sunday. */
export function weekdayOffset(days: ContributionDay[]): number {
  if (days.length === 0) return 0;
  return new Date(parseDayMs(days[0].date)).getUTCDay();
}

export function columnCount(days: ContributionDay[]): number {
  if (days.length === 0) return 0;
  return Math.ceil((weekdayOffset(days) + days.length) / 7);
}

/**
 * One label per week column, shown when that column starts a new month.
 * When the first partial month would sit too close to the next label, the
 * later month wins so labels never overlap.
 */
export function monthLabels(days: ContributionDay[], minColumnGap = 0): MonthLabel[] {
  const offset = weekdayOffset(days);
  const cols = columnCount(days);
  const raw: MonthLabel[] = [];
  let lastMonth = -1;

  for (let col = 0; col < cols; col += 1) {
    const firstIndex = Math.max(0, col * 7 - offset);
    const day = days[firstIndex];
    if (!day) continue;

    const month = new Date(parseDayMs(day.date)).getUTCMonth();
    if (month !== lastMonth) {
      raw.push({ col, label: MONTHS_SHORT[month] });
      lastMonth = month;
    }
  }

  const labels: MonthLabel[] = [];
  for (const label of raw) {
    const previous = labels[labels.length - 1];
    if (!previous) {
      labels.push(label);
      continue;
    }

    if (label.col - previous.col < minColumnGap) {
      if (labels.length === 1) labels[0] = label;
      continue;
    }

    labels.push(label);
  }

  return labels;
}

export function computeStreaks(days: ContributionDay[], now = new Date()): StreakStats {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const counts = new Map(sorted.map((day) => [day.date, day.count]));

  let longest = 0;
  let run = 0;
  for (const day of sorted) {
    if (day.count > 0) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }

  // A streak stays alive until the end of today when yesterday had activity.
  const todayKey = localDayKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = localDayKey(yesterday);

  let cursorKey: string | null = null;
  if ((counts.get(todayKey) ?? 0) > 0) {
    cursorKey = todayKey;
  } else if ((counts.get(yesterdayKey) ?? 0) > 0) {
    cursorKey = yesterdayKey;
  }

  let current = 0;
  if (cursorKey) {
    let cursorMs = parseDayMs(cursorKey);
    while ((counts.get(dayKeyFromMs(cursorMs)) ?? 0) > 0) {
      current += 1;
      cursorMs -= DAY_MS;
    }
  }

  const total = sorted.reduce((sum, day) => sum + day.count, 0);
  const activeDays = sorted.reduce((sum, day) => sum + (day.count > 0 ? 1 : 0), 0);

  return { current, longest, total, activeDays };
}

export function formatDayLong(date: string): string {
  const ms = parseDayMs(date);
  if (!Number.isFinite(ms)) return date;
  const parsed = new Date(ms);
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][parsed.getUTCDay()];
  return `${weekday}, ${MONTHS_SHORT[parsed.getUTCMonth()]} ${parsed.getUTCDate()}, ${parsed.getUTCFullYear()}`;
}

export function formatRangeLabel(days: ContributionDay[]): string {
  if (days.length === 0) return "Last 12 months";
  const first = new Date(parseDayMs(days[0].date));
  const last = new Date(parseDayMs(days[days.length - 1].date));
  const start = `${MONTHS_SHORT[first.getUTCMonth()]} ${first.getUTCFullYear()}`;
  const end = `${MONTHS_SHORT[last.getUTCMonth()]} ${last.getUTCFullYear()}`;
  return start === end ? start : `${start} – ${end}`;
}

export function formatMonthLong(monthIndex: number): string {
  return MONTHS_LONG[monthIndex] ?? "";
}
