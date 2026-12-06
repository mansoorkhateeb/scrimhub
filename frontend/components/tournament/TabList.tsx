"use client";

import { useRef } from "react";

export type TabItem = { key: string; label: string; badge?: string | number | null };

/**
 * WAI-ARIA tab list with roving focus: Left/Right (or Up/Down) move between tabs, Home/End jump to the ends.
 * The parent renders each panel with id `${idPrefix}-panel-${key}` and aria-labelledby `${idPrefix}-tab-${key}`.
 */
export function TabList({ items, value, onChange, idPrefix, label, className = "" }: {
  items: TabItem[]; value: string; onChange: (key: string) => void; idPrefix: string; label: string; className?: string;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % items.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next < 0) return;
    event.preventDefault();
    onChange(items[next].key);
    refs.current[items[next].key]?.focus();
  }

  return <div role="tablist" aria-label={label} className={`flex gap-1 overflow-x-auto ${className}`}>
    {items.map((item, index) => {
      const selected = item.key === value;
      return <button key={item.key} ref={(element) => { refs.current[item.key] = element; }} type="button" role="tab"
        id={`${idPrefix}-tab-${item.key}`} aria-controls={`${idPrefix}-panel-${item.key}`} aria-selected={selected} tabIndex={selected ? 0 : -1}
        onClick={() => onChange(item.key)} onKeyDown={(event) => onKeyDown(event, index)}
        className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border px-3 py-2 text-xs font-semibold transition ${selected ? "border-[#ff4655]/40 bg-[#ff4655]/[.12] text-white" : "border-transparent text-zinc-400 hover:bg-white/[.05] hover:text-white"}`}>
        {item.label}
        {item.badge !== undefined && item.badge !== null && item.badge !== "" && <span className={`rounded px-1.5 py-0.5 text-[.6rem] tabular-nums ${selected ? "bg-white/[.12] text-white" : "bg-white/[.06] text-zinc-300"}`}>{item.badge}</span>}
      </button>;
    })}
  </div>;
}
