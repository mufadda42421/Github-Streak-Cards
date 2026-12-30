import { columnCount, monthLabels, weekdayOffset } from "@/lib/contributions";
import { fullNumber, plural } from "@/lib/format";
import type { ContributionDay, GitHubUser, LanguageStat, StreakStats } from "@/lib/types";

export type CardSize = "square" | "wide";

export interface CardDimensions {
  width: number;
  height: number;
  scale: number;
  exportWidth: number;
  exportHeight: number;
  label: string;
  ratio: string;
}

export const CARD_DIMENSIONS: Record<CardSize, CardDimensions> = {
  square: {
    width: 800,
    height: 800,
    scale: 2,
    exportWidth: 1600,
    exportHeight: 1600,
    label: "Square",
    ratio: "1:1",
  },
  wide: {
    width: 800,
    height: 450,
    scale: 2,
    exportWidth: 1600,
    exportHeight: 900,
    label: "Wide",
    ratio: "16:9",
  },
};

export interface CardRenderData {
  user: GitHubUser;
  stats: StreakStats | null;
  totalStars: number;
  repoCount: number;
  languages: LanguageStat[];
  days: ContributionDay[] | null;
  rangeLabel: string;
  size: CardSize;
}

const DISPLAY = '"Bricolage Grotesque Variable", "Bricolage Grotesque", "Manrope Variable", sans-serif';
const BODY = '"Manrope Variable", Manrope, sans-serif';

const INK = "#F2F9F4";
const MUTED = "rgba(232,246,237,0.64)";
const FAINT = "rgba(232,246,237,0.44)";
const BRAND = "#3DDC84";
const ACID = "#C8F56A";
const HEAT = ["#15251D", "#0E4429", "#006D32", "#26A641", "#39D353"];

interface TileStat {
  label: string;
  value: string;
  caption: string;
  accent?: boolean;
  color: string;
}

let fontsPromise: Promise<void> | null = null;
const avatarCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadFonts(): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) return Promise.resolve();
  if (fontsPromise) return fontsPromise;

  fontsPromise = Promise.all([
    document.fonts.load('700 36px "Bricolage Grotesque Variable"'),
    document.fonts.load('800 13px "Bricolage Grotesque Variable"'),
    document.fonts.load('600 16px "Manrope Variable"'),
    document.fonts.load('800 10px "Manrope Variable"'),
  ])
    .then(() => document.fonts.ready)
    .then(() => undefined)
    .catch(() => undefined);

  return fontsPromise;
}

function sizedAvatarUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("s", "360");
    return parsed.toString();
  } catch {
    return url;
  }
}

function loadAvatar(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const cached = avatarCache.get(url);
  if (cached) return cached;

  const request = (async () => {
    try {
      const response = await fetch(sizedAvatarUrl(url), { mode: "cors", cache: "force-cache" });
      if (!response.ok) return null;

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      return await new Promise<HTMLImageElement | null>((resolve) => {
        const image = new Image();
        image.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(image);
        };
        image.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        };
        image.src = objectUrl;
      });
    } catch {
      return null;
    }
  })();

  avatarCache.set(url, request);
  return request;
}

function setFont(ctx: CanvasRenderingContext2D, weight: number, size: number, family: string = BODY) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string | CanvasGradient,
) {
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  stroke: string,
  lineWidth = 1,
) {
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;

  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

function drawFitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  baseline: number,
  maxWidth: number,
  maxSize: number,
  minSize: number,
  weight: number,
  family: string,
  color: string,
) {
  let size = maxSize;
  for (;;) {
    setFont(ctx, weight, size, family);
    if (size <= minSize || ctx.measureText(text).width <= maxWidth) break;
    size -= 0.5;
  }
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, baseline);
}

