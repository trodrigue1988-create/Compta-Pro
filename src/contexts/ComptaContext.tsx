import React, { createContext, useCallback, useContext, useReducer } from 'react';
import type { AppState, Entry, Organism, OrgProfile, BankStatement, Exercise } from '@/types/compta';
import { loadState, saveState, createNewOrg, makeDemoState, makeExercise } from '@/lib/storage';
import { exerciseMonthKeys } from '@/lib/finance';

// ── Actions ───────────────────────────────────────────────────────────────────

type Action =
  | { type: 'SET_ACTIVE_ORG'; id: string }
  | { type: 'ADD_ORG'; name: string }
  | { type: 'UPDATE_ORG_PROFILE'; id: string; profile: OrgProfile }
  | { type: 'DELETE_ORG'; id: string }
  | { type: 'SET_SELECTED_MONTH'; index: number }
  | { type: 'ADD_ENTRY'; orgId: string; entry: Entry }
  | { type: 'UPDATE_ENTRY'; orgId: string; entry: Entry }
  | { type: 'CANCEL_ENTRY'; orgId: string; entryId: string }
  | { type: 'DELETE_ENTRY'; orgId: string; entryId: string }
  | { type: 'SET_BANK_STATEMENT'; orgId: string; monthKey: string; statement: BankStatement }
  | { type: 'ADD_TEMPLATE'; orgId: string; template: string }
  | { type: 'REMOVE_TEMPLATE'; orgId: string; template: string }
  | { type: 'ADD_EXERCISE'; orgId: string; exercise: Exercise }
  | { type: 'UPDATE_EXERCISE'; orgId: string; exercise: Exercise }
  | { type: 'ARCHIVE_EXERCISE'; orgId: string; exerciseId: string }
  | { type: 'SET_ACTIVE_EXERCISE'; orgId: string; exerciseId: string }
  | { type: 'RESET_DEMO' };

// ── Reducer ───────────────────────────────────────────────────────────────────

function updateOrg(state: AppState, id: string, fn: (org: Organism) => Organism): AppState {
  return { ...state, organisms: state.organisms.map((o) => (o.id === id ? fn(o) : o)) };
}

function reducer(state: AppState, action: Action): AppState {
  let next: AppState;
  switch (action.type) {
    case 'SET_ACTIVE_ORG':
      next = { ...state, activeOrgId: action.id, selectedMonth: 0 };
      break;
    case 'ADD_ORG': {
      const org = createNewOrg(action.name);
      next = { ...state, organisms: [...state.organisms, org], activeOrgId: org.id, selectedMonth: 0 };
      break;
    }
    case 'UPDATE_ORG_PROFILE':
      next = updateOrg(state, action.id, (o) => ({ ...o, profile: action.profile }));
      break;
    case 'DELETE_ORG': {
      const remaining = state.organisms.filter((o) => o.id !== action.id);
      const activeOrgId = remaining.length > 0 ? (remaining[0]?.id ?? '') : '';
      next = { ...state, organisms: remaining, activeOrgId, selectedMonth: 0 };
      break;
    }
    case 'SET_SELECTED_MONTH':
      next = { ...state, selectedMonth: action.index };
      break;
    case 'ADD_ENTRY':
      next = updateOrg(state, action.orgId, (o) => ({ ...o, entries: [...o.entries, action.entry] }));
      break;
    case 'UPDATE_ENTRY':
      next = updateOrg(state, action.orgId, (o) => ({
        ...o,
        entries: o.entries.map((e) => (e.id === action.entry.id ? { ...action.entry, cancelled: e.cancelled } : e)),
      }));
      break;
    case 'CANCEL_ENTRY':
      next = updateOrg(state, action.orgId, (o) => ({
        ...o,
        entries: o.entries.map((e) => (e.id === action.entryId ? { ...e, cancelled: !e.cancelled } : e)),
      }));
      break;
    case 'DELETE_ENTRY':
      next = updateOrg(state, action.orgId, (o) => ({ ...o, entries: o.entries.filter((e) => e.id !== action.entryId) }));
      break;
    case 'SET_BANK_STATEMENT':
      next = updateOrg(state, action.orgId, (o) => ({
        ...o,
        bankStatements: { ...o.bankStatements, [action.monthKey]: action.statement },
      }));
      break;
    case 'ADD_TEMPLATE':
      next = updateOrg(state, action.orgId, (o) => ({
        ...o,
        templates: o.templates.includes(action.template) ? o.templates : [...o.templates, action.template],
      }));
      break;
    case 'REMOVE_TEMPLATE':
      next = updateOrg(state, action.orgId, (o) => ({ ...o, templates: o.templates.filter((t) => t !== action.template) }));
      break;
    case 'ADD_EXERCISE':
      next = updateOrg(state, action.orgId, (o) => ({
        ...o,
        exercises: [...o.exercises, action.exercise],
        activeExerciseId: action.exercise.id,
      }));
      next = { ...next, selectedMonth: 0 };
      break;
    case 'UPDATE_EXERCISE':
      next = updateOrg(state, action.orgId, (o) => ({
        ...o,
        exercises: o.exercises.map((ex) => (ex.id === action.exercise.id ? action.exercise : ex)),
      }));
      break;
    case 'ARCHIVE_EXERCISE':
      next = updateOrg(state, action.orgId, (o) => {
        const exercises = o.exercises.map((ex) =>
          ex.id === action.exerciseId ? { ...ex, archived: true, closedAt: new Date().toISOString() } : ex,
        );
        // Pick first non-archived as active
        const active = exercises.find((ex) => !ex.archived);
        return { ...o, exercises, activeExerciseId: active?.id ?? null };
      });
      break;
    case 'SET_ACTIVE_EXERCISE':
      next = updateOrg(state, action.orgId, (o) => ({ ...o, activeExerciseId: action.exerciseId }));
      next = { ...next, selectedMonth: 0 };
      break;
    case 'RESET_DEMO':
      next = makeDemoState();
      break;
    default:
      return state;
  }
  saveState(next);
  return next;
}

