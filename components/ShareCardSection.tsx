"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, ImageDown, LoaderCircle, RectangleHorizontal, Square } from "lucide-react";
import {
  CARD_DIMENSIONS,
  cardFileName,
  renderCard,
  type CardRenderData,
  type CardSize,
} from "@/lib/card";
import type { ContributionDay, GitHubUser, LanguageStat, StreakStats } from "@/lib/types";

interface ShareCardSectionProps {
  user: GitHubUser;
  streak: StreakStats | null;
  totalStars: number;
  repoCount: number;
  languages: LanguageStat[];
  days: ContributionDay[] | null;
  rangeLabel: string;
}

type DownloadState = "idle" | "downloading" | "done";

export default function ShareCardSection({
  user,
  streak,
  totalStars,
  repoCount,
  languages,
  days,
  rangeLabel,
}: ShareCardSectionProps) {
  const [size, setSize] = useState<CardSize>("square");
  const [drawing, setDrawing] = useState(true);
  const [downloadState, setDownloadState] = useState<DownloadState>("idle");
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneTimer = useRef<number | null>(null);

  const dimensions = CARD_DIMENSIONS[size];

  const cardData = useMemo<Omit<CardRenderData, "size">>(
    () => ({
      user,
      stats: streak,
      totalStars,
      repoCount,
      languages,
      days,
      rangeLabel,
    }),
    [user, streak, totalStars, repoCount, languages, days, rangeLabel],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    setDrawing(true);
    setError(null);
    setDownloadState("idle");

    renderCard(canvas, { ...cardData, size }, () => !cancelled)
      .then(() => {
        if (!cancelled) setDrawing(false);
        if (!cancelled) setError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setDrawing(false);
          setError("The card preview could not be drawn. Try refreshing the page.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cardData, size]);

  useEffect(
    () => () => {
      if (doneTimer.current !== null) window.clearTimeout(doneTimer.current);
    },
    [],
  );

  const chooseSize = (nextSize: CardSize) => {
    if (nextSize === size) return;
    setSize(nextSize);
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas || drawing) return;

    if (doneTimer.current !== null) {
      window.clearTimeout(doneTimer.current);
      doneTimer.current = null;
    }

    setDownloadState("downloading");
    setError(null);

    try {
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, "image/png");
      });
      if (!blob) throw new Error("The PNG could not be created.");

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = cardFileName(user.login, size);
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);

      setDownloadState("done");
      doneTimer.current = window.setTimeout(() => {
        setDownloadState("idle");
        doneTimer.current = null;
      }, 2200);
    } catch {
      setDownloadState("idle");
      setError("The PNG could not be downloaded. Try again.");
    }
  };

  const buttonLabel = drawing
    ? "Drawing card…"
    : downloadState === "downloading"
      ? "Preparing PNG…"
      : downloadState === "done"
        ? "PNG downloaded"
        : "Download PNG";

  return (
    <section id="share-card" aria-labelledby="share-heading" className="panel scroll-mt-[136px] overflow-hidden p-5 sm:p-7 md:scroll-mt-24">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <span className="eyebrow-pill">
            <ImageDown size={13} aria-hidden="true" />
            Share card
          </span>
          <h2 id="share-heading" className="mt-3 font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[30px]">
            Ready to post.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Pick square for feeds or wide for banners. The PNG is drawn in your browser from @{user.login}&apos;s public data.
          </p>
        </div>

        <div
          role="group"
          aria-label="Card size"
          className="inline-flex w-fit shrink-0 rounded-full border border-line bg-surface-2 p-1"
        >
          <button
            type="button"
            aria-pressed={size === "square"}
            onClick={() => chooseSize("square")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition duration-200 ${
              size === "square" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            <Square size={14} aria-hidden="true" />
            Square
            <span className="text-[10px] font-extrabold opacity-55">1:1</span>
          </button>
          <button
            type="button"
            aria-pressed={size === "wide"}
            onClick={() => chooseSize("wide")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition duration-200 ${
              size === "wide" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            <RectangleHorizontal size={14} aria-hidden="true" />
            Wide
            <span className="text-[10px] font-extrabold opacity-55">16:9</span>
          </button>
        </div>
      </div>

      <div className="mx-auto mt-6 max-w-2xl">
        <div
          className="relative overflow-hidden rounded-[24px] bg-[#07110D] p-2 shadow-[0_36px_70px_-36px_rgba(0,0,0,0.55)] ring-1 ring-white/10 sm:p-3"
          aria-busy={drawing}
        >
          <canvas
            ref={canvasRef}
            width={dimensions.exportWidth}
            height={dimensions.exportHeight}
            role="img"
            aria-label={`Shareable ${dimensions.label.toLowerCase()} streak card for @${user.login}: ${streak ? `${streak.current} day current streak, ${streak.longest} day longest streak, ${streak.total} contributions` : "contribution data unavailable"}, ${totalStars} total stars.`}
            className="relative z-10 block h-auto w-full rounded-[18px]"
          />
          {drawing ? (
            <div className="absolute inset-2 z-20 grid place-items-center rounded-[18px] bg-[#07110D]/70 text-xs font-semibold text-white/85 sm:inset-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-black/35 px-3.5 py-2 backdrop-blur-sm">
                <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                Drawing card…
              </span>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2 text-center">
          <button
            type="button"
            onClick={handleDownload}
            disabled={drawing || downloadState === "downloading"}
            className="btn btn-primary h-12 px-6 text-[15px]"
          >
            {drawing || downloadState === "downloading" ? (
              <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
            ) : downloadState === "done" ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <Download size={18} aria-hidden="true" />
            )}
            {buttonLabel}
          </button>
          <p className="text-xs font-medium text-muted">
            {dimensions.exportWidth} × {dimensions.exportHeight} px · {dimensions.ratio} {dimensions.label.toLowerCase()} · PNG
          </p>
          {error ? (
            <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-300">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
