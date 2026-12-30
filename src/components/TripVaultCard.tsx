"use client";

import { FormEvent, useState } from "react";
import {
  BedDouble,
  Bus,
  CalendarClock,
  Check,
  Lock,
  Plane,
  Plus,
  Square,
  Ticket,
  TrainFront,
  Trash2,
} from "lucide-react";

type BookingKind = "Train / PNR" | "Bus" | "Stay" | "Flight" | "Other";

interface VaultEntry {
  id: string;
  kind: BookingKind;
  title: string;
  refOrTime: string;
  confirmed: boolean;
}

interface StoredVault {
  travelDate: string;
  entries: VaultEntry[];
}

interface TripVaultCardProps {
  vaultId: string;
  label: string;
  userEmail?: string | null;
}

const BOOKING_KINDS: BookingKind[] = [
  "Train / PNR",
  "Bus",
  "Stay",
  "Flight",
  "Other",
];

function getStorageKey(vaultId: string, userEmail?: string | null): string {
  const userScope = (userEmail || "guest").trim().toLowerCase();
  const idScope = vaultId.trim().toLowerCase();
  return `sstm_vault_${userScope}_${idScope}`;
}

function loadVault(vaultId: string, userEmail?: string | null): StoredVault {
  if (typeof window === "undefined") return { travelDate: "", entries: [] };
  try {
    const raw = window.localStorage.getItem(getStorageKey(vaultId, userEmail));
    if (!raw) return { travelDate: "", entries: [] };
    const parsed = JSON.parse(raw) as Partial<StoredVault>;
    return {
      travelDate: typeof parsed.travelDate === "string" ? parsed.travelDate : "",
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    };
  } catch {
    return { travelDate: "", entries: [] };
  }
}

function getCountdownText(dateStr: string): {
  label: string;
  tone: string;
} | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays > 1) {
    return {
      label: `${diffDays} days to go`,
      tone: "border-emerald-300 bg-emerald-100 text-emerald-900",
    };
  }
  if (diffDays === 1) {
    return {
      label: "Tomorrow!",
      tone: "border-[#c85a32] bg-[#fbe8e1] text-[#a6421f]",
    };
  }
  if (diffDays === 0) {
    return {
      label: "Trip day is today!",
      tone: "border-[#c85a32] bg-[#c85a32] text-white",
    };
  }
  return {
    label: `Started ${Math.abs(diffDays)} ${
      Math.abs(diffDays) === 1 ? "day" : "days"
    } ago`,
    tone: "border-[#c7cfc6] bg-[#e3e9e4] text-[#475b56]",
  };
}

function KindIcon({ kind }: { kind: BookingKind }) {
  if (kind === "Train / PNR")
    return <TrainFront className="h-3.5 w-3.5 text-[#1b4d4d]" aria-hidden="true" />;
  if (kind === "Bus")
    return <Bus className="h-3.5 w-3.5 text-[#1b4d4d]" aria-hidden="true" />;
  if (kind === "Stay")
    return <BedDouble className="h-3.5 w-3.5 text-[#c85a32]" aria-hidden="true" />;
  if (kind === "Flight")
    return <Plane className="h-3.5 w-3.5 text-[#1b4d4d]" aria-hidden="true" />;
  return <Ticket className="h-3.5 w-3.5 text-[#576d67]" aria-hidden="true" />;
}

