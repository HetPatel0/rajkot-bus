"use client";

import { Moon, Sun } from "lucide-react";

export type Theme = "light" | "dark";

interface ThemeToggleProps {
  theme: Theme;
  onToggle: (next: Theme, origin?: { x: number; y: number }) => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === "dark";

  function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    onToggle(isDark ? "light" : "dark", { x, y });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-md text-muted transition hover:bg-surface-subtle hover:text-ink"
    >
      <Sun
        aria-hidden="true"
        className={`h-[15px] w-[15px] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isDark
            ? "scale-100 rotate-0 opacity-100"
            : "scale-50 -rotate-90 opacity-0"
        }`}
        strokeWidth={1.75}
      />
      <Moon
        aria-hidden="true"
        className={`absolute h-[14px] w-[14px] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isDark
            ? "scale-50 rotate-90 opacity-0"
            : "scale-100 rotate-0 opacity-100"
        }`}
        strokeWidth={1.75}
      />
    </button>
  );
}
