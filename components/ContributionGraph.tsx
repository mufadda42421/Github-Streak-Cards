"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Flame, GitCommitHorizontal, Trophy } from "lucide-react";
import { columnCount, computeStreaks, formatDayLong, monthLabels, weekdayOffset } from "@/lib/contributions";
import { fullNumber, plural } from "@/lib/format";
import type { ContributionCalendar, ContributionDay } from "@/lib/types";

interface ContributionGraphProps {
  calendar: ContributionCalendar | null;
  error: string | null;
}

const CELL = 11;
const GAP = 3;
const LEVELS = [0, 1, 2, 3, 4];

export default function ContributionGraph({ calendar, error }: ContributionGraphProps) {
  const [hovered, setHovered] = useState<ContributionDay | null>(null);
  const days = calendar?.days ?? [];

  const stats = useMemo(() => (calendar ? computeStreaks(calendar.days) : null), [calendar]);
  const labels = useMemo(() => monthLabels(days, 2), [days]);
  const cols = useMemo(() => Math.max(1, columnCount(days)), [days]);
  const offset = useMemo(() => weekdayOffset(days), [days]);
  const graphWidth = cols * CELL + Math.max(0, cols - 1) * GAP;

  useEffect(() => {
    setHovered(null);
  }, [calendar]);

  const activeDay = hovered && days.some((day) => day.date === hovered.date) ? hovered : null;

  const tiles = [
    {
      label: "Current streak",
      value: stats ? fullNumber(stats.current) : "—",
      unit: stats ? plural(stats.current, "day") : "",
      icon: Flame,
      accent: true,
    },
    {
      label: "Longest streak",
      value: stats ? fullNumber(stats.longest) : "—",
      unit: stats ? plural(stats.longest, "day") : "",
      icon: Trophy,
      accent: false,
    },
    {
      label: "Total contributions",
      value: stats ? fullNumber(stats.total) : "—",
      unit: stats ? "last year" : "",
      icon: GitCommitHorizontal,
      accent: false,
    },
  ];

  return (
    <section className="panel h-full p-5 sm:p-6" aria-labelledby="contributions-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="contributions-heading" className="font-display text-xl font-bold tracking-[-0.015em] text-ink sm:text-[22px]">
            Contribution activity
          </h2>
          <p className="mt-1 text-sm text-muted">Public contributions over the last 12 months.</p>
        </div>
        <span className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-bold text-muted">
          Last 12 months
        </span>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.label}
              className={`min-w-0 rounded-2xl border px-2.5 py-3 sm:px-4 sm:py-3.5 ${
                tile.accent ? "border-brand/25 bg-brand-soft" : "border-line/70 bg-surface-2/60"
              }`}
            >
              <div className={`flex items-start gap-1.5 text-[10.5px] font-bold leading-tight sm:text-xs ${tile.accent ? "text-brand" : "text-muted"}`}>
                <Icon size={14} className="mt-px shrink-0" aria-hidden="true" />
                <span>{tile.label}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-display text-2xl font-bold leading-none tracking-[-0.02em] tabular-nums text-ink sm:text-[28px]">
                  {tile.value}
                </span>
                {tile.unit ? <span className="text-[10px] font-semibold text-muted sm:text-[11px]">{tile.unit}</span> : null}
              </div>
            </div>
          );
        })}
      </div>

      {calendar && stats ? (
        <div className="mt-4 rounded-2xl border border-line/70 bg-surface-2/55 p-4">
          <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
            <p aria-live="polite">
              {activeDay ? (
                <>
                  <span className="font-bold text-ink">{formatDayLong(activeDay.date)}</span>
                  <span>
                    {" "}
                    · {fullNumber(activeDay.count)} {plural(activeDay.count, "contribution")}
                  </span>
                </>
              ) : (
                "Hover or tap a square to see a day."
              )}
            </p>
            <span className="hidden text-[11px] text-muted sm:inline">
              {fullNumber(stats.activeDays)} active {plural(stats.activeDays, "day")}
            </span>
          </div>

          <div className="mt-3 overflow-x-auto pb-2">
            <div
              className="mx-auto"
              style={{ width: graphWidth }}
              role="img"
              aria-label={`Contribution graph for the last 12 months: ${fullNumber(stats.total)} contributions, a current streak of ${stats.current} ${plural(stats.current, "day")}, and a longest streak of ${stats.longest} ${plural(stats.longest, "day")}.`}
            >
              <div className="relative h-4" aria-hidden="true">
                {labels.map((label) => (
                  <span
                    key={`${label.col}-${label.label}`}
                    className="absolute top-0 text-[10px] font-semibold leading-none text-muted"
                    style={{ left: label.col * (CELL + GAP) }}
                  >
                    {label.label}
                  </span>
                ))}
              </div>
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${cols}, ${CELL}px)`,
                  gridTemplateRows: `repeat(7, ${CELL}px)`,
                  gap: `${GAP}px`,
                }}
                aria-hidden="true"
              >
                {days.map((day, index) => {
                  const slot = offset + index;
                  const col = Math.floor(slot / 7);
                  const row = slot % 7;
                  const active = activeDay?.date === day.date;
                  return (
                    <div
                      key={day.date}
                      className="heat-cell"
                      onMouseEnter={() => setHovered(day)}
                      onMouseLeave={() => setHovered(null)}
                      onPointerDown={() => setHovered(day)}
                      style={{
                        gridColumn: col + 1,
                        gridRow: row + 1,
                        backgroundColor: `var(--heat-${day.level})`,
                        boxShadow: active ? "0 0 0 2px var(--ink)" : undefined,
                        zIndex: active ? 3 : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] text-muted">
            <span>
              {fullNumber(stats.activeDays)} active {plural(stats.activeDays, "day")}
            </span>
            <span className="flex items-center gap-1.5" aria-hidden="true">
              Less
              {LEVELS.map((level) => (
                <span
                  key={level}
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{ backgroundColor: `var(--heat-${level})` }}
                />
              ))}
              More
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-surface-2/50 px-5 py-7 text-center" role="status">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-surface text-muted">
            <BarChart3 size={20} aria-hidden="true" />
          </span>
          <p className="mt-3 font-display text-base font-bold text-ink">Contribution graph is not available right now.</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
            The rest of the card is up to date. {error ? "The public contribution calendar could not be loaded." : ""} Try again in a few minutes.
          </p>
        </div>
      )}
    </section>
  );
}
