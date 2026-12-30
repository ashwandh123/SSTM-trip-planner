import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findUserByEmail } from "./auth.js";
import { getDb } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "data");
const GROUPS_FILE = path.join(DATA_DIR, "groups.json");

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(GROUPS_FILE)) {
    fs.writeFileSync(
      GROUPS_FILE,
      JSON.stringify({ groups: [] }, null, 2),
      "utf8"
    );
  }
}

function readLocalGroups() {
  ensureStore();
  try {
    const parsed = JSON.parse(fs.readFileSync(GROUPS_FILE, "utf8"));
    return Array.isArray(parsed.groups) ? parsed.groups : [];
  } catch {
    return [];
  }
}

function writeLocalGroups(groups) {
  ensureStore();
  fs.writeFileSync(GROUPS_FILE, JSON.stringify({ groups }, null, 2), "utf8");
}

// Storage adapters (automatically use MongoDB Atlas when connected, local JSON otherwise)
async function getAllCodes() {
  const db = getDb();
  if (db) {
    const docs = await db
      .collection("groups")
      .find({}, { projection: { _id: 0, code: 1 } })
      .toArray();
    return new Set(docs.map((d) => d.code));
  }
  return new Set(readLocalGroups().map((g) => g.code));
}

async function fetchGroupByCode(code) {
  const db = getDb();
  if (db) {
    return await db
      .collection("groups")
      .findOne({ code }, { projection: { _id: 0 } });
  }
  return readLocalGroups().find((g) => g.code === code) || null;
}

