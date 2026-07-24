import * as XLSX from 'xlsx';
import type { Organism } from '@/types/compta';
import { exerciseMonthKeys, monthKeyLabel, calcBalance, openingBalance, formatMoney } from './finance';

// ── CSV export ─────────────────────────────────────────────────────────────────

export function exportMonthCSV(org: Organism, monthKey: string): void {
  const entries = org.entries
    .filter((e) => e.date.slice(0, 7) === monthKey)
    .sort((a, b) => a.date.localeCompare(b.date));

  const rows = [
    ['Date', 'Description', 'Type', 'Montant (FCFA)', 'Annulé'],
    ...entries.map((e) => [e.date, e.description, e.type === 'income' ? 'Recette' : 'Dépense', e.amount, e.cancelled ? 'Oui' : 'Non']),
  ];

  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadText(csv, `compta-${org.profile.name.replace(/\s/g, '-')}-${monthKey}.csv`, 'text/csv');
}

// ── Excel annual audit export ──────────────────────────────────────────────────

export function exportAnnualExcel(org: Organism): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1 — Fiche organisme
  const profileRows = [
    ['Fiche Organisme'],
    [],
    ['Nom', org.profile.name],
    ['Identifiant / RCCM', org.profile.companyId],
    ['Banque', org.profile.bankName],
    ['Numéro de compte', org.profile.bankAccount],
    ['Téléphone', org.profile.phone],
    ['Email', org.profile.email],
    ['Adresse', org.profile.address],
    [],
    ['Exporté le', new Date().toLocaleString('fr-FR')],
  ];
  const wsProfile = XLSX.utils.aoa_to_sheet(profileRows);
  wsProfile['!cols'] = [{ wch: 24 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, wsProfile, 'Fiche organisme');

  // Get active exercise months
  const activeEx = org.exercises.find((ex) => ex.id === org.activeExerciseId);
  const months = activeEx ? exerciseMonthKeys(activeEx) : [];

  // Sheet 2 — Résumé mensuel
  const summaryRows: (string | number)[][] = [
    ['Mois', 'Solde ouverture', 'Recettes', 'Dépenses', 'Solde clôture'],
  ];
  for (const mk of months) {
    const entries = org.entries.filter((e) => e.date.slice(0, 7) === mk);
    const opening = openingBalance(org.entries, mk);
    const { income, expense, balance } = calcBalance(entries);
    summaryRows.push([monthKeyLabel(mk), opening, income, expense, opening + balance]);
  }
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Résumé mensuel');

  // Sheet 3 — Journal complet
  const journalRows: (string | number | boolean)[][] = [
    ['Date', 'Description', 'Type', 'Montant (FCFA)', 'Annulé'],
  ];
  const allEntries = org.entries.sort((a, b) => a.date.localeCompare(b.date));
  for (const e of allEntries) {
    journalRows.push([e.date, e.description, e.type === 'income' ? 'Recette' : 'Dépense', e.amount, e.cancelled ? 'Oui' : 'Non']);
  }
  const wsJournal = XLSX.utils.aoa_to_sheet(journalRows);
  wsJournal['!cols'] = [{ wch: 12 }, { wch: 60 }, { wch: 12 }, { wch: 18 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsJournal, 'Journal complet');

  // Sheet 4 — Rapprochement résumé
  const reconcRows: (string | number)[][] = [['Mois', 'Mouvements importés', 'Rapprochés']];
  for (const mk of months) {
    const stmt = org.bankStatements[mk];
    reconcRows.push([monthKeyLabel(mk), stmt?.movements.length ?? 0, '—']);
  }
  const wsReconc = XLSX.utils.aoa_to_sheet(reconcRows);
  XLSX.utils.book_append_sheet(wb, wsReconc, 'Rapprochement');

  XLSX.writeFile(wb, `audit-${org.profile.name.replace(/\s/g, '-')}-${new Date().getFullYear()}.xlsx`);
}

// ── Utility ───────────────────────────────────────────────────────────────────

function downloadText(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Re-export for convenience
export { formatMoney };