function drawTracking(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  baseline: number,
  spacing: number,
  color: string,
  align: "left" | "right" = "left",
): number {
  const characters = Array.from(text);
  const widths = characters.map((character) => ctx.measureText(character).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + spacing * Math.max(0, characters.length - 1);
  let cursor = align === "right" ? x - total : x;

  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  characters.forEach((character, index) => {
    ctx.fillText(character, cursor, baseline);
    cursor += widths[index] + spacing;
  });

  return total;
}

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const base = ctx.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, "#0B1D14");
  base.addColorStop(0.52, "#07120D");
  base.addColorStop(1, "#0B1910");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  const topGlow = ctx.createRadialGradient(width * 0.88, -height * 0.05, 0, width * 0.88, -height * 0.05, width * 0.72);
  topGlow.addColorStop(0, "rgba(61,220,132,0.24)");
  topGlow.addColorStop(0.42, "rgba(61,220,132,0.07)");
  topGlow.addColorStop(1, "rgba(61,220,132,0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  const bottomGlow = ctx.createRadialGradient(width * 0.02, height * 1.02, 0, width * 0.02, height * 1.02, width * 0.66);
  bottomGlow.addColorStop(0, "rgba(200,245,106,0.14)");
  bottomGlow.addColorStop(0.5, "rgba(200,245,106,0.035)");
  bottomGlow.addColorStop(1, "rgba(200,245,106,0)");
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let x = 20; x < width; x += 28) {
    for (let y = 20; y < height; y += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  strokeRoundRect(ctx, 16, 16, width - 32, height - 32, 26, "rgba(255,255,255,0.075)");
}

function drawBrandMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  fillRoundRect(ctx, x, y, size, size, size * 0.3, "rgba(200,245,106,0.10)");
  strokeRoundRect(ctx, x + 0.5, y + 0.5, size - 1, size - 1, size * 0.3 - 0.5, "rgba(255,255,255,0.16)");

  const tile = size * 0.27;
  const gap = size * 0.1;
  const start = x + (size - tile * 2 - gap) / 2;
  const top = y + (size - tile * 2 - gap) / 2;
  const colors = [ACID, "#2DA44E", "#2DA44E", "#3DDC84"];
  const positions = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ];

  positions.forEach(([col, row], index) => {
    fillRoundRect(ctx, start + col * (tile + gap), top + row * (tile + gap), tile, tile, tile * 0.3, colors[index]);
  });
}

function drawTopBar(ctx: CanvasRenderingContext2D, width: number, margin: number, topY: number, rangeLabel: string) {
  drawBrandMark(ctx, margin, topY, 24);

  setFont(ctx, 800, 12, BODY);
  drawTracking(ctx, "STREAK CARDS", margin + 34, topY + 16.5, 2.2, "rgba(242,249,244,0.92)");

  setFont(ctx, 700, 9.6, BODY);
  drawTracking(ctx, (rangeLabel || "Last 12 months").toUpperCase(), width - margin, topY + 16.5, 1.3, FAINT, "right");
}

function initialsFor(user: GitHubUser): string {
  const source = (user.name?.trim() || user.login).replace(/[^a-zA-Z0-9 ]/g, " ");
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return user.login.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  avatar: HTMLImageElement | null,
  user: GitHubUser,
  x: number,
  y: number,
  size: number,
) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const radius = size / 2;

  const ring = ctx.createLinearGradient(x, y, x + size, y + size);
  ring.addColorStop(0, BRAND);
  ring.addColorStop(1, ACID);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 3.5, 0, Math.PI * 2);
  ctx.fillStyle = ring;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#0B1712";
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 2.2, 0, Math.PI * 2);
  ctx.clip();

  if (avatar && avatar.width > 0 && avatar.height > 0) {
    const scale = Math.max((radius * 2) / avatar.width, (radius * 2) / avatar.height);
    const drawWidth = avatar.width * scale;
    const drawHeight = avatar.height * scale;
    ctx.drawImage(avatar, cx - drawWidth / 2, cy - drawHeight / 2, drawWidth, drawHeight);
  } else {
    const fill = ctx.createLinearGradient(x, y, x + size, y + size);
    fill.addColorStop(0, "#2DA44E");
    fill.addColorStop(1, "#C8F56A");
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, size, size);

    setFont(ctx, 800, size * 0.32, DISPLAY);
    ctx.fillStyle = "#07130E";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initialsFor(user), cx, cy + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  ctx.restore();
}

