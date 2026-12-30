"use client";

import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const toggleTheme = () => {
    const root = document.documentElement;
    const nextIsDark = !root.classList.contains("dark");
    root.classList.toggle("dark", nextIsDark);

    try {
      window.localStorage.setItem("streak-cards-theme", nextIsDark ? "dark" : "light");
    } catch {
      // The theme still changes for this page view when storage is blocked.
    }
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="icon-btn"
      aria-label="Switch between light and dark mode"
      title="Switch color theme"
    >
      <Moon size={18} className="dark:hidden" aria-hidden="true" />
      <Sun size={18} className="hidden dark:block" aria-hidden="true" />
    </button>
  );
}
