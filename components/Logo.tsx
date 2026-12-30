import type { MouseEvent } from "react";

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 34, className = "" }: BrandMarkProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[11px] bg-[#0f2118] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09)] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
        <rect x="1" y="1" width="9.5" height="9.5" rx="2.6" fill="#c8f56a" />
        <rect x="13.5" y="1" width="9.5" height="9.5" rx="2.6" fill="#2da44e" />
        <rect x="1" y="13.5" width="9.5" height="9.5" rx="2.6" fill="#2da44e" />
        <rect x="13.5" y="13.5" width="9.5" height="9.5" rx="2.6" fill="#3ddc84" />
      </svg>
    </span>
  );
}

interface LogoProps {
  onHome?: () => void;
}

export default function Logo({ onHome }: LogoProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onHome) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onHome();
  };

  return (
    <a
      href="/"
      onClick={handleClick}
      className="inline-flex shrink-0 items-center gap-2.5 rounded-xl"
      aria-label="Streak Cards home"
    >
      <BrandMark />
      <span className="font-display text-[21px] font-extrabold leading-none tracking-[-0.02em] text-ink">
        Streak<span className="text-brand">Cards</span>
      </span>
    </a>
  );
}
