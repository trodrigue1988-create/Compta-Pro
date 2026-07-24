import type { AppState, Organism, Exercise, Entry, BankStatement } from '@/types/compta';

const STORAGE_KEY = 'compta-pro-v4';
const LEGACY_KEYS = ['compta-pro-v3', 'compta-mensuelle-v2', 'compta-mensuelle-v1'];

// ── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_TEMPLATES = [
  'Report Solde',
  'CH4569733, Receveur Général du District, FNL',
  'CH4569734, INPS/AMO',
  'CH4569735, Receveur Général du District, ITS',
  'CH4569736, Receveur Général du District, IBIC',
  'VIR MULTI SVT OV No 231',
  'Frais bancaires',
  'Recettes mensuelles',
];

function makeId(): string {
  return crypto.randomUUID();
}

function makeExercise(startDate: string, endDate: string, label?: string): Exercise {
  return {
    id: makeId(),
    label: label ?? `${startDate.slice(0, 7)} → ${endDate.slice(0, 7)}`,
    startDate,
    endDate,
    archived: false,
  };
}

function makeDemoOrg(): Organism {
  const exercise = makeExercise('2023-01-01', '2023-12-31', 'Exercice 2023');
  const demoEntries: Entry[] = [
    { id: makeId(), date: '2023-03-01', description: 'Report Solde', type: 'income', amount: 1250000, cancelled: false },
    { id: makeId(), date: '2023-03-27', description: 'CH4569733, Receveur Général du District, FNL pour le mois de mars 2023', type: 'expense', amount: 225000, cancelled: false },
    { id: makeId(), date: '2023-03-27', description: 'CH4569734, INPS/AMO pour le mois de mars 2023', type: 'expense', amount: 180000, cancelled: false },
    { id: makeId(), date: '2023-03-27', description: 'CH4569735, Receveur Général du District, ITS pour le mois de mars 2023', type: 'expense', amount: 140000, cancelled: false },
    { id: makeId(), date: '2023-03-27', description: 'CH4569736, Receveur Général du District, IBIC pour le mois de mars 2023', type: 'expense', amount: 90000, cancelled: false },
    { id: makeId(), date: '2023-03-28', description: 'VIR MULTI SVT OV No 231/2023', type: 'expense', amount: 310000, cancelled: false },
    { id: makeId(), date: '2023-03-28', description: 'VIR MULTI SVT OV No 230/2023', type: 'expense', amount: 260000, cancelled: false },
    { id: makeId(), date: '2023-03-31', description: 'Frais bancaires mars 2023', type: 'expense', amount: 12000, cancelled: false },
    { id: makeId(), date: '2023-03-31', description: 'Recettes mars 2023', type: 'income', amount: 940000, cancelled: false },
  ];

  const demoBankStatement: BankStatement = {
    accountNumber: '01001 37775403004 96',
    accountMatch: true,
    importedAt: new Date().toISOString(),
    movements: [
      { id: makeId(), date: '2023-03-01', description: 'SOLDE COMPTE 01001 37775403004 96', type: 'income', amount: 1250000 },
      { id: makeId(), date: '2023-03-27', description: 'CHEQUE 4569733 TAXE DISTRICT', type: 'expense', amount: 225000 },
      { id: makeId(), date: '2023-03-27', description: 'PRELEVEMENT INPS AMO', type: 'expense', amount: 180000 },
      { id: makeId(), date: '2023-03-27', description: 'CHEQUE 4569735 ITS', type: 'expense', amount: 138500 },
      { id: makeId(), date: '2023-03-27', description: 'CHEQUE 4569736 IBIC', type: 'expense', amount: 90000 },
      { id: makeId(), date: '2023-03-28', description: 'VIREMENT MULTI SERVICE 231', type: 'expense', amount: 310000 },
      { id: makeId(), date: '2023-03-28', description: 'VIREMENT MULTI SERVICE 230', type: 'expense', amount: 260000 },
      { id: makeId(), date: '2023-03-31', description: 'FRAIS BANCAIRES', type: 'expense', amount: 12000 },
      { id: makeId(), date: '2023-03-31', description: 'VERSEMENT RECETTES', type: 'income', amount: 940000 },
    ],
  };

  return {
    id: makeId(),
    profile: {
      name: 'HAC BMS',
      companyId: 'Exercice démo',
      bankName: 'BMS',
      bankAccount: '01001 37775403004 96',
      phone: '',
      email: '',
      address: 'Bamako',
    },
    templates: [...DEFAULT_TEMPLATES],
    entries: demoEntries,
    bankStatements: { '2023-03': demoBankStatement },
    exercises: [exercise],
    activeExerciseId: exercise.id,
  };
}

