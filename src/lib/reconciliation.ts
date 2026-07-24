import type { Entry, BankMovement, ReconciliationMatch, MatchLevel } from '@/types/compta';
import { descriptionScore } from './finance';

/** Determine confidence level from numeric confidence. */
export function confidenceLevel(score: number): MatchLevel {
  if (score >= 75) return 'high';
  if (score >= 45) return 'medium';
  if (score >= 10) return 'low';
  return 'none';
}

/**
 * Reconcile bank movements against ledger entries.
 *
 * Strategy:
 * 1. Primary match: exact amount + same type (income/expense).
 * 2. Among same-amount+type candidates, rank by fuzzy description score.
 * 3. Each entry can only be matched once (greedy, highest-confidence first).
 *
 * Returns one ReconciliationMatch per bank movement.
 */
export function reconcile(movements: BankMovement[], entries: Entry[]): ReconciliationMatch[] {
  // Only non-cancelled entries are eligible
  const eligible = entries.filter((e) => !e.cancelled);
  const usedEntryIds = new Set<string>();

  // Score every (movement, entry) pair
  type Scored = { movId: string; entryId: string; confidence: number; amountMatch: boolean; descScore: number };
  const scored: Scored[] = [];

  for (const mov of movements) {
    for (const entry of eligible) {
      const amountMatch = entry.amount === mov.amount && entry.type === mov.type;
      const descScore = descriptionScore(mov.description, entry.description);
      // Confidence: amount is worth 60 pts, description up to 40 pts
      const confidence = amountMatch ? 60 + Math.round(descScore * 0.4) : Math.round(descScore * 0.3);
      scored.push({ movId: mov.id, entryId: entry.id, confidence, amountMatch, descScore });
    }
  }

  // Sort by confidence desc so greedy assignment favours best matches
  scored.sort((a, b) => b.confidence - a.confidence);

  const assigned = new Map<string, Scored>(); // movId -> best scored

  for (const s of scored) {
    if (assigned.has(s.movId)) continue; // movement already matched
    if (usedEntryIds.has(s.entryId)) continue; // entry already matched
    if (s.confidence < 10) continue; // below minimum threshold
    assigned.set(s.movId, s);
    usedEntryIds.add(s.entryId);
  }

  return movements.map((mov) => {
    const match = assigned.get(mov.id);
    if (!match) {
      return { bankMovementId: mov.id, entryId: null, confidence: 0, level: 'none', amountMatch: false, descriptionScore: 0 };
    }
    return {
      bankMovementId: mov.id,
      entryId: match.entryId,
      confidence: match.confidence,
      level: confidenceLevel(match.confidence),
      amountMatch: match.amountMatch,
      descriptionScore: match.descScore,
    };
  });
}

// ── File parsing helpers ───────────────────────────────────────────────────────

export interface ParsedBankLine {
  date: string;
  description: string;
  type: 'income' | 'expense';
  amount: number;
}

/**
 * Attempt to parse plain text extracted from a bank statement.
 * Looks for lines containing a number that could be an amount.
 */
export function parseBankText(text: string): ParsedBankLine[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const results: ParsedBankLine[] = [];

  // Regex to find amounts like "1 250 000" "1250000" "1.250.000" "1,250,000"
  const amountRe = /[\d\s.,]{4,}/g;

  for (const line of lines) {
    const amounts: number[] = [];
    for (const m of line.matchAll(amountRe)) {
      const clean = m[0].replace(/[\s.]/g, '').replace(',', '.');
      const n = parseFloat(clean);
      if (!Number.isNaN(n) && n > 0) amounts.push(n);
    }
    if (amounts.length === 0) continue;

    const amount = Math.max(...amounts);
    const lower = line.toLowerCase();
    const isExpense = /(débit|debit|charge|sortie|paiement|chèque|cheque|virement sortant|prélèvement|prelevement|frais)/i.test(lower);
    const isIncome = /(crédit|credit|versement|recette|entrée|entree|virement entrant|solde initial|report)/i.test(lower);
    const type: 'income' | 'expense' = isExpense ? 'expense' : isIncome ? 'income' : 'income';

    // Extract a date if present
    const dateRe = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/;
    const dateMatch = line.match(dateRe);
    let date = new Date().toISOString().slice(0, 10);
    if (dateMatch) {
      const [, d, m, y] = dateMatch;
      const year = y.length === 2 ? `20${y}` : y;
      date = `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }

    results.push({ date, description: line.slice(0, 120), type, amount });
  }

  return results;
}
