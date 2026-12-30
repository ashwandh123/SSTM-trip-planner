"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Link2,
  Lock,
  LogIn,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Ticket,
  TrainFront,
  Trash2,
  UserPlus,
  Users,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import type {
  AuthUser,
  GroupExpense,
  GroupSettlement,
  TripGroup,
} from "@/lib/types";
import type { SavedTrip } from "@/lib/storage";
import TripVaultCard from "./TripVaultCard";

interface GroupSplitPanelProps {
  apiBaseUrl: string;
  authUser: AuthUser | null;
  authToken: string | null;
  savedTrips?: SavedTrip[];
  pendingJoinCode?: string | null;
  onJoinCodeConsumed?: () => void;
  onOpenAuth: () => void;
}

const EXPENSE_CATEGORIES = [
  "Stay",
  "Food",
  "Travel",
  "Activities",
  "Shopping",
  "Other",
];

function formatINR(value: number): string {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function getCategoryMeta(category: string) {
  const c = category.toLowerCase();
  if (c === "stay") {
    return {
      icon: BedDouble,
      bg: "bg-teal-100 text-teal-800 border-teal-300",
    };
  }
  if (c === "food") {
    return {
      icon: Utensils,
      bg: "bg-amber-100 text-amber-800 border-amber-300",
    };
  }
  if (c === "travel") {
    return {
      icon: TrainFront,
      bg: "bg-cyan-100 text-cyan-800 border-cyan-300",
    };
  }
  if (c === "activities") {
    return {
      icon: Ticket,
      bg: "bg-emerald-100 text-emerald-600 border-emerald-100",
    };
  }
  if (c === "shopping") {
    return {
      icon: ShoppingBag,
      bg: "bg-rose-100 text-rose-800 border-rose-300",
    };
  }
  return {
    icon: Receipt,
    bg: "bg-[#e3e9e4] text-[#576d67] border-[#c7cfc6]",
  };
}

function computeExpenseSplit(expense: GroupExpense) {
  const participants = expense.splitBetween.filter(Boolean);
  const totalPaise = Math.round((Number(expense.amount) || 0) * 100);
  const mode = expense.splitMode || "equal";
  const sharesObj = expense.splitShares;

  let shares: Array<{
    person: string;
    share: number;
    paid: number;
    net: number;
  }> = [];

  if (mode === "exact" && sharesObj) {
    shares = participants.map((person) => {
      const share = Math.round((Number(sharesObj[person]) || 0) * 100) / 100;
      const paid = person === expense.paidBy ? expense.amount : 0;
      const net = Math.round((paid - share) * 100) / 100;
      return { person, share, paid, net };
    });
  } else if (mode === "shares" && sharesObj) {
    const weights = participants.map((p) =>
      Math.max(0, Number(sharesObj[p]) || 0)
    );
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let allocated = 0;
    shares = participants.map((person, idx) => {
      const isLast = idx === participants.length - 1;
      const partPaise =
        totalWeight > 0
          ? isLast
            ? totalPaise - allocated
            : Math.round((totalPaise * weights[idx]) / totalWeight)
          : 0;
      allocated += partPaise;
      const share = partPaise / 100;
      const paid = person === expense.paidBy ? expense.amount : 0;
      const net = Math.round((paid - share) * 100) / 100;
      return { person, share, paid, net };
    });
  } else {
    const count = participants.length || 1;
    const basePaise = Math.floor(totalPaise / count);
    const remainderPaise = totalPaise - basePaise * count;

    shares = participants.map((person, idx) => {
      const share = (basePaise + (idx < remainderPaise ? 1 : 0)) / 100;
      const paid = person === expense.paidBy ? expense.amount : 0;
      const net = Math.round((paid - share) * 100) / 100;
      return { person, share, paid, net };
    });
  }

  // Also show payer if they paid for others without being included in splitBetween
  if (!participants.includes(expense.paidBy)) {
    shares.unshift({
      person: expense.paidBy,
      share: 0,
      paid: expense.amount,
      net: expense.amount,
    });
  }

  return shares;
}

function formatExpenseDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function buildSettlementShareText(group: TripGroup): string {
  const lines: string[] = [];
  lines.push(`=== ${group.name} — Final Trip Expense Summary ===`);
  lines.push(`Total Spent: ${formatINR(group.summary.totalSpent)}`);
  lines.push(`Total Bills: ${group.expenses.length}`);
  lines.push(`Members: ${group.members.join(", ")}`);
  lines.push("");

  // Category totals
  const catTotals = group.expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});
  if (Object.keys(catTotals).length > 0) {
    lines.push("By Category:");
    Object.entries(catTotals)
      .sort((a, b) => b[1] - a[1])
      .forEach(([cat, total]) => {
        lines.push(`- ${cat}: ${formatINR(total)}`);
      });
    lines.push("");
  }

  lines.push("Member Summary (Paid | Share | Net):");
  group.summary.balances.forEach((b) => {
    const status =
      b.net > 0.01
        ? `Gets back +${formatINR(b.net)}`
        : b.net < -0.01
        ? `Owes ${formatINR(-b.net)}`
        : "Settled";
    lines.push(
      `- ${b.name}: Paid ${formatINR(b.paid)} | Share ${formatINR(
        b.share
      )} | ${status}`
    );
  });
  lines.push("");

  lines.push("Final Transfers (Who Pays Whom):");
  if (group.summary.settlements.length === 0) {
    lines.push("- Everyone is completely settled up!");
  } else {
    group.summary.settlements.forEach((s) => {
      lines.push(`- ${s.from} pays ${s.to}: ${formatINR(s.amount)}`);
    });
  }

  lines.push("");
  lines.push("Generated by SSTM");
  return lines.join("\n");
}

