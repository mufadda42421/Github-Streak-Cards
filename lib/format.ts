const numberFormatter = new Intl.NumberFormat("en-US");
const compactFormatter = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function fullNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function compactNumber(value: number): string {
  return compactFormatter.format(Number.isFinite(value) ? value : 0);
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return count === 1 ? singular : pluralForm;
}

export function formatRelativeFetched(fetchedAt: number, now = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - fetchedAt) / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds} seconds ago`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} ${plural(minutes, "minute")} ago`;
}

/** Human readable reset time for a GitHub rate limit. */
export function describeReset(resetAt: number | null | undefined, now = Date.now()): string {
  if (!resetAt) {
    return "Wait a few minutes, then try again.";
  }

  const diff = resetAt - now;
  if (diff <= 0) {
    return "The limit should be reset now. Try again.";
  }

  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(resetAt));
  const minutes = Math.ceil(diff / 60_000);
  let relative: string;
  if (minutes < 60) {
    relative = `in ${minutes} ${plural(minutes, "minute")}`;
  } else {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    relative = rest === 0 ? `in ${hours} ${plural(hours, "hour")}` : `in ${hours}h ${rest}m`;
  }

  return `The limit resets at ${time} (${relative}).`;
}