async function fetchGroupsForUser(userId) {
  const db = getDb();
  if (db) {
    return await db
      .collection("groups")
      .find({ memberUserIds: userId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
  }
  return readLocalGroups()
    .filter((g) => isMemberOfGroup(g, userId))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

async function insertGroup(newGroup) {
  const db = getDb();
  if (db) {
    await db.collection("groups").insertOne({ ...newGroup });
    return;
  }
  const groups = readLocalGroups();
  groups.push(newGroup);
  writeLocalGroups(groups);
}

async function saveGroup(group) {
  const db = getDb();
  if (db) {
    const clean = { ...group };
    delete clean._id;
    await db.collection("groups").replaceOne({ code: group.code }, clean);
    return;
  }
  const groups = readLocalGroups();
  const idx = groups.findIndex((g) => g.code === group.code);
  if (idx >= 0) {
    groups[idx] = group;
  } else {
    groups.push(group);
  }
  writeLocalGroups(groups);
}

async function generateUniqueCode() {
  const existing = await getAllCodes();
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = "";
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isMemberOfGroup(group, userId) {
  return (
    Array.isArray(group.memberUserIds) && group.memberUserIds.includes(userId)
  );
}

/**
 * Calculates each member's total paid, fair share, net balance (factoring in
 * equal, exact ₹, or shares split modes + recorded "Mark as Paid" transfers),
 * and minimum remaining settlement transfers.
 */
export function computeBalances(group) {
  const paidMap = new Map();
  const shareMap = new Map();

  const memberDisplayNames = Array.isArray(group.memberProfiles)
    ? group.memberProfiles.map((m) => m.name)
    : Array.isArray(group.members)
    ? group.members
    : [];

  for (const name of memberDisplayNames) {
    paidMap.set(name, 0);
    shareMap.set(name, 0);
  }

  let totalSpent = 0;

  for (const exp of group.expenses || []) {
    const amount = Number(exp.amount) || 0;
    if (amount <= 0) continue;
    totalSpent += amount;

    if (!paidMap.has(exp.paidBy)) {
      paidMap.set(exp.paidBy, 0);
      shareMap.set(exp.paidBy, 0);
    }
    paidMap.set(exp.paidBy, paidMap.get(exp.paidBy) + amount);

    const participants = Array.isArray(exp.splitBetween)
      ? exp.splitBetween.filter(Boolean)
      : [];
    if (participants.length === 0) continue;

    // Split in paise so rounding never loses a paisa.
    const totalPaise = Math.round(amount * 100);
    const mode = exp.splitMode || "equal";
    const sharesObj =
      exp.splitShares && typeof exp.splitShares === "object"
        ? exp.splitShares
        : null;

    if (mode === "exact" && sharesObj) {
      for (const person of participants) {
        if (!shareMap.has(person)) {
          paidMap.set(person, 0);
          shareMap.set(person, 0);
        }
        const customAmt = Math.max(0, Number(sharesObj[person]) || 0);
        shareMap.set(person, shareMap.get(person) + customAmt);
      }
    } else if (mode === "shares" && sharesObj) {
      const weights = participants.map((p) =>
        Math.max(0, Number(sharesObj[p]) || 0)
      );
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      if (totalWeight > 0) {
        let allocated = 0;
        participants.forEach((person, idx) => {
          if (!shareMap.has(person)) {
            paidMap.set(person, 0);
            shareMap.set(person, 0);
          }
          const isLast = idx === participants.length - 1;
          const partPaise = isLast
            ? totalPaise - allocated
            : Math.round((totalPaise * weights[idx]) / totalWeight);
          allocated += partPaise;
          shareMap.set(person, shareMap.get(person) + partPaise / 100);
        });
      }
    } else {
      const basePaise = Math.floor(totalPaise / participants.length);
      const remainderPaise = totalPaise - basePaise * participants.length;

      participants.forEach((person, idx) => {
        if (!shareMap.has(person)) {
          paidMap.set(person, 0);
          shareMap.set(person, 0);
        }
        const extra = idx < remainderPaise ? 1 : 0;
        shareMap.set(person, shareMap.get(person) + (basePaise + extra) / 100);
      });
    }
  }

  // Subtract recorded settlement payments so settled balances drop to ₹0.
  for (const payment of group.settledPayments || []) {
    const amount = Number(payment.amount) || 0;
    if (amount <= 0) continue;
    if (!paidMap.has(payment.from)) {
      paidMap.set(payment.from, 0);
      shareMap.set(payment.from, 0);
    }
    if (!paidMap.has(payment.to)) {
      paidMap.set(payment.to, 0);
      shareMap.set(payment.to, 0);
    }
    paidMap.set(payment.from, paidMap.get(payment.from) + amount);
    paidMap.set(payment.to, paidMap.get(payment.to) - amount);
  }

  const names = Array.from(paidMap.keys());
  const balances = names.map((name) => {
    const paid = roundMoney(paidMap.get(name) || 0);
    const share = roundMoney(shareMap.get(name) || 0);
    const net = roundMoney(paid - share);
    return { name, paid, share, net };
  });

  const debtors = balances
    .filter((b) => b.net < -0.01)
    .map((b) => ({ name: b.name, amount: -b.net }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.net > 0.01)
    .map((b) => ({ name: b.name, amount: b.net }))
    .sort((a, b) => b.amount - a.amount);

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const transfer = roundMoney(
      Math.min(debtors[i].amount, creditors[j].amount)
    );
    if (transfer > 0.01) {
      settlements.push({
        from: debtors[i].name,
        to: creditors[j].name,
        amount: transfer,
      });
    }
    debtors[i].amount = roundMoney(debtors[i].amount - transfer);
    creditors[j].amount = roundMoney(creditors[j].amount - transfer);

    if (debtors[i].amount <= 0.01) i++;
    if (creditors[j].amount <= 0.01) j++;
  }

  return {
    totalSpent: roundMoney(totalSpent),
    perPersonAverage:
      names.length > 0 ? roundMoney(totalSpent / names.length) : 0,
    balances,
    settlements,
  };
}

function hydrateGroup(group) {
  const memberProfiles = Array.isArray(group.memberProfiles)
    ? group.memberProfiles
    : [];
  return {
    code: group.code,
    name: group.name,
    ownerUserId: group.ownerUserId,
    createdBy: group.createdBy,
    budgetTargetINR: group.budgetTargetINR ?? null,
    members: memberProfiles.map((m) => m.name),
    memberProfiles,
    expenses: Array.isArray(group.expenses) ? group.expenses : [],
    settledPayments: Array.isArray(group.settledPayments)
      ? group.settledPayments
      : [],
    createdAt: group.createdAt,
    summary: computeBalances(group),
  };
}

export async function listGroupsForUser(userId) {
  const groups = await fetchGroupsForUser(userId);
  return groups.map(hydrateGroup);
}

export async function createPrivateGroup({ name, inviteEmails }, currentUser) {
  const cleanName = String(name || "").trim();
  if (cleanName.length < 2) {
    return {
      error: "Please enter a trip group name (at least 2 characters).",
      status: 400,
    };
  }

  const memberProfiles = [
    {
      userId: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
    },
  ];
  const seenIds = new Set([currentUser.id]);
  const missingEmails = [];

  const emailList = Array.isArray(inviteEmails) ? inviteEmails : [];
  for (const raw of emailList) {
    const email = String(raw || "").trim().toLowerCase();
    if (!email) continue;
    const found = await findUserByEmail(email);
    if (!found) {
      missingEmails.push(email);
      continue;
    }
    if (!seenIds.has(found.id)) {
      seenIds.add(found.id);
      memberProfiles.push({
        userId: found.id,
        name: found.name,
        email: found.email,
      });
    }
  }

  if (missingEmails.length > 0) {
    return {
      error: `These emails don't have a SSTM account yet: ${missingEmails.join(
        ", "
      )}. Ask them to Sign Up first, then add them!`,
      status: 400,
    };
  }

  const code = await generateUniqueCode();
  const newGroup = {
    code,
    name: cleanName,
    ownerUserId: currentUser.id,
    createdBy: currentUser.name,
    budgetTargetINR: null,
    memberUserIds: memberProfiles.map((m) => m.userId),
    memberProfiles,
    expenses: [],
    settledPayments: [],
    createdAt: new Date().toISOString(),
  };

  await insertGroup(newGroup);
  return { group: hydrateGroup(newGroup) };
}

export async function getPrivateGroupByCode(code, currentUser) {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) {
    return { error: "Please enter a group code.", status: 400 };
  }
  const found = await fetchGroupByCode(normalized);
  if (!found) {
    return { error: "Trip group not found.", status: 404 };
  }
  if (!isMemberOfGroup(found, currentUser.id)) {
    return {
      error:
        "Access denied. Only invited members of this private group can view it.",
      status: 403,
    };
  }
  return { group: hydrateGroup(found) };
}

export async function joinGroupByCode(code, currentUser) {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) {
    return {
      error: "Please enter a 6-character group invite code.",
      status: 400,
    };
  }

  const group = await fetchGroupByCode(normalized);
  if (!group) {
    return {
      error: `No trip group found with code "${normalized}". Double-check the link or code.`,
      status: 404,
    };
  }

  if (!Array.isArray(group.memberUserIds)) group.memberUserIds = [];
  if (!Array.isArray(group.memberProfiles)) group.memberProfiles = [];

  if (!group.memberUserIds.includes(currentUser.id)) {
    group.memberUserIds.push(currentUser.id);
    group.memberProfiles.push({
      userId: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
    });
    await saveGroup(group);
  }

  return { group: hydrateGroup(group) };
}

export async function addRegisteredMemberByEmail(code, email, currentUser) {
  const normalized = String(code || "").trim().toUpperCase();
  const cleanEmail = String(email || "").trim().toLowerCase();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: "Please enter a valid email address.", status: 400 };
  }

  const group = await fetchGroupByCode(normalized);
  if (!group) {
    return { error: "Trip group not found.", status: 404 };
  }
  if (!isMemberOfGroup(group, currentUser.id)) {
    return {
      error: "Access denied. Only group members can invite others.",
      status: 403,
    };
  }

  const invitee = await findUserByEmail(cleanEmail);
  if (!invitee) {
    return {
      error: `No registered account found for ${cleanEmail}. Ask them to Sign Up in SSTM first!`,
      status: 404,
    };
  }

  if (group.memberUserIds.includes(invitee.id)) {
    return {
      error: `${invitee.name} (${invitee.email}) is already in this group.`,
      status: 409,
    };
  }

  group.memberUserIds.push(invitee.id);
  group.memberProfiles.push({
    userId: invitee.id,
    name: invitee.name,
    email: invitee.email,
  });
  await saveGroup(group);
  return { group: hydrateGroup(group) };
}