function drawStatTile(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stat: TileStat) {
  const tall = h >= 100;

  if (stat.accent) {
    const fill = ctx.createLinearGradient(x, y, x + w, y + h);
    fill.addColorStop(0, "rgba(61,220,132,0.20)");
    fill.addColorStop(1, "rgba(61,220,132,0.055)");
    fillRoundRect(ctx, x, y, w, h, tall ? 20 : 17, fill);
    strokeRoundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, tall ? 20 : 17, "rgba(61,220,132,0.36)");
  } else {
    fillRoundRect(ctx, x, y, w, h, tall ? 20 : 17, "rgba(255,255,255,0.045)");
    strokeRoundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, tall ? 20 : 17, "rgba(255,255,255,0.085)");
  }

  const pad = tall ? 15.5 : 13;
  const labelSize = tall ? 8.7 : 8.1;
  const labelBaseline = y + (tall ? 23 : 18.5);
  const valueBaseline = y + (tall ? 65 : 51.5);
  const captionBaseline = y + (tall ? 88 : 68);

  setFont(ctx, 800, labelSize, BODY);
  const labelWidth = drawTracking(ctx, stat.label, x + pad, labelBaseline, 0.55, stat.accent ? "rgba(200,245,106,0.88)" : MUTED);

  // A small colored dot after the label keeps the tile scannable without an icon font.
  ctx.beginPath();
  ctx.arc(Math.min(x + w - pad - 3, x + pad + labelWidth + 8), labelBaseline - 3, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = stat.color;
  ctx.fill();

  drawFitText(ctx, stat.value, x + pad, valueBaseline, w - pad * 2, tall ? 36 : 28.5, 17, 700, DISPLAY, INK);

  setFont(ctx, 500, tall ? 10.2 : 9.4, BODY);
  ctx.fillStyle = FAINT;
  ctx.textAlign = "left";
  ctx.fillText(truncateText(ctx, stat.caption, w - pad * 2), x + pad, captionBaseline);
}

function drawHeatGrid(
  ctx: CanvasRenderingContext2D,
  days: ContributionDay[],
  x: number,
  y: number,
  width: number,
  gap: number,
  monthFontSize: number,
): { cell: number; height: number } {
  const cols = Math.max(1, columnCount(days));
  const offset = weekdayOffset(days);
  const cell = (width - gap * (cols - 1)) / cols;
  const radius = Math.max(1.4, cell * 0.22);

  const minLabelGap = Math.max(1, Math.ceil(18 / (cell + gap)));
  for (const label of monthLabels(days, minLabelGap)) {
    setFont(ctx, 600, monthFontSize, BODY);
    ctx.fillStyle = FAINT;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(label.label, x + label.col * (cell + gap), y - 6);
  }

  days.forEach((day, index) => {
    const slot = offset + index;
    const col = Math.floor(slot / 7);
    const row = slot % 7;
    if (col >= cols) return;
    fillRoundRect(
      ctx,
      x + col * (cell + gap),
      y + row * (cell + gap),
      cell,
      cell,
      radius,
      HEAT[Math.max(0, Math.min(4, day.level))],
    );
  });

  return { cell, height: 7 * cell + 6 * gap };
}

function drawLegend(ctx: CanvasRenderingContext2D, xRight: number, y: number, size: number) {
  const gap = 3;
  setFont(ctx, 600, size < 9 ? 8 : 8.6, BODY);
  ctx.fillStyle = FAINT;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "right";
  ctx.fillText("More", xRight, y + size - 0.8);
  const moreWidth = ctx.measureText("More").width;

  let cursor = xRight - moreWidth - 7;
  for (let step = 4; step >= 0; step -= 1) {
    cursor -= size;
    fillRoundRect(ctx, cursor, y, size, size, 2.2, HEAT[step]);
    cursor -= gap;
  }

  cursor -= 2;
  setFont(ctx, 600, size < 9 ? 8 : 8.6, BODY);
  ctx.fillStyle = FAINT;
  ctx.textAlign = "right";
  ctx.fillText("Less", cursor, y + size - 0.8);
  ctx.textAlign = "left";
}