export default function TripVaultCard({
  vaultId,
  label,
  userEmail,
}: TripVaultCardProps) {
  const [vault, setVault] = useState<StoredVault>(() =>
    loadVault(vaultId, userEmail)
  );
  const [kind, setKind] = useState<BookingKind>("Train / PNR");
  const [title, setTitle] = useState("");
  const [refOrTime, setRefOrTime] = useState("");

  function persist(next: StoredVault) {
    setVault(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          getStorageKey(vaultId, userEmail),
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage errors
      }
    }
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const entry: VaultEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      title: cleanTitle,
      refOrTime: refOrTime.trim(),
      confirmed: false,
    };
    persist({ ...vault, entries: [entry, ...vault.entries] });
    setTitle("");
    setRefOrTime("");
  }

  function toggleConfirmed(id: string) {
    persist({
      ...vault,
      entries: vault.entries.map((entry) =>
        entry.id === id ? { ...entry, confirmed: !entry.confirmed } : entry
      ),
    });
  }

  function removeEntry(id: string) {
    persist({
      ...vault,
      entries: vault.entries.filter((entry) => entry.id !== id),
    });
  }

  const countdown = getCountdownText(vault.travelDate);

  return (
    <section className="space-y-3 rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#182825]">
            <CalendarClock
              className="h-4 w-4 text-[#c85a32]"
              aria-hidden="true"
            />
            Countdown &amp; Booking Vault — {label}
          </h3>
          <p className="flex items-center gap-1 text-[10px] text-[#576d67]">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            Stored locally in your browser only — never sent to AI or servers.
          </p>
        </div>
        {countdown && (
          <span
            className={`rounded-full border px-3 py-1 text-[11px] font-bold ${countdown.tone}`}
          >
            {countdown.label}
          </span>
        )}
      </div>

      {/* Departure Date Picker */}
      <label className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-[#d5dbd3] bg-[#e9e4d9]/70 px-3 py-2 text-xs">
        <span className="font-semibold text-[#3a524c]">Departure date:</span>
        <input
          type="date"
          value={vault.travelDate}
          onChange={(e) => persist({ ...vault, travelDate: e.target.value })}
          className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2.5 text-xs text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
        />
        {vault.travelDate && (
          <button
            type="button"
            onClick={() => persist({ ...vault, travelDate: "" })}
            className="text-[11px] font-medium text-[#c85a32] hover:underline"
          >
            Clear
          </button>
        )}
      </label>

      {/* Saved Booking Notes */}
      {vault.entries.length > 0 && (
        <ul className="space-y-1.5">
          {vault.entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-[#d5dbd3] bg-[#e9e4d9]/70 px-3 py-2 text-xs"
            >
              <button
                type="button"
                onClick={() => toggleConfirmed(entry.id)}
                className="flex flex-1 items-start gap-2 text-left"
              >
                {entry.confirmed ? (
                  <Check
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded bg-emerald-700 p-0.5 text-white"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6f827c]"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <KindIcon kind={entry.kind} />
                    <span
                      className={`font-semibold ${
                        entry.confirmed
                          ? "text-[#576d67] line-through"
                          : "text-[#182825]"
                      }`}
                    >
                      {entry.title}
                    </span>
                    <span className="rounded bg-[#e3e9e4] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#475b56]">
                      {entry.kind}
                    </span>
                  </div>
                  {entry.refOrTime && (
                    <p className="mt-0.5 text-[11px] text-[#576d67]">
                      {entry.refOrTime}
                    </p>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => removeEntry(entry.id)}
                aria-label={`Delete ${entry.title}`}
                className="no-print shrink-0 rounded p-1 text-[#6f827c] hover:bg-red-100 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Add Booking Note Form */}
      <form
        onSubmit={handleAdd}
        className="no-print grid gap-2 rounded-xl border border-[#d5dbd3] bg-[#e9e4d9]/60 p-3 sm:grid-cols-12"
      >
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as BookingKind)}
          aria-label="Booking type"
          className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] font-medium text-[#182825] focus:border-[#1b4d4d] focus:outline-none sm:col-span-3"
        >
          {BOOKING_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Jaipur SF Express / Hotel check-in"
          className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2.5 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none sm:col-span-4"
        />
        <input
          type="text"
          value={refOrTime}
          onChange={(e) => setRefOrTime(e.target.value)}
          placeholder="PNR / Ref / Time / Platform"
          className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2.5 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none sm:col-span-3"
        />
        <button
          type="submit"
          className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-[#1b4d4d] px-3 text-[11px] font-semibold text-white hover:bg-[#c85a32] sm:col-span-2"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          Add
        </button>
      </form>
    </section>
  );
}
