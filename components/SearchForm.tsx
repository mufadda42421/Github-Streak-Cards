"use client";

import { useId } from "react";
import { ArrowRight, LoaderCircle, Search } from "lucide-react";

interface SearchFormProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading?: boolean;
  variant?: "hero" | "compact";
  placeholder?: string;
}

export default function SearchForm({
  value,
  onChange,
  onSubmit,
  loading = false,
  variant = "compact",
  placeholder = "Enter a GitHub username…",
}: SearchFormProps) {
  const inputId = useId();
  const isHero = variant === "hero";

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  if (isHero) {
    return (
      <form
        role="search"
        onSubmit={handleSubmit}
        className="flex w-full flex-col gap-2.5 rounded-[28px] border border-line bg-surface p-2.5 shadow-[var(--shadow-soft)] transition-[border-color,box-shadow] duration-200 focus-within:border-brand/50 focus-within:shadow-[var(--shadow-lift)] sm:flex-row sm:items-center sm:rounded-full sm:p-2 sm:pl-4"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand sm:flex">
            <Search size={20} aria-hidden="true" />
          </span>
          <label htmlFor={inputId} className="sr-only">
            GitHub username
          </label>
          <input
            id={inputId}
            name="username"
            type="text"
            inputMode="search"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            maxLength={200}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            className="h-12 w-full min-w-0 bg-transparent text-base font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted/70 sm:text-lg"
          />
        </div>
        <button type="submit" disabled={loading} className="btn btn-primary h-12 shrink-0 rounded-2xl px-5 text-[15px] sm:h-14 sm:rounded-full sm:px-7">
          {loading ? (
            <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
          ) : null}
          {loading ? "Building…" : "Build my card"}
          {!loading ? <ArrowRight size={18} aria-hidden="true" /> : null}
        </button>
      </form>
    );
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex h-11 w-full items-center gap-1 rounded-full border border-line bg-surface px-2 shadow-sm transition-[border-color,box-shadow] duration-200 focus-within:border-brand/60 focus-within:shadow-[0_0_0_3px_var(--brand-soft)]"
    >
      <Search size={17} className="ml-1 shrink-0 text-muted" aria-hidden="true" />
      <label htmlFor={inputId} className="sr-only">
        GitHub username
      </label>
      <input
        id={inputId}
        name="username"
        type="text"
        inputMode="search"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        maxLength={200}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-10 w-full min-w-0 bg-transparent px-2 text-sm font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted/75"
      />
      <button
        type="submit"
        disabled={loading}
        aria-label="Build streak card"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--btn-bg)] text-[var(--btn-fg)] transition-transform duration-200 hover:scale-105 active:scale-95 disabled:opacity-60"
      >
        {loading ? (
          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight size={16} aria-hidden="true" />
        )}
      </button>
    </form>
  );
}