function drawLanguagePanel(
  ctx: CanvasRenderingContext2D,
  languages: LanguageStat[],
  x: number,
  y: number,
  w: number,
  h: number,
  wide: boolean,
) {
  const pad = wide ? 20 : 24;
  const radius = wide ? 17 : 19;
  const ix = x + pad;
  const ir = x + w - pad;
  const maxRows = wide ? 4 : 5;
  const rowH = wide ? 23 : 25;
  const rowTop = y + (wide ? 40 : 52);

  fillRoundRect(ctx, x, y, w, h, radius, "rgba(255,255,255,0.04)");
  strokeRoundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius, "rgba(255,255,255,0.085)");

  setFont(ctx, 800, wide ? 8.8 : 9.5, BODY);
  drawTracking(ctx, "TOP LANGUAGES", ix, y + (wide ? 28 : 33), wide ? 0.95 : 1.25, MUTED);

  setFont(ctx, 700, wide ? 7.8 : 8.5, BODY);
  drawTracking(ctx, "BY PUBLIC REPOSITORIES", ir, y + (wide ? 28 : 33), 0.9, FAINT, "right");

  if (languages.length === 0) {
    setFont(ctx, 500, 12, BODY);
    ctx.fillStyle = FAINT;
    ctx.textAlign = "left";
    ctx.fillText("No language data yet.", ix, rowTop + 14);
    return;
  }

  const dotOffset = wide ? 3.2 : 3.5;
  const nameX = ix + (wide ? 13 : 16);
  const nameMax = wide ? 96 : 158;
  const barX = ix + (wide ? 116 : 186);
  const barEnd = ir - (wide ? 58 : 120);
  const barWidth = barEnd - barX;

  languages.slice(0, maxRows).forEach((language, index) => {
    const center = rowTop + index * rowH + 7;

    ctx.beginPath();
    ctx.arc(ix + dotOffset, center, wide ? 3.1 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = language.color;
    ctx.fill();

    setFont(ctx, 600, wide ? 10.8 : 11.5, BODY);
    ctx.fillStyle = "rgba(242,249,244,0.92)";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(truncateText(ctx, language.name, nameMax), nameX, center + 4);

    fillRoundRect(ctx, barX, center - (wide ? 3 : 3.5), barWidth, wide ? 6 : 7, 3, "rgba(255,255,255,0.075)");
    fillRoundRect(
      ctx,
      barX,
      center - (wide ? 3 : 3.5),
      Math.max(7, barWidth * Math.max(0, Math.min(1, language.share))),
      wide ? 6 : 7,
      3,
      language.color,
    );

    setFont(ctx, 600, wide ? 9.2 : 10.2, BODY);
    ctx.fillStyle = FAINT;
    ctx.textAlign = "right";
    ctx.fillText(
      wide ? `${language.count} ${plural(language.count, "repo")}` : `${language.count} ${plural(language.count, "repo")} · ${language.percent}%`,
      ir,
      center + 3.6,
    );
  });

  ctx.textAlign = "left";
}

function buildStats(data: CardRenderData): TileStat[] {
  const stats = data.stats;
  return [
    {
      label: "CURRENT STREAK",
      value: stats ? fullNumber(stats.current) : "—",
      caption: stats ? "days in a row" : "No data",
      accent: true,
      color: BRAND,
    },
    {
      label: "LONGEST STREAK",
      value: stats ? fullNumber(stats.longest) : "—",
      caption: stats ? "days personal best" : "No data",
      color: "#7DD3FC",
    },
    {
      label: "TOTAL CONTRIBUTIONS",
      value: stats ? fullNumber(stats.total) : "—",
      caption: stats ? "in the last year" : "No data",
      color: ACID,
    },
    {
      label: "TOTAL STARS",
      value: fullNumber(data.totalStars),
      caption: `across ${data.repoCount} ${plural(data.repoCount, "repo")}`,
      color: "#FBBF24",
    },
  ];
}