function validateSplitDetails(
  numericAmount,
  participants,
  splitMode,
  splitShares
) {
  const mode =
    splitMode === "exact" || splitMode === "shares" ? splitMode : "equal";
  if (mode === "equal") {
    return { mode, cleanShares: undefined };
  }
  const raw =
    splitShares && typeof splitShares === "object" ? splitShares : {};
  const cleanShares = {};
  let sum = 0;
  for (const person of participants) {
    const val = roundMoney(Number(raw[person]));
    if (!Number.isFinite(val) || val < 0) {
      return { error: `Enter a valid ${mode} value for ${person}.` };
    }
    cleanShares[person] = val;
    sum = roundMoney(sum + val);
  }
  if (mode === "exact") {
    if (Math.abs(sum - numericAmount) > 0.05) {
      return {
        error: `Exact split values (₹${sum.toFixed(
          2
        )}) must add up to total amount (₹${numericAmount.toFixed(2)}).`,
      };
    }
  } else if (sum <= 0) {
    return { error: "At least one share weight must be greater than 0." };
  }
  return { mode, cleanShares };
}

export async function addExpenseToPrivateGroup(
  code,
  { title, amount, paidBy, splitBetween, splitMode, splitShares, category, note },
  currentUser
) {
  const normalized = String(code || "").trim().toUpperCase();
  const cleanTitle = String(title || "").trim();
  const numericAmount = roundMoney(Number(amount));
  const cleanPaidBy = String(paidBy || "").trim();
  const cleanCategory = String(category || "Other").trim();
  const cleanNote = String(note || "").trim();

  if (!cleanTitle) {
    return { error: "Please describe what this expense was for.", status: 400 };
  }
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return { error: "Please enter an amount greater than ₹0.", status: 400 };
  }

  const group = await fetchGroupByCode(normalized);
  if (!group) {
    return { error: "Trip group not found.", status: 404 };
  }
  if (!isMemberOfGroup(group, currentUser.id)) {
    return {
      error: "Access denied. Only group members can add expenses.",
      status: 403,
    };
  }

  const validNames = group.memberProfiles.map((m) => m.name);
  if (!validNames.includes(cleanPaidBy)) {
    return { error: "Selected payer is not in this group.", status: 400 };
  }

  const participants = Array.isArray(splitBetween)
    ? splitBetween.filter((p) => validNames.includes(p))
    : [];
  if (participants.length === 0) {
    return {
      error: "Select at least one person to split this expense with.",
      status: 400,
    };
  }

  const splitCheck = validateSplitDetails(
    numericAmount,
    participants,
    splitMode,
    splitShares
  );
  if (splitCheck.error) {
    return { error: splitCheck.error, status: 400 };
  }

  const expense = {
    id: crypto.randomUUID(),
    title: cleanTitle,
    amount: numericAmount,
    paidBy: cleanPaidBy,
    addedBy: currentUser.name,
    splitBetween: participants,
    splitMode: splitCheck.mode,
    ...(splitCheck.cleanShares ? { splitShares: splitCheck.cleanShares } : {}),
    category: cleanCategory,
    note: cleanNote,
    createdAt: new Date().toISOString(),
  };

  group.expenses.unshift(expense);
  await saveGroup(group);
  return { group: hydrateGroup(group) };
}