export default function GroupSplitPanel({
  apiBaseUrl,
  authUser,
  authToken,
  savedTrips = [],
  pendingJoinCode,
  onJoinCodeConsumed,
  onOpenAuth,
}: GroupSplitPanelProps) {
  const [myGroups, setMyGroups] = useState<TripGroup[]>([]);
  const [activeGroup, setActiveGroup] = useState<TripGroup | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [copiedType, setCopiedType] = useState<"code" | "link" | "summary" | null>(
    null
  );
  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(
    null
  );
  const [showFinalReport, setShowFinalReport] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const [upiInput, setUpiInput] = useState("");
  const [showSettingsRow, setShowSettingsRow] = useState(false);

  // Create private group state
  const [newGroupName, setNewGroupName] = useState("");
  const [inviteEmailsInput, setInviteEmailsInput] = useState("");

  // Add member by registered email
  const [newMemberEmail, setNewMemberEmail] = useState("");

  // Add / edit expense state
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expCategory, setExpCategory] = useState("Food");
  const [expPaidBy, setExpPaidBy] = useState("");
  const [expSplitBetween, setExpSplitBetween] = useState<string[]>([]);
  const [expSplitMode, setExpSplitMode] = useState<"equal" | "exact" | "shares">(
    "equal"
  );
  const [expSplitValues, setExpSplitValues] = useState<Record<string, string>>(
    {}
  );

  const syncActiveGroup = useCallback((group: TripGroup) => {
    setActiveGroup(group);
    setMyGroups((prev) => {
      const exists = prev.some((g) => g.code === group.code);
      if (exists) {
        return prev.map((g) => (g.code === group.code ? group : g));
      }
      return [group, ...prev];
    });

    if (group.members.length > 0) {
      setExpPaidBy((prev) =>
        prev && group.members.includes(prev) ? prev : group.members[0]
      );
      setExpSplitBetween((prev) => {
        const valid = prev.filter((m) => group.members.includes(m));
        return valid.length > 0 ? valid : [...group.members];
      });
    }
  }, []);

  const fetchMyGroups = useCallback(async () => {
    if (!authToken) {
      setMyGroups([]);
      setActiveGroup(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/groups`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        groups?: TripGroup[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not load your private groups.");
        return;
      }
      const list = Array.isArray(data.groups) ? data.groups : [];
      setMyGroups(list);
      setActiveGroup((current) => {
        if (!current) return null;
        return list.find((g) => g.code === current.code) || null;
      });
    } catch {
      setError(
        `Could not connect to backend at ${apiBaseUrl}. Make sure it is running.`
      );
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, authToken]);

  // Always load ONLY this logged-in user's private groups whenever auth state changes.
  useEffect(() => {
    if (!authToken) return;
    let active = true;
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch(`${apiBaseUrl}/api/groups`, {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: controller.signal,
        });
        const data = (await res.json()) as {
          groups?: TripGroup[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Could not load your private groups.");
          return;
        }
        const list = Array.isArray(data.groups) ? data.groups : [];
        setMyGroups(list);
        setActiveGroup((current) => {
          if (!current) return null;
          return list.find((g) => g.code === current.code) || null;
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (active) {
          setError(
            `Could not connect to backend at ${apiBaseUrl}. Make sure it is running.`
          );
        }
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [apiBaseUrl, authToken]);

  const joinByCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code || !authToken) return;
      setError(null);
      setInfoMsg(null);
      setLoading(true);
      try {
        const res = await fetch(`${apiBaseUrl}/api/groups/join`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ code }),
        });
        const data = (await res.json()) as {
          group?: TripGroup;
          error?: string;
        };
        if (!res.ok || !data.group) {
          setError(data.error || "Could not join group.");
          return;
        }
        setJoinCodeInput("");
        setInfoMsg(
          `Joined "${data.group.name}"! It will now stay visible in your groups every login.`
        );
        syncActiveGroup(data.group);
      } catch {
        setError("Could not connect to backend to join group.");
      } finally {
        setLoading(false);
      }
    },
    [apiBaseUrl, authToken, syncActiveGroup]
  );

  // Auto-join when arriving via a shareable /?join=CODE invite link after signing in.
  useEffect(() => {
    if (!pendingJoinCode || !authToken) return;
    let active = true;
    async function runAutoJoin() {
      await joinByCode(pendingJoinCode || "");
      if (active) onJoinCodeConsumed?.();
    }
    void runAutoJoin();
    return () => {
      active = false;
    };
  }, [pendingJoinCode, authToken, joinByCode, onJoinCodeConsumed]);

  async function handleCopyText(
    text: string,
    type: "code" | "link" | "summary"
  ) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts.
    }
  }

  function findUpiForMemberName(name: string): string | undefined {
    const profile = activeGroup?.memberProfiles?.find(
      (m) => m.name.toLowerCase() === name.toLowerCase()
    );
    return profile?.upiId;
  }

  function buildUpiPayUrl(settlement: GroupSettlement): string | null {
    const upi = findUpiForMemberName(settlement.to);
    if (!upi || !activeGroup) return null;
    const params = new URLSearchParams({
      pa: upi,
      pn: settlement.to,
      am: settlement.amount.toFixed(2),
      cu: "INR",
      tn: `${activeGroup.name} split`,
    });
    return `upi://pay?${params.toString()}`;
  }

  async function handleSaveBudget(e: FormEvent) {
    e.preventDefault();
    if (!activeGroup || !authToken) return;
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/groups/${activeGroup.code}/budget`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            budgetTargetINR: budgetInput.trim() ? Number(budgetInput) : null,
          }),
        }
      );
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not update trip budget.");
        return;
      }
      setInfoMsg("Trip budget target updated!");
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend to save budget.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveUpi(e: FormEvent) {
    e.preventDefault();
    if (!activeGroup || !authToken) return;
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/groups/${activeGroup.code}/upi`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ upiId: upiInput.trim() }),
        }
      );
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not save UPI ID.");
        return;
      }
      setInfoMsg("Your UPI ID is saved — friends now see a Pay via UPI button!");
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend to save UPI ID.");
    } finally {
      setLoading(false);
    }
  }

  async function handleMarkSettled(s: GroupSettlement) {
    if (!activeGroup || !authToken) return;
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/groups/${activeGroup.code}/settlements/mark`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(s),
        }
      );
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not mark payment as settled.");
        return;
      }
      setInfoMsg(`Marked ${s.from} → ${s.to} (${formatINR(s.amount)}) as paid!`);
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend to record payment.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUndoSettled(paymentId: string) {
    if (!activeGroup || !authToken) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/groups/${activeGroup.code}/settlements/${paymentId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not undo payment.");
        return;
      }
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend to undo payment.");
    } finally {
      setLoading(false);
    }
  }

  function extractBudgetFromSavedTrip(trip: SavedTrip) {
    const raw = trip.itinerary.totalApproxINR || "";
    const nums = raw.replace(/,/g, "").match(/\d{3,}/g);
    if (!nums || nums.length === 0) return;
    // Use the upper/midpoint range for a realistic target.
    const val =
      nums.length >= 2
        ? Math.round((Number(nums[0]) + Number(nums[1])) / 2)
        : Number(nums[0]);
    if (Number.isFinite(val) && val > 0) {
      setBudgetInput(String(val));
    }
  }

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setError(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      const inviteEmails = inviteEmailsInput
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean);

      const res = await fetch(`${apiBaseUrl}/api/groups`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: newGroupName.trim(),
          inviteEmails,
        }),
      });
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not create private group.");
        return;
      }
      setNewGroupName("");
      setInviteEmailsInput("");
      syncActiveGroup(data.group);
    } catch {
      setError("Could not connect to backend to create group.");
    } finally {
      setLoading(false);
    }
  }

  async function refreshActiveGroup(code: string) {
    if (!authToken) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/groups/${code}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not refresh group.");
        return;
      }
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!activeGroup || !authToken || !newMemberEmail.trim()) return;
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/groups/${activeGroup.code}/members`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ email: newMemberEmail.trim() }),
        }
      );
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not invite user.");
        return;
      }
      setNewMemberEmail("");
      setInfoMsg("Member added! Only group members can view this trip now.");
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend to invite member.");
    } finally {
      setLoading(false);
    }
  }

  function resetExpenseForm(members: string[]) {
    setEditingExpenseId(null);
    setExpTitle("");
    setExpAmount("");
    setExpCategory("Food");
    setExpSplitMode("equal");
    setExpSplitValues({});
    setExpSplitBetween([...members]);
  }

  function startEditExpense(exp: GroupExpense) {
    setEditingExpenseId(exp.id);
    setExpTitle(exp.title);
    setExpAmount(String(exp.amount));
    setExpCategory(exp.category);
    setExpPaidBy(exp.paidBy);
    setExpSplitBetween([...exp.splitBetween]);
    const mode = exp.splitMode || "equal";
    setExpSplitMode(mode);
    const nextVals: Record<string, string> = {};
    if (exp.splitShares) {
      for (const [k, v] of Object.entries(exp.splitShares)) {
        nextVals[k] = String(v);
      }
    }
    setExpSplitValues(nextVals);
    setError(null);
    setInfoMsg(`Editing "${exp.title}" — save changes below.`);
  }

  async function handleAddExpense(e: FormEvent) {
    e.preventDefault();
    if (!activeGroup || !authToken) return;
    setError(null);
    setInfoMsg(null);

    const numericAmount = Number(expAmount);
    const splitSharesPayload: Record<string, number> = {};
    if (expSplitMode !== "equal") {
      for (const m of expSplitBetween) {
        const val = Number(
          expSplitValues[m] ?? (expSplitMode === "shares" ? "1" : "0")
        );
        if (!Number.isFinite(val) || val < 0) {
          setError(`Enter a valid ${expSplitMode} value for ${m}.`);
          return;
        }
        splitSharesPayload[m] = val;
      }
      if (expSplitMode === "exact") {
        const sum = Object.values(splitSharesPayload).reduce((a, b) => a + b, 0);
        if (Math.abs(sum - numericAmount) > 0.05) {
          setError(
            `Exact amounts (${formatINR(sum)}) must add up to ${formatINR(
              numericAmount
            )}.`
          );
          return;
        }
      }
    }

    setLoading(true);
    try {
      const isEditing = Boolean(editingExpenseId);
      const url = isEditing
        ? `${apiBaseUrl}/api/groups/${activeGroup.code}/expenses/${editingExpenseId}`
        : `${apiBaseUrl}/api/groups/${activeGroup.code}/expenses`;
      const res = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: expTitle.trim(),
          amount: numericAmount,
          paidBy: expPaidBy,
          splitBetween: expSplitBetween,
          splitMode: expSplitMode,
          ...(expSplitMode !== "equal"
            ? { splitShares: splitSharesPayload }
            : {}),
          category: expCategory,
        }),
      });
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(
          data.error ||
            (isEditing ? "Could not update expense." : "Could not add expense.")
        );
        return;
      }
      if (isEditing) setInfoMsg("Expense updated & balances recalculated!");
      resetExpenseForm(data.group.members);
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend to save expense.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteExpense(expenseId: string) {
    if (!activeGroup || !authToken) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/groups/${activeGroup.code}/expenses/${expenseId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = (await res.json()) as { group?: TripGroup; error?: string };
      if (!res.ok || !data.group) {
        setError(data.error || "Could not delete expense.");
        return;
      }
      syncActiveGroup(data.group);
    } catch {
      setError("Could not reach backend to delete expense.");
    } finally {
      setLoading(false);
    }
  }

  function toggleParticipant(member: string) {
    setExpSplitBetween((prev) =>
      prev.includes(member)
        ? prev.filter((m) => m !== member)
        : [...prev, member]
    );
  }

  // Strict privacy gate: only signed-in users can view or create private trip groups.
  if (!authUser || !authToken) {
    return (
      <div className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-6 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1b4d4d] text-white">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[#182825]">
          Private Trip Groups
        </h2>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#576d67]">
          Sign in to create a private trip group with other registered users and
          split expenses. <strong>Only invited group members</strong> can see
          your group and expenses — and your groups stay visible every time you
          log in.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1b4d4d] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1b4d4d]"
        >
          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
          Sign In / Create Account
        </button>
      </div>
    );
  }

  const parsedAmount = Number(expAmount);
  const perPersonPreview =
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    expSplitBetween.length > 0
      ? parsedAmount / expSplitBetween.length
      : 0;

  // Group list & Create Private Group screen
  if (!activeGroup) {
    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#182825]">
              <Users className="h-5 w-5 text-[#c85a32]" aria-hidden="true" />
              My Private Trip Groups
            </h2>
            <p className="mt-0.5 text-xs text-[#576d67]">
              Signed in as{" "}
              <strong className="text-[#3a524c]">{authUser.name}</strong> (
              {authUser.email}). Only you and invited members can see each
              group.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchMyGroups()}
            disabled={loading}
            title="Refresh my groups"
            className="rounded-lg border border-[#c7cfc6] bg-[#f2efe8] p-2 text-[#576d67] hover:bg-[#e3e9e4]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-100 px-3.5 py-2.5 text-xs text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        {/* Always-visible list of user's private groups */}
        <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
              <ShieldCheck
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
              Your Groups ({myGroups.length})
            </h3>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
              Private
            </span>
          </div>

          {myGroups.length === 0 ? (
            <p className="mt-2.5 text-xs text-[#576d67]">
              You aren&apos;t in any private trip groups yet. Create one below
              or ask a friend to invite{" "}
              <strong className="text-[#3a524c]">{authUser.email}</strong>!
            </p>
          ) : (
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {myGroups.map((group) => (
                <button
                  key={group.code}
                  type="button"
                  onClick={() => syncActiveGroup(group)}
                  className="group rounded-xl border border-[#c7cfc6] bg-[#e7e2d7] p-3.5 text-left transition hover:border-[#1b4d4d]/60 hover:bg-[#b54d27]/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-[#182825] group-hover:text-[#1b4d4d]">
                      {group.name}
                    </span>
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 text-[#576d67]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 truncate text-[11px] text-[#576d67]">
                    {group.members.length}{" "}
                    {group.members.length === 1 ? "member" : "members"}:{" "}
                    {group.members.join(", ")}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#182825]">
                      {formatINR(group.summary.totalSpent)} spent
                    </span>
                    <span className="font-semibold text-[#c85a32]">Open →</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Create New Private Group */}
        <form
          onSubmit={handleCreateGroup}
          className="space-y-3 rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs"
        >
          <h3 className="text-sm font-semibold text-[#182825]">
            Create a New Private Group
          </h3>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#576d67]">
              Trip Group Name
            </span>
            <input
              type="text"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="e.g. Pondicherry New Year Trip"
              className="h-9 w-full rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-3 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#576d67]">
              Invite Registered Users by Email (optional, comma-separated)
            </span>
            <input
              type="text"
              value={inviteEmailsInput}
              onChange={(e) => setInviteEmailsInput(e.target.value)}
              placeholder="e.g. bargav@example.com, priya@example.com"
              className="h-9 w-full rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-3 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
            />
            <span className="mt-1 block text-[10px] text-[#576d67]">
              You are added automatically. Friends must create a SSTM
              account first so only verified logged-in members can see this
              group.
            </span>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1b4d4d] py-2.5 text-xs font-semibold text-white transition hover:bg-[#1b4d4d] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? "Creating..." : "Create Private Group"}
          </button>
        </form>

        {/* Join by Invite Code or Link */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void joinByCode(joinCodeInput);
          }}
          className="space-y-2.5 rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
            <Link2 className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
            Join a Group with Invite Code
          </h3>
          <p className="text-[11px] text-[#576d67]">
            Have a 6-character code or link from a friend? Paste the code below
            to join their private split.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. PONDY7"
              maxLength={8}
              className="h-9 flex-1 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-3 font-mono text-xs font-semibold uppercase tracking-wider text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
            />
            <button
              type="submit"
              disabled={loading || !joinCodeInput.trim()}
              className="rounded-lg bg-[#1b4d4d] px-4 text-xs font-semibold text-white transition hover:bg-[#143b3b] disabled:opacity-50"
            >
              Join
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Group Header */}
      <div className="rounded-2xl border border-[#2e6963] bg-gradient-to-br from-[#143737] via-[#1c4b4b] to-[#28635e] p-4 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">{activeGroup.name}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                Private &bull; Members only
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#dcebe6]">
              {activeGroup.memberProfiles &&
              activeGroup.memberProfiles.length > 0
                ? activeGroup.memberProfiles
                    .map((m) => `${m.name} (${m.email})`)
                    .join(" • ")
                : activeGroup.members.join(", ")}
            </p>

            {/* Shareable Invite Code & Link */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText(activeGroup.code, "code")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-white transition hover:bg-white/25"
                title="Copy 6-character invite code"
              >
                Code: {activeGroup.code}
                {copiedType === "code" ? (
                  <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3 text-[#d7e8e3]" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  const link =
                    typeof window !== "undefined"
                      ? `${window.location.origin}/?join=${activeGroup.code}`
                      : `/?join=${activeGroup.code}`;
                  void handleCopyText(link, "link");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#c85a32] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#b54d27]"
                title="Copy shareable invite link"
              >
                {copiedType === "link" ? (
                  <>
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Link Copied!
                  </>
                ) : (
                  <>
                    <Link2 className="h-3 w-3" aria-hidden="true" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void refreshActiveGroup(activeGroup.code)}
              disabled={loading}
              aria-label="Refresh group expenses"
              title="Refresh expenses"
              className="rounded-lg bg-white/10 p-1.5 text-[#e6f1ee] hover:bg-white/20"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveGroup(null);
                setError(null);
                setInfoMsg(null);
              }}
              className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/20"
            >
              All Groups
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-white/10 p-2.5">
            <div className="text-[10px] text-[#cfe3dd]">Total Spent</div>
            <div className="mt-0.5 text-sm font-bold">
              {formatINR(activeGroup.summary.totalSpent)}
            </div>
          </div>
          <div className="rounded-xl bg-white/10 p-2.5">
            <div className="text-[10px] text-[#cfe3dd]">Avg / Person</div>
            <div className="mt-0.5 text-sm font-bold">
              {formatINR(activeGroup.summary.perPersonAverage)}
            </div>
          </div>
          <div className="rounded-xl bg-white/10 p-2.5">
            <div className="text-[10px] text-[#cfe3dd]">Expenses</div>
            <div className="mt-0.5 text-sm font-bold">
              {activeGroup.expenses.length}
            </div>
          </div>
        </div>

        {/* Budget vs. Actual Tracker */}
        {activeGroup.budgetTargetINR ? (
          (() => {
            const target = activeGroup.budgetTargetINR;
            const spent = activeGroup.summary.totalSpent;
            const pct = Math.min(100, Math.round((spent / target) * 100));
            const diff = target - spent;
            const over = diff < 0;
            return (
              <div className="mt-3 rounded-xl border border-white/15 bg-white/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#f4f1ea]">
                    Budget vs. Actual ({pct}%)
                  </span>
                  <span
                    className={`font-bold ${
                      over ? "text-[#ffd2be]" : "text-emerald-200"
                    }`}
                  >
                    {over
                      ? `${formatINR(-diff)} over budget`
                      : `${formatINR(diff)} remaining`}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full transition-all ${
                      over ? "bg-[#c85a32]" : "bg-emerald-300"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-[#cfe3dd]">
                  <span>Spent: {formatINR(spent)}</span>
                  <span>Target: {formatINR(target)}</span>
                </div>
              </div>
            );
          })()
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowFinalReport(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#c85a32] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#b54d27] active:scale-[0.99]"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            Final Settlement
          </button>
          <button
            type="button"
            onClick={() => {
              setBudgetInput(
                activeGroup.budgetTargetINR
                  ? String(activeGroup.budgetTargetINR)
                  : ""
              );
              setUpiInput(
                activeGroup.memberProfiles?.find(
                  (m) => m.userId === authUser.id
                )?.upiId || ""
              );
              setShowSettingsRow((p) => !p);
            }}
            className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            {showSettingsRow ? "Hide Budget & UPI" : "Budget & UPI"}
          </button>
        </div>

        {showSettingsRow && (
          <div className="mt-3 grid gap-3 rounded-xl border border-white/15 bg-white/10 p-3 sm:grid-cols-2">
            {/* Budget target setter */}
            <form onSubmit={handleSaveBudget} className="space-y-2">
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#cfe3dd]">
                Planned Trip Budget (₹)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="1"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="e.g. 15000"
                  className="h-8 flex-1 rounded-lg bg-[#f4f1ea] px-2.5 text-xs text-[#182825] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-[#c85a32] px-3 text-[11px] font-semibold text-white hover:bg-[#b54d27]"
                >
                  Save
                </button>
              </div>
              {savedTrips.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const trip = savedTrips.find((t) => t.id === e.target.value);
                    if (trip) extractBudgetFromSavedTrip(trip);
                  }}
                  className="h-7 w-full rounded-lg bg-white/15 px-2 text-[10px] text-white focus:outline-none"
                >
                  <option value="" className="text-[#182825]">
                    Copy budget from a Saved Trip…
                  </option>
                  {savedTrips.map((t) => (
                    <option
                      key={t.id}
                      value={t.id}
                      className="text-[#182825]"
                    >
                      {t.itinerary.title} ({t.itinerary.totalApproxINR || "est."})
                    </option>
                  ))}
                </select>
              )}
            </form>

            {/* User UPI ID setter */}
            <form onSubmit={handleSaveUpi} className="space-y-2">
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#cfe3dd]">
                My UPI ID (for One-Tap Pay)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={upiInput}
                  onChange={(e) => setUpiInput(e.target.value)}
                  placeholder="e.g. name@okicici"
                  className="h-8 flex-1 rounded-lg bg-[#f4f1ea] px-2.5 text-xs text-[#182825] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-[#c85a32] px-3 text-[11px] font-semibold text-white hover:bg-[#b54d27]"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-100 px-3.5 py-2.5 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {infoMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-100 px-3.5 py-2 text-xs text-emerald-800">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Who Pays Whom */}
      <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
          <Wallet className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
          Who Pays Whom (Simplified Split)
        </h3>

        {activeGroup.summary.settlements.length === 0 ? (
          <p className="mt-2 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-medium text-emerald-800">
            Everyone is all settled up!
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2">
            {activeGroup.summary.settlements.map((s, idx) => {
              const upiUrl = buildUpiPayUrl(s);
              return (
                <li
                  key={`${s.from}-${s.to}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cfd6ce] bg-[#e7e2d7] px-3 py-2.5 text-xs"
                >
                  <span className="flex items-center gap-1.5 font-semibold text-[#263c37]">
                    <span className="text-[#b54d27]">{s.from}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 text-[#576d67]"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-800">{s.to}</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-[#1b4d4d] px-2.5 py-1 font-bold text-white">
                      {formatINR(s.amount)}
                    </span>
                    {upiUrl && (
                      <a
                        href={upiUrl}
                        className="rounded-lg bg-[#c85a32] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#b54d27]"
                      >
                        Pay UPI
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleMarkSettled(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-200 disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Mark Paid
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Recorded Settlement Payments */}
        {activeGroup.settledPayments &&
          activeGroup.settledPayments.length > 0 && (
            <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50/70 p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                Recorded Payments ({activeGroup.settledPayments.length})
              </div>
              <ul className="space-y-1">
                {activeGroup.settledPayments.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 text-[11px] text-emerald-900"
                  >
                    <span>
                      <strong>{p.from}</strong> paid <strong>{p.to}</strong>{" "}
                      <strong>{formatINR(p.amount)}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleUndoSettled(p.id)}
                      className="text-[10px] font-semibold text-red-700 hover:underline"
                    >
                      Undo
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {activeGroup.summary.balances.map((b) => {
            const isCreditor = b.net > 0.01;
            const isDebtor = b.net < -0.01;
            return (
              <div
                key={b.name}
                title={`Paid ${formatINR(b.paid)} • Share ${formatINR(b.share)}`}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  isCreditor
                    ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                    : isDebtor
                    ? "border-orange-300 bg-orange-100 text-rose-800"
                    : "border-[#c7cfc6] bg-[#e7e2d7] text-[#576d67]"
                }`}
              >
                {b.name}:{" "}
                <strong>
                  {isCreditor
                    ? `+${formatINR(b.net)}`
                    : isDebtor
                    ? `-${formatINR(-b.net)}`
                    : "₹0"}
                </strong>
              </div>
            );
          })}
        </div>

        {/* Invite registered user by email */}
        <form
          onSubmit={handleAddMember}
          className="mt-3 flex gap-2 border-t border-[#cfd6ce] pt-3"
        >
          <input
            type="email"
            required
            value={newMemberEmail}
            onChange={(e) => setNewMemberEmail(e.target.value)}
            placeholder="Invite registered user by email..."
            className="h-8 flex-1 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !newMemberEmail.trim()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-2.5 text-[11px] font-semibold text-[#3a524c] hover:border-[#1b4d4d]/60 hover:text-[#1b4d4d] disabled:opacity-40"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Invite
          </button>
        </form>
      </section>

      {/* Pre-Trip Countdown & Local Booking Vault for this group */}
      <TripVaultCard
        key={`vault-${authUser.email}-${activeGroup.code}`}
        vaultId={`group_${activeGroup.code}`}
        label={activeGroup.name}
        userEmail={authUser.email}
      />

      {/* Add / Edit Expense Form */}
      <form
        onSubmit={handleAddExpense}
        className={`space-y-3 rounded-2xl border bg-[#f2efe8] p-4 shadow-xs ${
          editingExpenseId
            ? "border-[#c85a32] ring-2 ring-[#c85a32]/20"
            : "border-[#c7cfc6]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
            {editingExpenseId ? (
              <Pencil className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
            )}
            {editingExpenseId ? "Edit Expense" : "Log a Trip Expense"}
          </h3>
          {editingExpenseId && (
            <button
              type="button"
              onClick={() => resetExpenseForm(activeGroup.members)}
              className="text-[11px] font-semibold text-[#c85a32] hover:underline"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[11px] font-medium text-[#576d67]">
              What was it for?
            </span>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="e.g. Auto to Auroville, Dinner at Surguru"
              className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-3 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#576d67]">
              Amount (₹)
            </span>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="e.g. 1250"
              className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-3 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#576d67]">
              Category
            </span>
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[11px] font-medium text-[#576d67]">
              Paid by
            </span>
            <select
              value={expPaidBy}
              onChange={(e) => setExpPaidBy(e.target.value)}
              className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none"
            >
              {activeGroup.members.map((member) => (
                <option key={member} value={member}>
                  {member}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#576d67]">
              Split between ({expSplitBetween.length} selected)
            </span>
            <button
              type="button"
              onClick={() => setExpSplitBetween([...activeGroup.members])}
              className="text-[11px] font-semibold text-[#c85a32] hover:underline"
            >
              Select all
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeGroup.members.map((member) => {
              const checked = expSplitBetween.includes(member);
              return (
                <button
                  key={member}
                  type="button"
                  onClick={() => toggleParticipant(member)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    checked
                      ? "border-[#1b4d4d] bg-[#1b4d4d] text-white"
                      : "border-[#c7cfc6] bg-[#f2efe8] text-[#576d67] hover:bg-[#e3e9e4]"
                  }`}
                >
                  {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                  {member}
                </button>
              );
            })}
          </div>
          {expSplitBetween.length > 0 && (
            <div className="mt-3 space-y-2 rounded-xl border border-[#d5dbd3] bg-[#e9e4d9]/70 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#576d67]">
                  Split Mode
                </span>
                <div className="inline-flex rounded-lg border border-[#c7cfc6] bg-[#f2efe8] p-0.5 text-[10px] font-semibold">
                  {(
                    [
                      { id: "equal", label: "Equal" },
                      { id: "exact", label: "Exact ₹" },
                      { id: "shares", label: "Shares" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setExpSplitMode(m.id)}
                      className={`rounded-md px-2.5 py-1 transition ${
                        expSplitMode === m.id
                          ? "bg-[#1b4d4d] text-white"
                          : "text-[#475b56] hover:bg-[#e3e9e4]"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {expSplitMode === "equal" && perPersonPreview > 0 && (
                <p className="text-[11px] font-medium text-[#1b4d4d]">
                  ≈ {formatINR(perPersonPreview)} each (split{" "}
                  {expSplitBetween.length}{" "}
                  {expSplitBetween.length === 1 ? "way" : "ways"})
                </p>
              )}

              {expSplitMode !== "equal" && (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {expSplitBetween.map((member) => (
                    <label
                      key={member}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate font-medium text-[#182825]">
                        {member}
                      </span>
                      <div className="flex items-center gap-1">
                        {expSplitMode === "exact" && (
                          <span className="text-[#576d67]">₹</span>
                        )}
                        <input
                          type="number"
                          min="0"
                          step={expSplitMode === "exact" ? "0.01" : "0.5"}
                          value={
                            expSplitValues[member] ??
                            (expSplitMode === "shares" ? "1" : "")
                          }
                          onChange={(e) =>
                            setExpSplitValues((prev) => ({
                              ...prev,
                              [member]: e.target.value,
                            }))
                          }
                          placeholder={expSplitMode === "exact" ? "0" : "1"}
                          className="h-7 w-20 rounded border border-[#c7cfc6] bg-white px-2 text-right text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                        />
                        {expSplitMode === "shares" && (
                          <span className="text-[10px] text-[#576d67]">x</span>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {expSplitMode === "exact" && Number(expAmount) > 0 && (() => {
                const entered = expSplitBetween.reduce(
                  (acc, m) => acc + (Number(expSplitValues[m]) || 0),
                  0
                );
                const diff =
                  Math.round((Number(expAmount) - entered) * 100) / 100;
                return (
                  <p
                    className={`text-[10px] font-semibold ${
                      Math.abs(diff) <= 0.05
                        ? "text-emerald-800"
                        : "text-[#b54d27]"
                    }`}
                  >
                    Assigned {formatINR(entered)} / {formatINR(Number(expAmount))}
                    {Math.abs(diff) > 0.05
                      ? ` (${diff > 0 ? `${formatINR(diff)} left` : `${formatINR(-diff)} over`})`
                      : " — matches perfectly!"}
                  </p>
                );
              })()}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || expSplitBetween.length === 0}
          className="w-full rounded-xl bg-[#1b4d4d] py-2.5 text-xs font-semibold text-white transition hover:bg-[#143b3b] disabled:opacity-50"
        >
          {loading
            ? "Saving..."
            : editingExpenseId
            ? "Save Changes to Expense"
            : "Add Expense to Private Group"}
        </button>
      </form>

      {/* Expenses Feed */}
      <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
            <Receipt className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
            Expense Log ({activeGroup.expenses.length})
          </h3>
          {activeGroup.expenses.length > 0 && (
            <span className="text-[11px] text-[#576d67]">
              Tap any expense to see split breakdown
            </span>
          )}
        </div>

        {/* Category totals summary pills */}
        {activeGroup.expenses.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {Object.entries(
              activeGroup.expenses.reduce<Record<string, number>>((acc, e) => {
                acc[e.category] = (acc[e.category] || 0) + e.amount;
                return acc;
              }, {})
            ).map(([cat, total]) => (
              <span
                key={cat}
                className="rounded-full border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 py-0.5 text-[10px] font-semibold text-[#3a524c]"
              >
                {cat}: {formatINR(total)}
              </span>
            ))}
          </div>
        )}

        {activeGroup.expenses.length === 0 ? (
          <p className="mt-2.5 text-xs text-[#576d67]">
            No expenses logged yet. Add your first bill above!
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {activeGroup.expenses.map((exp) => {
              const isExpanded = expandedExpenseId === exp.id;
              const { icon: CatIcon, bg } = getCategoryMeta(exp.category);
              const splitRows = computeExpenseSplit(exp);
              const perPerson =
                exp.splitBetween.length > 0
                  ? exp.amount / exp.splitBetween.length
                  : exp.amount;
              const dateLabel = formatExpenseDate(exp.createdAt);

              return (
                <div
                  key={exp.id}
                  className={`overflow-hidden rounded-xl border transition ${
                    isExpanded
                      ? "border-[#1b4d4d] bg-[#e3e9e4]/60 shadow-xs"
                      : "border-[#c7cfc6] bg-[#f2efe8] hover:border-[#aeb9ae]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedExpenseId((prev) =>
                        prev === exp.id ? null : exp.id
                      )
                    }
                    className="flex w-full items-center gap-3 p-3 text-left"
                    aria-expanded={isExpanded}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${bg}`}
                    >
                      <CatIcon className="h-4 w-4" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-[#182825]">
                          {exp.title}
                        </span>
                        <span className="rounded-full bg-[#e3e9e4] px-2 py-0.5 text-[10px] font-medium text-[#576d67]">
                          {exp.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#576d67]">
                        Paid by{" "}
                        <strong className="text-[#3a524c]">{exp.paidBy}</strong>{" "}
                        &bull;{" "}
                        {exp.splitMode === "exact" ? (
                          <span className="font-semibold text-[#1b4d4d]">
                            Exact split
                          </span>
                        ) : exp.splitMode === "shares" ? (
                          <span className="font-semibold text-[#1b4d4d]">
                            Shares split
                          </span>
                        ) : (
                          <span className="font-semibold text-[#1b4d4d]">
                            {formatINR(perPerson)} each
                          </span>
                        )}{" "}
                        ({exp.splitBetween.length}{" "}
                        {exp.splitBetween.length === 1 ? "person" : "people"})
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <div className="text-sm font-bold text-[#182825]">
                          {formatINR(exp.amount)}
                        </div>
                        {dateLabel && (
                          <div className="text-[10px] text-[#576d67]">
                            {dateLabel}
                          </div>
                        )}
                      </div>
                      {isExpanded ? (
                        <ChevronUp
                          className="h-4 w-4 text-[#c85a32]"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronDown
                          className="h-4 w-4 text-[#576d67]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="space-y-3 border-t border-[#cdd4cb] bg-[#dfe8e3] px-3.5 py-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#576d67]">
                        Split Breakdown ({formatINR(exp.amount)} total)
                      </div>

                      <div className="space-y-1.5">
                        {splitRows.map((row) => {
                          const getsBack = row.net > 0.01;
                          const owes = row.net < -0.01;
                          return (
                            <div
                              key={row.person}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#cdd4cb] bg-[#f2efe8] px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1b4d4d] text-[10px] font-bold text-white">
                                  {row.person.charAt(0).toUpperCase()}
                                </span>
                                <div>
                                  <div className="font-semibold text-[#182825]">
                                    {row.person}
                                    {row.person === exp.paidBy && (
                                      <span className="ml-1.5 rounded bg-[#d6e6e1] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#1b4d4d]">
                                        Paid
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-[#576d67]">
                                    Paid {formatINR(row.paid)} &bull; Share{" "}
                                    {formatINR(row.share)}
                                  </div>
                                </div>
                              </div>

                              <div className="text-right">
                                <div className="text-xs font-bold text-[#182825]">
                                  {formatINR(row.share)} share
                                </div>
                                <div
                                  className={`text-[10px] font-semibold ${
                                    getsBack
                                      ? "text-emerald-800"
                                      : owes
                                      ? "text-[#b54d27]"
                                      : "text-[#576d67]"
                                  }`}
                                >
                                  {getsBack
                                    ? `Gets back +${formatINR(row.net)}`
                                    : owes
                                    ? `Owes ${exp.paidBy} ${formatINR(-row.net)}`
                                    : "Settled"}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#cbd2c9] pt-2 text-[11px] text-[#576d67]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {dateLabel || "Just logged"}
                          {exp.addedBy ? ` • Added by ${exp.addedBy}` : ""}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditExpense(exp)}
                            disabled={loading}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#a8bfb8] bg-[#f2efe8] px-2.5 py-1 text-[11px] font-semibold text-[#1b4d4d] transition hover:bg-[#d6e6e1] disabled:opacity-50"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteExpense(exp.id)}
                            disabled={loading}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-[#f2efe8] px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* End-of-Trip Final Settlement Report Modal */}
      {showFinalReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#122b29]/55 p-3 backdrop-blur-xs sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="final-report-title"
        >
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#143737] to-[#245c58] px-5 py-4 text-white border-b border-[#2e6963]">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#f4f1ea]">
                  <Calculator className="h-3 w-3" aria-hidden="true" />
                  End-of-Trip Final Settlement
                </div>
                <h3
                  id="final-report-title"
                  className="mt-1.5 text-lg font-bold"
                >
                  {activeGroup.name}
                </h3>
                <p className="text-[11px] text-[#d7e8e3]">
                  Combined total across all {activeGroup.expenses.length}{" "}
                  {activeGroup.expenses.length === 1 ? "expense" : "expenses"}{" "}
                  &bull; {activeGroup.members.length} members
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFinalReport(false)}
                aria-label="Close final settlement report"
                className="rounded-lg bg-white/10 p-1.5 text-[#f4f1ea] hover:bg-white/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Grand Totals */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#c7cfc6] bg-[#e7e2d7] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#576d67]">
                    Total Trip Spent
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-[#182825]">
                    {formatINR(activeGroup.summary.totalSpent)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#c7cfc6] bg-[#e7e2d7] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#576d67]">
                    Avg Per Person
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-[#1b4d4d]">
                    {formatINR(activeGroup.summary.perPersonAverage)}
                  </div>
                </div>
              </div>

              {/* Final Who Pays Whom */}
              <section className="rounded-xl border border-[#9ab5ad] bg-[#d6e6e1]/50 p-3.5">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#263c37]">
                  <Wallet className="h-3.5 w-3.5 text-[#c85a32]" aria-hidden="true" />
                  Final Payments Needed (Whole Trip)
                </h4>

                {activeGroup.summary.settlements.length === 0 ? (
                  <p className="mt-2 rounded-lg bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-800">
                    Everyone is settled up — zero pending payments!
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {activeGroup.summary.settlements.map((s, idx) => {
                      const upiUrl = buildUpiPayUrl(s);
                      return (
                        <li
                          key={`${s.from}-${s.to}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c7cfc6] bg-[#f2efe8] px-3.5 py-2.5 text-xs shadow-xs"
                        >
                          <span className="flex items-center gap-1.5 font-semibold text-[#182825]">
                            <span className="text-[#b54d27]">{s.from}</span>
                            <span className="font-normal text-[#576d67]">
                              pays
                            </span>
                            <ArrowRight
                              className="h-3.5 w-3.5 text-[#576d67]"
                              aria-hidden="true"
                            />
                            <span className="text-emerald-800">{s.to}</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg bg-[#1b4d4d] px-3 py-1 text-sm font-extrabold text-white">
                              {formatINR(s.amount)}
                            </span>
                            {upiUrl && (
                              <a
                                href={upiUrl}
                                className="rounded-lg bg-[#c85a32] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#b54d27]"
                              >
                                Pay UPI
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => void handleMarkSettled(s)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-200 disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Paid
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="mt-2 text-[10px] text-[#576d67]">
                  Simplified to the minimum number of transfers across all bills.
                </p>
              </section>

              {/* Full Member Ledger Table */}
              <section>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#576d67]">
                  Each Person&apos;s Total
                </h4>
                <div className="overflow-hidden rounded-xl border border-[#c7cfc6]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#e7e2d7] text-[10px] font-semibold uppercase text-[#576d67]">
                      <tr>
                        <th className="px-3 py-2">Person</th>
                        <th className="px-3 py-2 text-right">Paid</th>
                        <th className="px-3 py-2 text-right">Share</th>
                        <th className="px-3 py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d8ddd6] bg-[#f2efe8]">
                      {activeGroup.summary.balances.map((b) => {
                        const getsBack = b.net > 0.01;
                        const owes = b.net < -0.01;
                        return (
                          <tr key={b.name}>
                            <td className="px-3 py-2 font-semibold text-[#182825]">
                              {b.name}
                            </td>
                            <td className="px-3 py-2 text-right text-[#3a524c]">
                              {formatINR(b.paid)}
                            </td>
                            <td className="px-3 py-2 text-right text-[#3a524c]">
                              {formatINR(b.share)}
                            </td>
                            <td
                              className={`px-3 py-2 text-right font-bold ${
                                getsBack
                                  ? "text-emerald-800"
                                  : owes
                                  ? "text-[#b54d27]"
                                  : "text-[#576d67]"
                              }`}
                            >
                              {getsBack
                                ? `+${formatINR(b.net)}`
                                : owes
                                ? `-${formatINR(-b.net)}`
                                : "₹0"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Spend by Category */}
              {activeGroup.expenses.length > 0 && (
                <section>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#576d67]">
                    Spend by Category
                  </h4>
                  <div className="space-y-2">
                    {Object.entries(
                      activeGroup.expenses.reduce<Record<string, number>>(
                        (acc, e) => {
                          acc[e.category] = (acc[e.category] || 0) + e.amount;
                          return acc;
                        },
                        {}
                      )
                    )
                      .sort((a, b) => b[1] - a[1])
                      .map(([cat, total]) => {
                        const pct =
                          activeGroup.summary.totalSpent > 0
                            ? Math.round(
                                (total / activeGroup.summary.totalSpent) * 100
                              )
                            : 0;
                        return (
                          <div key={cat} className="text-xs">
                            <div className="mb-1 flex justify-between font-medium text-[#3a524c]">
                              <span>{cat}</span>
                              <span>
                                <strong>{formatINR(total)}</strong> ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#e3e9e4]">
                              <div
                                className="h-full rounded-full bg-[#1b4d4d]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="flex flex-wrap items-center gap-2 border-t border-[#c7cfc6] bg-[#e7e2d7] px-5 py-3">
              <button
                type="button"
                onClick={() =>
                  void handleCopyText(
                    buildSettlementShareText(activeGroup),
                    "summary"
                  )
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1b4d4d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1b4d4d]"
              >
                {copiedType === "summary" ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Summary Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy for WhatsApp
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#c7cfc6] bg-[#f2efe8] px-4 py-2 text-xs font-semibold text-[#3a524c] transition hover:bg-[#1b4d4d]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print / PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