function drawSquareCard(ctx: CanvasRenderingContext2D, data: CardRenderData, avatar: HTMLImageElement | null) {
  const W = 800;
  const M = 48;

  drawBackground(ctx, W, 800);
  drawTopBar(ctx, W, M, 34, data.rangeLabel);

  drawAvatar(ctx, avatar, data.user, M, 92, 92);
  const textX = M + 92 + 22;
  const textMax = W - M - textX;
  const displayName = data.user.name?.trim() || data.user.login;

  drawFitText(ctx, displayName, textX, 125, textMax, 34, 22, 700, DISPLAY, INK);

  setFont(ctx, 700, 15.5, BODY);
  ctx.fillStyle = BRAND;
  ctx.textAlign = "left";
  ctx.fillText(`@${data.user.login}`, textX, 149);

  if (data.user.bio) {
    const bio = data.user.bio.replace(/\s+/g, " ").trim();
    setFont(ctx, 500, 13.5, BODY);
    ctx.fillStyle = MUTED;
    ctx.fillText(truncateText(ctx, bio, textMax), textX, 172);
  }

  const stats = buildStats(data);
  const gap = 14;
  const tileW = (W - M * 2 - gap * 3) / 4;
  stats.forEach((stat, index) => {
    drawStatTile(ctx, M + index * (tileW + gap), 208, tileW, 112, stat);
  });

  // Contribution panel
  const gy = 336;
  const gh = 184;
  const gPad = 22;
  const gx = M + gPad;
  const innerW = W - M * 2 - gPad * 2;

  fillRoundRect(ctx, M, gy, W - M * 2, gh, 19, "rgba(255,255,255,0.04)");
  strokeRoundRect(ctx, M + 0.5, gy + 0.5, W - M * 2 - 1, gh - 1, 19, "rgba(255,255,255,0.085)");

  setFont(ctx, 800, 9.5, BODY);
  drawTracking(ctx, "CONTRIBUTION ACTIVITY", gx, gy + 34, 1.25, MUTED);
  drawLegend(ctx, W - M - gPad, gy + 24.5, 9.5);

  if (data.days && data.days.length > 0) {
    drawHeatGrid(ctx, data.days, gx, gy + 64, innerW, 2.4, 8);
  } else {
    setFont(ctx, 600, 13.5, BODY);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "center";
    ctx.fillText("Contribution graph is not available right now.", W / 2, gy + 100);
    setFont(ctx, 500, 10.5, BODY);
    ctx.fillStyle = FAINT;
    ctx.fillText("The rest of this card is up to date.", W / 2, gy + 119);
    ctx.textAlign = "left";
  }

  drawLanguagePanel(ctx, data.languages, M, 536, W - M * 2, 194, false);

  setFont(ctx, 600, 10, BODY);
  ctx.fillStyle = FAINT;
  ctx.textAlign = "left";
  ctx.fillText(`github.com/${data.user.login}`, M, 766);
  ctx.textAlign = "right";
  ctx.fillText("Built with Streak Cards", W - M, 766);
  ctx.textAlign = "left";
}

