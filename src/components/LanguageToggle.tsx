"use client";

import { getMessages, type Lang } from "@/lib/i18n";

interface LanguageToggleProps {
  lang: Lang;
  onToggle: (next: Lang) => void;
}

export function LanguageToggle({ lang, onToggle }: LanguageToggleProps) {
  const isGu = lang === "gu";
  const t = getMessages(lang).langToggle;

  return (
    <button
      type="button"
      onClick={() => onToggle(isGu ? "en" : "gu")}
      aria-label={t.ariaLabel}
      title={t.title}
      className="inline-flex h-9 lg:h-7 items-center gap-0.5 whitespace-nowrap rounded-md px-2 lg:px-1.5 text-[12px] lg:text-[11.5px] leading-none text-muted transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
    >
      <span
        lang="en"
        className={isGu ? "font-normal text-faint" : "font-semibold text-ink"}
      >
        EN
      </span>
      <span aria-hidden="true" className="text-line-strong">
        /
      </span>
      <span
        lang="gu"
        className={isGu ? "font-semibold text-ink" : "font-normal text-faint"}
      >
        ગુ
      </span>
    </button>
  );
}
