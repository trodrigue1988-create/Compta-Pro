// Core domain types for Compta Pro

export interface OrgProfile {
  name: string;
  companyId: string;
  bankName: string;
  bankAccount: string;
  phone: string;
  email: string;
  address: string;
}

export interface Entry {
  id: string;
  date: string; // ISO date YYYY-MM-DD
  description: string;
  type: 'income' | 'expense';
  amount: number;
  cancelled: boolean;
}

export interface BankMovement {
  id: string;
  date: string;
  description: string;
  type: 'income' | 'expense';
  amount: number;
}

export interface BankStatement {
  accountNumber: string;
  accountMatch: boolean | null;
  importedAt: string;
  movements: BankMovement[];
}

// An exercice now has arbitrary start and end dates
export interface Exercise {
  id: string;
  label: string; // user-visible label e.g. "2026-2027"
  startDate: string; // ISO date YYYY-MM-DD
  endDate: string;   // ISO date YYYY-MM-DD
  archived: boolean;
  closedAt?: string;
}

export interface Organism {
  id: string;
  profile: OrgProfile;
  templates: string[];
  entries: Entry[];
  bankStatements: Record<string, BankStatement>; // keyed by "YYYY-MM"
  exercises: Exercise[];
  activeExerciseId: string | null;
}

export interface AppState {
  organisms: Organism[];
  activeOrgId: string;
  selectedMonth: number; // 0-based month index within the active exercise months list
}

// Reconciliation result per bank movement
export type MatchLevel = 'high' | 'medium' | 'low' | 'none';

export interface ReconciliationMatch {
  bankMovementId: string;
  entryId: string | null;
  confidence: number; // 0–100
  level: MatchLevel;
  amountMatch: boolean;
  descriptionScore: number; // 0–100
}