export async function updateExpenseInPrivateGroup(
  code,
  expenseId,
  { title, amount, paidBy, splitBetween, splitMode, splitShares, category, note },
  currentUser
) {
  const normalized = String(code || "").trim().toUpperCase();
  const cleanTitle = String(title || "").trim();
  const numericAmount = roundMoney(Number(amount));
  const cleanPaidBy = String(paidBy || "").trim();
  const cleanCategory = String(category || "Other").trim();
  const cleanNote = String(note || "").trim();

  if (!cleanTitle) {
    return { error: "Please describe what this expense was for.", status: 400 };
  }
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return { error: "Please enter an amount greater than ₹0.", status: 400 };
  }

  const group = await fetchGroupByCode(normalized);
  if (!group) return { error: "Trip group not found.", status: 404 };
  if (!isMemberOfGroup(group, currentUser.id)) {
    return {
      error: "Access denied. Only group members can edit expenses.",
      status: 403,
    };
  }

  const existing = group.expenses.find((e) => e.id === expenseId);
  if (!existing) return { error: "Expense not found.", status: 404 };

  const validNames = group.memberProfiles.map((m) => m.name);
  if (!validNames.includes(cleanPaidBy)) {
    return { error: "Selected payer is not in this group.", status: 400 };
  }

  const participants = Array.isArray(splitBetween)
    ? splitBetween.filter((p) => validNames.includes(p))
    : [];
  if (participants.length === 0) {
    return {
      error: "Select at least one person to split this expense with.",
      status: 400,
    };
  }

  const splitCheck = validateSplitDetails(
    numericAmount,
    participants,
    splitMode,
    splitShares
  );
  if (splitCheck.error) {
    return { error: splitCheck.error, status: 400 };
  }

  existing.title = cleanTitle;
  existing.amount = numericAmount;
  existing.paidBy = cleanPaidBy;
  existing.splitBetween = participants;
  existing.splitMode = splitCheck.mode;
  if (splitCheck.cleanShares) {
    existing.splitShares = splitCheck.cleanShares;
  } else {
    delete existing.splitShares;
  }
  existing.category = cleanCategory;
  existing.note = cleanNote;

  await saveGroup(group);
  return { group: hydrateGroup(group) };
}

