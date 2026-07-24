import type { Entry, BankMovement, ReconciliationMatch, MatchLevel } from '@/types/compta';
import { descriptionScore } from './finance';

/** Determine confidence level from numeric confidence. */
export function confidenceLevel(score: number): MatchLevel {
  if (score >= 75) return 'high';
  if (score >= 45) return 'medium';
  if (score >= 20) return 'low';
  return 'none';
}

/**
 * Reconcile bank movements against ledger entries.
 *
 * Improvements made:
 * - amount matching allows near-misses (small rounding differences) and assigns partial scores
 * - date proximity increases confidence (closer date => higher score)
 * - description fuzzy score still used but with a clearer weight
 * - final confidence is capped to 100 and threshold increased slightly
 */
export function reconcile(movements: BankMovement[], entries: Entry[]): ReconciliationMatch[] {
  const eligible = entries.filter((e) => !e.cancelled);
  const usedEntryIds = new Set<string>();

  type Scored = {
    movId: string;
    entryId: string;
    rawScore: number;
    amountScore: number;
    dateScore: number;
    descScore: number;
    amountMatch: boolean;
  };

  const scored: Scored[] = [];

  for (const mov of movements) {
    const movDate = tryParseDate(mov.date);
    for (const entry of eligible) {
      const entryDate = tryParseDate(entry.date);
      const descScore = Math.max(0, Math.min(100, Math.round(descriptionScore(mov.description, entry.description) * 100))); // 0-100

      // Amount scoring: exact match highest, near matches get partial credit
      const amountDiff = Math.abs(entry.amount - mov.amount);
      const maxAmt = Math.max(1, Math.abs(entry.amount), Math.abs(mov.amount));
      const relDiff = amountDiff / maxAmt;
      let amountScore = 0;
      let amountMatch = false;
      if (entry.amount === mov.amount && entry.type === mov.type) {
        amountScore = 60;
        amountMatch = true;
      } else if (relDiff <= 0.02 && entry.type === mov.type) {
        // within 2% -> good
        amountScore = 50;
      } else if (relDiff <= 0.05 && entry.type === mov.type) {
        amountScore = 35;
      } else if (amountDiff <= 100 && entry.type === mov.type) {
        // small absolute difference (e.g., rounding/francs)
        amountScore = 25;
      } else {
        amountScore = 0;
      }

      // Date proximity scoring (max 20)
      let dateScore = 0;
      if (movDate && entryDate) {
        const days = Math.abs(Math.round((movDate.getTime() - entryDate.getTime()) / (1000 * 60 * 60 * 24)));
        if (days === 0) dateScore = 20;
        else if (days <= 3) dateScore = 12;
        else if (days <= 7) dateScore = 6;
      }

      // Description contributes up to 40 points (scale 0-40)
      const descPts = Math.round((descScore / 100) * 40);

      // Compose final raw score
      let rawScore = amountScore + dateScore + descPts;
      rawScore = Math.max(0, Math.min(100, rawScore));

      scored.push({ movId: mov.id, entryId: entry.id, rawScore, amountScore: amountScore > 0, dateScore, descScore, amountMatch });
    }
  }

  // Sort by rawScore desc for greedy matching
  scored.sort((a, b) => b.rawScore - a.rawScore);

  const assigned = new Map<string, Scored>();

  for (const s of scored) {
    if (assigned.has(s.movId)) continue;
    if (usedEntryIds.has(s.entryId)) continue;
    if (s.rawScore < 20) continue; // require at least 20 to consider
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
      confidence: Math.round(match.rawScore),
      level: confidenceLevel(match.rawScore),
      amountMatch: match.amountScore as unknown as boolean,
      descriptionScore: Math.round(match.descScore),
    } as ReconciliationMatch;
  });
}

// ── File parsing helpers ───────────────────────────────────────────────────────

export interface ParsedBankLine {
  date: string;
  description: string;
  type: 'income' | 'expense';
  amount: number;
}

/** Try parse ISO-like date safely */
function tryParseDate(s: string | undefined | null): Date | null {
  if (!s) return null;
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d;
  // Try common dd/mm/yyyy or dd-mm-yyyy
  const m = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (m) {
    const [, dd, mm, yy] = m;
    const year = yy.length === 2 ? `20${yy}` : yy;
    return new Date(`${year}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`);
  }
  return null;
}

/**
 * Attempt to parse plain text extracted from a bank statement.
 * Looks for lines containing a number that could be an amount.
 */
export function parseBankText(text: string): ParsedBankLine[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const results: ParsedBankLine[] = [];

  // Regex to find amounts: supports optional leading minus, small numbers and thousands separators, decimals
  // Examples matched: "-1 250 000", "1 250 000", "1250000", "1.250.000", "1,250,000", "40"
  const amountRe = /-?(?:(?:\d{1,3}(?:[ .,]\d{3})+)|\d+)(?:[.,]\d{1,2})?/g;

  for (const line of lines) {
    const amounts: number[] = [];
    for (const m of line.matchAll(amountRe)) {
      const token = m[0];
      // remove spaces/dots used as thousands separator, normalize decimal comma
      const clean = token.replace(/[\s.]/g, '').replace(',', '.');
      const n = parseFloat(clean);
      if (!Number.isNaN(n)) amounts.push(n);
    }
    if (amounts.length === 0) continue;

    // Prefer the numeric token that is closest to typical movement sizes (largest absolute)
    const amount = amounts.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), amounts[0]);
    const lower = line.toLowerCase();

    // Detect explicit negative sign or words indicating expense/income
    const hasMinus = /\-\s*\d/.test(line) || amount < 0;
    const isExpenseWords = /(débit|debit|charge|sortie|paiement|chèque|cheque|virement sortant|prélèvement|prelevement|frais|retrait)/i.test(lower);
    const isIncomeWords = /(crédit|credit|versement|recette|entrée|entree|virement entrant|solde initial|report|remboursement)/i.test(lower);

    let type: 'income' | 'expense' = 'income';
    if (hasMinus || isExpenseWords) type = 'expense';
    else if (isIncomeWords) type = 'income';
    else {
      // fallback: for currencies where debits are usually positive in statements, try heuristics
      type = isExpenseWords ? 'expense' : (amount < 0 ? 'expense' : 'income');
    }

    // Extract a date if present
    const dateRe = /\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/;
    const dateMatch = line.match(dateRe);
    let date = new Date().toISOString().slice(0, 10);
    if (dateMatch) {
      const [, d, m, y] = dateMatch;
      const year = y.length === 2 ? `20${y}` : y;
      date = `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }

    results.push({ date, description: line.slice(0, 240), type, amount: Math.abs(amount) });
  }

  return results;
}