function drawWideCard(ctx: CanvasRenderingContext2D, data: CardRenderData, avatar: HTMLImageElement | null) {
  const W = 800;
  const M = 44;

  drawBackground(ctx, W, 450);
  drawTopBar(ctx, W, M, 27, data.rangeLabel);

  drawAvatar(ctx, avatar, data.user, M, 76, 74);
  const textX = M + 74 + 20;
  const textMax = W - M - textX;
  const displayName = data.user.name?.trim() || data.user.login;

  drawFitText(ctx, displayName, textX, 103, textMax, 30, 20, 700, DISPLAY, INK);

  setFont(ctx, 700, 14.5, BODY);
  ctx.fillStyle = BRAND;
  ctx.textAlign = "left";
  ctx.fillText(`@${data.user.login}`, textX, 126);

  if (data.user.bio) {
    const bio = data.user.bio.replace(/\s+/g, " ").trim();
    setFont(ctx, 500, 12.5, BODY);
    ctx.fillStyle = MUTED;
    ctx.fillText(truncateText(ctx, bio, textMax), textX, 147);
  }

  const stats = buildStats(data);
  const gap = 12;
  const tileW = (W - M * 2 - gap * 3) / 4;
  stats.forEach((stat, index) => {
    drawStatTile(ctx, M + index * (tileW + gap), 168, tileW, 82, stat);
  });

  const panelY = 262;
  const panelH = 144;

  drawLanguagePanel(ctx, data.languages, M, panelY, 408, panelH, true);

  // Heatmap panel
  const hx = 468;
  const hw = 288;
  const hPad = 18;
  const hix = hx + hPad;
  const hir = hx + hw - hPad;
  const innerW = hir - hix;

  fillRoundRect(ctx, hx, panelY, hw, panelH, 17, "rgba(255,255,255,0.04)");
  strokeRoundRect(ctx, hx + 0.5, panelY + 0.5, hw - 1, panelH - 1, 17, "rgba(255,255,255,0.085)");

  setFont(ctx, 800, 8.8, BODY);
  drawTracking(ctx, "CONTRIBUTIONS", hix, panelY + 28, 0.95, MUTED);
  drawLegend(ctx, hir, panelY + 21, 8);

  if (data.days && data.days.length > 0) {
    drawHeatGrid(ctx, data.days, hix, panelY + 50, innerW, 1.25, 7.2);
    setFont(ctx, 600, 11.2, DISPLAY);
    ctx.fillStyle = "rgba(200,245,106,0.86)";
    ctx.textAlign = "left";
    ctx.fillText("Consistency compounds.", hix, panelY + 122);
  } else {
    setFont(ctx, 600, 11.5, BODY);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "left";
    ctx.fillText("Contribution graph is not", hix, panelY + 82);
    ctx.fillText("available right now.", hix, panelY + 98);
    setFont(ctx, 500, 9.5, BODY);
    ctx.fillStyle = FAINT;
    ctx.fillText("The rest of the card is up to date.", hix, panelY + 122);
  }
  ctx.textAlign = "left";

  setFont(ctx, 600, 9.5, BODY);
  ctx.fillStyle = FAINT;
  ctx.textAlign = "left";
  ctx.fillText(`github.com/${data.user.login}`, M, 430);
  ctx.textAlign = "right";
  ctx.fillText("Built with Streak Cards", W - M, 430);
  ctx.textAlign = "left";
}

/**
 * Draws the social card on a canvas. The canvas backing store is always 2x the
 * logical size, so the downloaded PNG is 1600 x 1600 or 1600 x 900.
 * `shouldDraw` lets the caller cancel a stale async render.
 */
export async function renderCard(
  canvas: HTMLCanvasElement,
  data: CardRenderData,
  shouldDraw: () => boolean = () => true,
): Promise<boolean> {
  const dimensions = CARD_DIMENSIONS[data.size];

  await loadFonts();
  const avatar = data.user.avatar_url ? await loadAvatar(data.user.avatar_url) : null;
  if (!shouldDraw()) return false;

  const backingWidth = dimensions.width * dimensions.scale;
  const backingHeight = dimensions.height * dimensions.scale;
  if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
    canvas.width = backingWidth;
    canvas.height = backingHeight;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available in this browser.");

  ctx.setTransform(dimensions.scale, 0, 0, dimensions.scale, 0, 0);
  ctx.clearRect(0, 0, dimensions.width, dimensions.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (data.size === "square") {
    drawSquareCard(ctx, data, avatar);
  } else {
    drawWideCard(ctx, data, avatar);
  }

  return true;
}

export function cardFileName(login: string, size: CardSize): string {
  return `streak-card-${login.toLowerCase()}-${size}.png`;
}

