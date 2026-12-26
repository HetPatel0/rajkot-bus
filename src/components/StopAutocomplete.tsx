"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, X } from "lucide-react";
import { searchStops, type Stop, type TransitDataset } from "@/lib/transit";

interface StopAutocompleteProps {
  id: string;
  placeholder: string;
  ariaLabel: string;
  dataset: TransitDataset;
  value: Stop | null;
  onSelect: (stop: Stop | null) => void;
  dotColor?: "teal" | "blue";
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function StopAutocomplete({
  id,
  placeholder,
  ariaLabel,
  dataset,
  value,
  onSelect,
  dotColor = "teal",
  inputRef,
}: StopAutocompleteProps) {
  const [query, setQuery] = useState(value?.name ?? "");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value?.name ?? "");
  }, [value]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        if (value && query !== value.name) {
          setQuery(value.name);
        }
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [value, query]);

  const suggestions = useMemo(
    () => searchStops(dataset, open ? query : "", 10),
    [dataset, query, open]
  );

  function choose(stop: Stop) {
    onSelect(stop);
    setQuery(stop.name);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-3.5 h-2 w-2 rounded-full ${
            dotColor === "teal"
              ? "bg-brts"
              : "ring-2 ring-rmts bg-white"
          }`}
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          aria-label={ariaLabel}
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
            if (!open) return;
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
          className="h-11 w-full rounded-xl border border-line bg-surface-subtle/70 pl-8 pr-9 text-sm font-medium text-ink placeholder:text-faint transition duration-150 focus:border-line-strong focus:bg-white focus:outline-none"
        />

        {(query || value) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              onSelect(null);
              setOpen(true);
            }}
            aria-label={`Clear ${ariaLabel}`}
            className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-lg text-faint transition hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-lg shadow-slate-900/8"
        >
          {suggestions.length === 0 ? (
            <li className="px-3 py-3 text-center text-xs text-muted">
              No matching stop found
            </li>
          ) : (
            suggestions.map((stop, idx) => (
              <li key={stop.idx}>
                <button
                  type="button"
                  role="option"
                  aria-selected={idx === activeIdx}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => choose(stop)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                    idx === activeIdx ? "bg-surface-subtle text-ink" : "text-ink hover:bg-surface-subtle/60"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-faint" />
                    <span className="truncate font-medium">{stop.name}</span>
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-faint">
                    {stop.trips}/day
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
