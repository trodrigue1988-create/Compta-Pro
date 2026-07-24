import type { Entry, Exercise } from '@/types/compta';

// ── Money formatting ───────────────────────────────────────────────────────────

export function formatMoney(value: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(value || 0)) + ' FCFA';
}

// ── Month utilities ────────────────────────────────────────────────────────────

export const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

/** Returns all YYYY-MM keys covered by the exercise, inclusive. */
export function exerciseMonthKeys(exercise: Exercise): string[] {
  const keys: string[] = [];
  const start = new Date(exercise.startDate);
  const end = new Date(exercise.endDate);
  const cur = new Date(start.getFullYear(), start.getMonth(), 1);
  const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cur <= endMonth) {
    keys.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`);
    cur.setMonth(cur.getMonth() + 1);
  }
  return keys;
}

export function monthKeyLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function entryMonthKey(entry: Entry): string {
  return entry.date.slice(0, 7);
}

// ── Balance calculations ───────────────────────────────────────────────────────

export function calcBalance(entries: Entry[]): {
  income: number;
  expense: number;
  balance: number;
} {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.cancelled) continue;
    if (e.type === 'income') income += e.amount;
    else expense += e.amount;
  }
  return { income, expense, balance: income - expense };
}

/** Opening balance = closing balance of all entries strictly before this month key. */
export function openingBalance(allEntries: Entry[], monthKey: string): number {
  const prior = allEntries.filter((e) => !e.cancelled && e.date.slice(0, 7) < monthKey);
  const { income, expense } = calcBalance(prior);
  return income - expense;
}

// ── Fuzzy description matching ─────────────────────────────────────────────────

function normalise(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9àâäéèêëîïôùûüç]/g, ' ').trim();
}

function tokenise(str: string): Set<string> {
  return new Set(normalise(str).split(/\s+/).filter((t) => t.length >= 3));
}

/** Returns 0–100 Jaccard-like token overlap score. */
export function descriptionScore(a: string, b: string): number {
  const ta = tokenise(a);
  const tb = tokenise(b);
  if (ta.size === 0 && tb.size === 0) return 50;
  const intersection = [...ta].filter((t) => tb.has(t)).length;
  const union = new Set([...ta, ...tb]).size;
  return union === 0 ? 0 : Math.round((intersection / union) * 100);
}
