"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  Check,
  CheckSquare,
  Lightbulb,
  Plus,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import { buildPackingAndTips } from "@/lib/packing";

interface PackingChecklistCardProps {
  destination: string;
  daysCount?: number;
  userEmail?: string | null;
}

interface StoredPackingData {
  checked: string[];
  custom: string[];
}

function getStorageKey(destination: string, userEmail?: string | null): string {
  const userScope = (userEmail || "guest").trim().toLowerCase();
  const destScope = destination.trim().toLowerCase();
  return `sstm_packing_${userScope}_${destScope}`;
}

function loadPackingData(
  destination: string,
  userEmail?: string | null
): StoredPackingData {
  if (typeof window === "undefined") return { checked: [], custom: [] };
  try {
    const raw = window.localStorage.getItem(
      getStorageKey(destination, userEmail)
    );
    if (!raw) return { checked: [], custom: [] };
    const parsed = JSON.parse(raw) as unknown;
    // Support legacy array-only format gracefully
    if (Array.isArray(parsed)) {
      return {
        checked: parsed.filter((v): v is string => typeof v === "string"),
        custom: [],
      };
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Partial<StoredPackingData>;
      return {
        checked: Array.isArray(obj.checked)
          ? obj.checked.filter((v): v is string => typeof v === "string")
          : [],
        custom: Array.isArray(obj.custom)
          ? obj.custom.filter((v): v is string => typeof v === "string")
          : [],
      };
    }
    return { checked: [], custom: [] };
  } catch {
    return { checked: [], custom: [] };
  }
}

export default function PackingChecklistCard({
  destination,
  daysCount = 3,
  userEmail,
}: PackingChecklistCardProps) {
  const { packing, localTips } = useMemo(
    () => buildPackingAndTips(destination, daysCount),
    [destination, daysCount]
  );

  const [data, setData] = useState<StoredPackingData>(() =>
    loadPackingData(destination, userEmail)
  );
  const [newItem, setNewItem] = useState("");

  const checkedItems = data.checked;
  const customItems = data.custom;

  function persist(next: StoredPackingData) {
    setData(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          getStorageKey(destination, userEmail),
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  function toggleItem(label: string) {
    const nextChecked = checkedItems.includes(label)
      ? checkedItems.filter((i) => i !== label)
      : [...checkedItems, label];
    persist({ checked: nextChecked, custom: customItems });
  }

  function handleAddCustom(e: FormEvent) {
    e.preventDefault();
    const text = newItem.trim();
    if (!text) return;
    if (!customItems.includes(text)) {
      persist({ checked: checkedItems, custom: [...customItems, text] });
    }
    setNewItem("");
  }

  function handleRemoveCustom(label: string) {
    persist({
      checked: checkedItems.filter((i) => i !== label),
      custom: customItems.filter((i) => i !== label),
    });
  }

  const allItems = [...packing.flatMap((c) => c.items), ...customItems];
  const doneCount = allItems.filter((i) => checkedItems.includes(i)).length;
  const pct =
    allItems.length > 0 ? Math.round((doneCount / allItems.length) * 100) : 0;

  return (
    <section className="space-y-4 rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#182825]">
            <CheckSquare
              className="h-4 w-4 text-[#c85a32]"
              aria-hidden="true"
            />
            Smart Packing Checklist — {destination}
          </h3>
          <p className="text-[11px] text-[#576d67]">
            {doneCount} of {allItems.length} packed ({pct}%)
            {userEmail ? " • saved to your account on this device" : ""}
          </p>
        </div>
        {doneCount > 0 && (
          <button
            type="button"
            onClick={() => persist({ checked: [], custom: customItems })}
            className="no-print inline-flex items-center gap-1 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 py-1 text-[10px] font-semibold text-[#3a524c] hover:bg-[#dfe8e3]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset checks
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#d8ddd6]">
        <div
          className="h-full rounded-full bg-[#1b4d4d] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Categories */}
      <div className="grid gap-3 sm:grid-cols-2">
        {packing.map((group) => (
          <div
            key={group.title}
            className="rounded-xl border border-[#d5dbd3] bg-[#e9e4d9]/70 p-3"
          >
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#1b4d4d]">
              {group.title}
            </h4>
            <ul className="space-y-1.5">
              {group.items.map((item) => {
                const checked = checkedItems.includes(item);
                return (
                  <li key={item}>
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      className="flex w-full items-start gap-2 text-left text-xs transition"
                    >
                      {checked ? (
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded bg-[#1b4d4d] p-0.5 text-white"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6f827c]"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          checked
                            ? "text-[#6f827c] line-through"
                            : "text-[#182825]"
                        }
                      >
                        {item}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {/* Custom Items */}
        <div className="rounded-xl border border-[#d5dbd3] bg-[#e9e4d9]/70 p-3">
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#c85a32]">
            My Custom Items
          </h4>
          {customItems.length > 0 && (
            <ul className="mb-2 space-y-1.5">
              {customItems.map((item) => {
                const checked = checkedItems.includes(item);
                return (
                  <li
                    key={item}
                    className="flex items-start justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      className="flex flex-1 items-start gap-2 text-left text-xs"
                    >
                      {checked ? (
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded bg-[#c85a32] p-0.5 text-white"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6f827c]"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          checked
                            ? "text-[#6f827c] line-through"
                            : "text-[#182825]"
                        }
                      >
                        {item}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveCustom(item)}
                      aria-label={`Remove ${item}`}
                      className="no-print shrink-0 rounded p-0.5 text-[#6f827c] hover:bg-red-100 hover:text-red-700"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <form onSubmit={handleAddCustom} className="no-print flex gap-1.5">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="Add item (e.g. Camera)..."
              className="h-8 flex-1 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2.5 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1b4d4d] px-2.5 text-[11px] font-semibold text-white hover:bg-[#c85a32]"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              Add
            </button>
          </form>
        </div>
      </div>

      {/* Temple & Local Tips */}
      <div className="rounded-xl border border-[#a8bfb8] bg-[#d6e6e1] p-3">
        <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#143b3b]">
          <Lightbulb className="h-3.5 w-3.5 text-[#c85a32]" aria-hidden="true" />
          Local &amp; Cultural Tips
        </h4>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#182825]">
          {localTips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