// ── Context value ─────────────────────────────────────────────────────────────

interface ComptaContextValue {
  state: AppState;
  activeOrg: Organism | null;
  activeExercise: Exercise | null;
  activeMonthKey: string | null;
  exerciseMonths: string[];
  dispatch: React.Dispatch<Action>;
  // Convenience helpers
  addEntry: (entry: Omit<Entry, 'id' | 'cancelled'>) => void;
  updateEntry: (entry: Entry) => void;
  cancelEntry: (entryId: string) => void;
  deleteEntry: (entryId: string) => void;
  addExercise: (startDate: string, endDate: string, label: string) => void;
  setActiveExercise: (exerciseId: string) => void;
}

const ComptaContext = createContext<ComptaContextValue | null>(null);

export function ComptaProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  const activeOrg = state.organisms.find((o) => o.id === state.activeOrgId) ?? null;
  const activeExercise = activeOrg?.exercises.find((ex) => ex.id === activeOrg.activeExerciseId) ?? null;
  const exerciseMonths = activeExercise ? exerciseMonthKeys(activeExercise) : [];
  const activeMonthKey = exerciseMonths[state.selectedMonth] ?? null;

  const addEntry = useCallback(
    (entry: Omit<Entry, 'id' | 'cancelled'>) => {
      if (!activeOrg) return;
      dispatch({ type: 'ADD_ENTRY', orgId: activeOrg.id, entry: { ...entry, id: crypto.randomUUID(), cancelled: false } });
    },
    [activeOrg],
  );

  const updateEntry = useCallback(
    (entry: Entry) => {
      if (!activeOrg) return;
      dispatch({ type: 'UPDATE_ENTRY', orgId: activeOrg.id, entry });
    },
    [activeOrg],
  );

  const cancelEntry = useCallback(
    (entryId: string) => {
      if (!activeOrg) return;
      dispatch({ type: 'CANCEL_ENTRY', orgId: activeOrg.id, entryId });
    },
    [activeOrg],
  );

  const deleteEntry = useCallback(
    (entryId: string) => {
      if (!activeOrg) return;
      dispatch({ type: 'DELETE_ENTRY', orgId: activeOrg.id, entryId });
    },
    [activeOrg],
  );

  const addExercise = useCallback(
    (startDate: string, endDate: string, label: string) => {
      if (!activeOrg) return;
      const exercise = makeExercise(startDate, endDate, label);
      dispatch({ type: 'ADD_EXERCISE', orgId: activeOrg.id, exercise });
    },
    [activeOrg],
  );

  const setActiveExercise = useCallback(
    (exerciseId: string) => {
      if (!activeOrg) return;
      dispatch({ type: 'SET_ACTIVE_EXERCISE', orgId: activeOrg.id, exerciseId });
    },
    [activeOrg],
  );

  return (
    <ComptaContext.Provider
      value={{ state, activeOrg, activeExercise, activeMonthKey, exerciseMonths, dispatch, addEntry, updateEntry, cancelEntry, deleteEntry, addExercise, setActiveExercise }}
    >
      {children}
    </ComptaContext.Provider>
  );
}

export function useCompta() {
  const ctx = useContext(ComptaContext);
  if (!ctx) throw new Error('useCompta must be used inside ComptaProvider');
  return ctx;
}