// ── Normalisation helpers ─────────────────────────────────────────────────────

function normaliseStatement(v: unknown): BankStatement {
  if (Array.isArray(v)) return { accountNumber: '', accountMatch: null, importedAt: '', movements: v as BankStatement['movements'] };
  const s = v as Partial<BankStatement>;
  return { accountNumber: s.accountNumber ?? '', accountMatch: s.accountMatch ?? null, importedAt: s.importedAt ?? '', movements: s.movements ?? [] };
}

function normaliseOrg(raw: Partial<Organism>): Organism {
  // Build a default exercise from legacy year data if no exercises exist
  let exercises: Exercise[] = raw.exercises ?? [];
  if (exercises.length === 0) {
    exercises = [makeExercise('2023-01-01', '2023-12-31', 'Exercice 2023')];
  }

  const statements: Record<string, BankStatement> = {};
  for (const [k, v] of Object.entries(raw.bankStatements ?? {})) {
    statements[k] = normaliseStatement(v);
  }

  return {
    id: raw.id ?? makeId(),
    profile: {
      name: 'Organisme',
      companyId: '',
      bankName: '',
      bankAccount: '',
      phone: '',
      email: '',
      address: '',
      ...(raw.profile ?? {}),
    },
    templates: raw.templates ?? [...DEFAULT_TEMPLATES],
    entries: (raw.entries ?? []).map((e) => ({ ...e, cancelled: e.cancelled ?? false })),
    bankStatements: statements,
    exercises,
    activeExerciseId: raw.activeExerciseId ?? exercises[0]?.id ?? null,
  };
}

function normaliseLegacy(raw: Record<string, unknown>): AppState {
  const statements: Record<string, BankStatement> = {};
  for (const [k, v] of Object.entries((raw.bankStatements as Record<string, unknown>) ?? {})) {
    statements[k] = normaliseStatement(v);
  }
  const exercise = makeExercise(
    `${raw.selectedYear ?? 2023}-01-01`,
    `${raw.selectedYear ?? 2023}-12-31`,
    `Exercice ${raw.selectedYear ?? 2023}`,
  );
  const org: Organism = {
    id: makeId(),
    profile: { name: 'Organisme principal', companyId: '', bankName: '', bankAccount: '', phone: '', email: '', address: '' },
    templates: (raw.templates as string[]) ?? [...DEFAULT_TEMPLATES],
    entries: ((raw.entries as Entry[]) ?? []).map((e) => ({ ...e, cancelled: (e as Entry).cancelled ?? false })),
    bankStatements: statements,
    exercises: [exercise],
    activeExerciseId: exercise.id,
  };
  return { organisms: [org], activeOrgId: org.id, selectedMonth: (raw.selectedMonth as number) ?? 0 };
}

// ── Public API ────────────────────────────────────────────────────────────────

export function loadState(): AppState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as AppState;
      return {
        ...parsed,
        organisms: parsed.organisms.map(normaliseOrg),
      };
    }
    for (const key of LEGACY_KEYS) {
      const old = localStorage.getItem(key);
      if (old) return normaliseLegacy(JSON.parse(old) as Record<string, unknown>);
    }
  } catch {
    /* ignore corrupt storage */
  }
  const demo = makeDemoOrg();
  return { organisms: [demo], activeOrgId: demo.id, selectedMonth: 2 };
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full — silently fail */
  }
}

export function createNewOrg(name: string): Organism {
  const exercise = makeExercise(
    `${new Date().getFullYear()}-01-01`,
    `${new Date().getFullYear()}-12-31`,
    `Exercice ${new Date().getFullYear()}`,
  );
  return {
    id: makeId(),
    profile: { name, companyId: '', bankName: '', bankAccount: '', phone: '', email: '', address: '' },
    templates: [...DEFAULT_TEMPLATES],
    entries: [],
    bankStatements: {},
    exercises: [exercise],
    activeExerciseId: exercise.id,
  };
}

export function makeDemoState(): AppState {
  const demo = makeDemoOrg();
  return { organisms: [demo], activeOrgId: demo.id, selectedMonth: 2 };
}

export { makeExercise };