export async function deleteExpenseFromPrivateGroup(
  code,
  expenseId,
  currentUser
) {
  const normalized = String(code || "").trim().toUpperCase();
  const group = await fetchGroupByCode(normalized);
  if (!group) {
    return { error: "Trip group not found.", status: 404 };
  }
  if (!isMemberOfGroup(group, currentUser.id)) {
    return {
      error: "Access denied. Only group members can delete expenses.",
      status: 403,
    };
  }

  const before = group.expenses.length;
  group.expenses = group.expenses.filter((e) => e.id !== expenseId);
  if (group.expenses.length === before) {
    return { error: "Expense not found.", status: 404 };
  }

  await saveGroup(group);
  return { group: hydrateGroup(group) };
}

export async function updateGroupBudget(code, budgetTargetINR, currentUser) {
  const normalized = String(code || "").trim().toUpperCase();
  const numericBudget =
    budgetTargetINR === null || budgetTargetINR === ""
      ? null
      : roundMoney(Number(budgetTargetINR));

  if (
    numericBudget !== null &&
    (!Number.isFinite(numericBudget) || numericBudget <= 0)
  ) {
    return {
      error: "Please enter a budget target greater than ₹0.",
      status: 400,
    };
  }

  const group = await fetchGroupByCode(normalized);
  if (!group) return { error: "Trip group not found.", status: 404 };
  if (!isMemberOfGroup(group, currentUser.id)) {
    return {
      error: "Access denied. Only group members can update budget.",
      status: 403,
    };
  }

  group.budgetTargetINR = numericBudget;
  await saveGroup(group);
  return { group: hydrateGroup(group) };
}

export async function updateMemberUpiId(code, upiId, currentUser) {
  const normalized = String(code || "").trim().toUpperCase();
  const cleanUpi = String(upiId || "").trim();

  if (cleanUpi && !/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(cleanUpi)) {
    return {
      error: "Please enter a valid UPI ID (for example: name@okicici).",
      status: 400,
    };
  }

  const group = await fetchGroupByCode(normalized);
  if (!group) return { error: "Trip group not found.", status: 404 };
  if (!isMemberOfGroup(group, currentUser.id)) {
    return { error: "Access denied.", status: 403 };
  }

  const profile = group.memberProfiles.find((m) => m.userId === currentUser.id);
  if (profile) {
    profile.upiId = cleanUpi || undefined;
  }
  await saveGroup(group);
  return { group: hydrateGroup(group) };
}

export async function markSettlementPaid(
  code,
  { from, to, amount },
  currentUser
) {
  const normalized = String(code || "").trim().toUpperCase();
  const cleanFrom = String(from || "").trim();
  const cleanTo = String(to || "").trim();
  const numericAmount = roundMoney(Number(amount));

  if (
    !cleanFrom ||
    !cleanTo ||
    !Number.isFinite(numericAmount) ||
    numericAmount <= 0
  ) {
    return { error: "Invalid settlement payment details.", status: 400 };
  }

  const group = await fetchGroupByCode(normalized);
  if (!group) return { error: "Trip group not found.", status: 404 };
  if (!isMemberOfGroup(group, currentUser.id)) {
    return { error: "Access denied.", status: 403 };
  }

  if (!Array.isArray(group.settledPayments)) {
    group.settledPayments = [];
  }

  group.settledPayments.unshift({
    id: crypto.randomUUID(),
    from: cleanFrom,
    to: cleanTo,
    amount: numericAmount,
    recordedBy: currentUser.name,
    createdAt: new Date().toISOString(),
  });

  await saveGroup(group);
  return { group: hydrateGroup(group) };
}

export async function unmarkSettlementPaid(code, paymentId, currentUser) {
  const normalized = String(code || "").trim().toUpperCase();
  const group = await fetchGroupByCode(normalized);
  if (!group) return { error: "Trip group not found.", status: 404 };
  if (!isMemberOfGroup(group, currentUser.id)) {
    return { error: "Access denied.", status: 403 };
  }

  group.settledPayments = (group.settledPayments || []).filter(
    (p) => p.id !== paymentId
  );
  await saveGroup(group);
  return { group: hydrateGroup(group) };
}
