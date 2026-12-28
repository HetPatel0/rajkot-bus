"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { getMessages, type Lang } from "@/lib/i18n";
import { localizeStopName } from "@/lib/stops-gu";
import { searchStops, type Stop, type TransitDataset } from "@/lib/transit";

interface StopAutocompleteProps {
  id: string;
  placeholder: string;
  ariaLabel: string;
  dataset: TransitDataset;
  value: Stop | null;
  onSelect: (stop: Stop | null) => void;
  lang: Lang;
  dotVariant?: "origin" | "destination";
  inputRef?: React.RefObject<HTMLInputElement | null>;
  showShortcutHint?: boolean;
  /** Render flat without its own outer border (used inside a grouped container). */
  borderless?: boolean;
}

export function StopAutocomplete({
  id,
  placeholder,
  ariaLabel,
  dataset,
  value,
  onSelect,
  lang,
  dotVariant = "origin",
  inputRef,
  showShortcutHint = false,
  borderless = false,
}: StopAutocompleteProps) {
  const t = getMessages(lang).autocomplete;
  const displayName = value ? localizeStopName(value.name, lang) : "";
  const [query, setQuery] = useState(displayName);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();

  useEffect(() => {
    setQuery(value ? localizeStopName(value.name, lang) : "");
  }, [value, lang]);

  useEffect(() => {
    function handleOutside(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        if (value) {
          const expected = localizeStopName(value.name, lang);
          if (query !== expected) {
            setQuery(expected);
          }
        }
      }
    }
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [value, query, lang]);

  const suggestions = useMemo(
    () => searchStops(dataset, open ? query : "", 10),
    [dataset, query, open]
  );

  useEffect(() => {
    if (!open || !listboxRef.current) return;
    const activeEl = listboxRef.current.querySelector<HTMLElement>(
      `[data-option-index="${activeIdx}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  function choose(stop: Stop) {
    onSelect(stop);
    setQuery(localizeStopName(stop.name, lang));
    setOpen(false);
  }

  const activeOptionId =
    open && suggestions[activeIdx] ? `${listboxId}-opt-${activeIdx}` : undefined;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-3.5 h-[7px] w-[7px] rounded-full ${
            dotVariant === "origin"
              ? "border-[1.75px] border-ink bg-surface"
              : "bg-brts"
          }`}
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          onFocus={() => {
            setOpen(true);
            setActiveIdx(0);
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setOpen(true);
            setActiveIdx(0);
            if (!val.trim()) onSelect(null);
          }}
          onKeyDown={(e) => {
            if (!open) {
              if (e.key === "ArrowDown") {
                setOpen(true);
                setActiveIdx(0);
              }
              return;
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIdx((i) => Math.min(suggestions.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIdx((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter" && suggestions[activeIdx]) {
              e.preventDefault();
              choose(suggestions[activeIdx]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className={
            borderless
              ? "h-12 lg:h-11 w-full bg-transparent pl-8 pr-[5.75rem] lg:pr-20 text-[13.5px] font-medium text-ink placeholder:font-normal placeholder:text-faint focus:outline-none"
              : "h-11 lg:h-10 w-full rounded-lg border border-line bg-surface pl-8 pr-11 text-[13.5px] font-medium text-ink placeholder:font-normal placeholder:text-faint transition hover:border-line-strong focus:border-ink focus:outline-none"
          }
        />

        {query || value ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              onSelect(null);
              setOpen(true);
              inputRef?.current?.focus();
            }}
            aria-label={t.clear(ariaLabel)}
            className={`absolute flex h-9 w-9 lg:h-7 lg:w-7 items-center justify-center rounded-md text-faint transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover ${
              borderless ? "right-[3.25rem] lg:right-11" : "right-1"
            }`}
          >
            <X className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
          </button>
        ) : showShortcutHint ? (
          <kbd
            aria-hidden="true"
            className={`pointer-events-none absolute hidden sm:inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] border border-line bg-canvas px-1 font-mono text-[10px] font-medium text-faint ${
              borderless ? "right-[3.25rem] lg:right-11" : "right-2.5"
            }`}
          >
            /
          </kbd>
        ) : null}
      </div>

      {open && (
        <ul
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          data-lenis-prevent
          className="absolute left-0 right-0 z-40 mt-1 max-h-72 sm:max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface py-1 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.22)]"
        >
          {suggestions.length === 0 ? (
            <li className="px-3 py-3 text-center text-xs text-muted">
              {t.empty}
            </li>
          ) : (
            suggestions.map((stop, idx) => (
              <li
                key={stop.idx}
                id={`${listboxId}-opt-${idx}`}
                data-option-index={idx}
                role="option"
                aria-selected={idx === activeIdx}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => choose(stop)}
                  className={`flex min-h-[44px] lg:min-h-0 w-full items-center justify-between gap-3 px-3 py-2.5 lg:py-2 text-left text-[13.5px] lg:text-[13px] transition active:bg-surface-hover ${
                    idx === activeIdx
                      ? "bg-surface-subtle text-ink"
                      : "text-ink-secondary hover:bg-surface-subtle/60"
                  }`}
                >
                  <span className="truncate font-medium">
                    {localizeStopName(stop.name, lang)}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-faint">
                    {stop.trips.toLocaleString()}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
