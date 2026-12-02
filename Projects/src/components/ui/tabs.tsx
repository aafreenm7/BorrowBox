"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface TabsStripProps<T extends string> {
  tabs: TabOption<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  className?: string;
}

export function TabsStrip<T extends string>({
  tabs,
  activeTab,
  onChange,
  className,
}: TabsStripProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-surface-container-high/80",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "shrink-0 px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
              active
                ? "bg-secondary text-on-secondary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-lowest/60"
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums",
                  active
                    ? "bg-white/20 text-on-secondary"
                    : "bg-surface-container text-on-surface-variant"
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
