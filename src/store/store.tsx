import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { InvoiceDocument, Issue, Toast } from '../types';
import { getDocuments } from '../lib/demoData';
import { computeIssues } from '../lib/validation';
import { computeStats } from '../lib/stats';

const STORAGE_KEY = 'nexora.document-ai.v2';

export interface DemoState {
  started: boolean;
  step: number;
  finished: boolean;
  startedAt: string | null;
}

interface State {
  documents: InvoiceDocument[];
  allIssues: Map<string, Issue[]>;
  demo: DemoState;
  toasts: Toast[];
}

type Action =
  | { type: 'SET_DOCUMENTS'; documents: InvoiceDocument[] }
  | { type: 'ADD_DOCUMENTS'; documents: InvoiceDocument[] }
  | { type: 'UPDATE_DOCUMENT'; id: string; patch: Partial<InvoiceDocument> }
  | { type: 'SET_STATUS'; id: string; status: InvoiceDocument['status'] }
  | { type: 'VALIDATE_MANY'; ids: string[] }
  | { type: 'START_DEMO' }
  | { type: 'STEP_DEMO' }
  | { type: 'FINISH_DEMO' }
  | { type: 'RESET_DEMO' }
  | { type: 'RESET_ALL' }
  | { type: 'TOAST'; toast: Toast }
  | { type: 'DISMISS_TOAST'; id: string };

const FRESH_DEMO: DemoState = { started: false, step: 0, finished: false, startedAt: null };

function indexIssues(documents: InvoiceDocument[]): Map<string, Issue[]> {
  const map = new Map<string, Issue[]>();
  for (const doc of documents) {
    map.set(doc.id, computeIssues(doc, documents));
  }
  return map;
}

function initialState(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { documents?: unknown; demo?: Partial<DemoState> };
      if (Array.isArray(parsed.documents)) {
        const documents = parsed.documents as InvoiceDocument[];
        const defaults = getDocuments();
        // Les documents de démonstration sont toujours présents dans l'espace de travail.
        const present = new Set(documents.map((d) => d.invoiceNumber));
        const missingDemo = defaults.filter((d) => d.method === 'demo' && !present.has(d.invoiceNumber));
        const all = [...documents, ...missingDemo];
        return {
          documents: all,
          allIssues: indexIssues(all),
          demo: { ...FRESH_DEMO, ...(parsed.demo ?? {}) },
          toasts: [],
        };
      }
    }
  } catch {
    // stockage illisible : on repart des données de démonstration
  }
  const documents = getDocuments();
  return {
    documents,
    allIssues: indexIssues(documents),
    demo: FRESH_DEMO,
    toasts: [],
  };
}

function withDocuments(state: State, documents: InvoiceDocument[]): State {
  return { ...state, documents, allIssues: indexIssues(documents) };
}

function setStatusOn(doc: InvoiceDocument, status: InvoiceDocument['status']): InvoiceDocument {
  if (status === 'validated') {
    return { ...doc, status, validatedAt: doc.validatedAt ?? new Date().toISOString() };
  }
  return { ...doc, status, validatedAt: undefined };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_DOCUMENTS':
      return withDocuments(state, action.documents);
    case 'ADD_DOCUMENTS':
      return withDocuments(state, [...state.documents, ...action.documents]);
    case 'UPDATE_DOCUMENT': {
      const documents = state.documents.map((d) => (d.id === action.id ? { ...d, ...action.patch } : d));
      return withDocuments(state, documents);
    }
    case 'SET_STATUS': {
      const documents = state.documents.map((d) => (d.id === action.id ? setStatusOn(d, action.status) : d));
      return withDocuments(state, documents);
    }
    case 'VALIDATE_MANY': {
      const documents = state.documents.map((d) =>
        action.ids.includes(d.id) ? setStatusOn(d, 'validated') : d,
      );
      return withDocuments(state, documents);
    }
    case 'START_DEMO': {
      // On repart d'une copie neuve des 3 factures de démonstration (en attente).
      const defaults = getDocuments();
      const demoDocs = defaults.filter((d) => d.method === 'demo');
      const demoIds = new Set(demoDocs.map((d) => d.id));
      const others = state.documents.filter((d) => !demoIds.has(d.id));
      const documents = [...others, ...demoDocs];
      return {
        ...withDocuments(state, documents),
        demo: { started: true, step: 1, finished: false, startedAt: new Date().toISOString() },
      };
    }
    case 'STEP_DEMO': {
      if (!state.demo.started) return state;
      return {
        ...state,
        demo: {
          started: true,
          step: Math.min(4, state.demo.step + 1),
          finished: false,
          startedAt: state.demo.startedAt ?? new Date().toISOString(),
        },
      };
    }
    case 'FINISH_DEMO': {
      return {
        ...state,
        demo: { started: false, step: 4, finished: true, startedAt: state.demo.startedAt },
      };
    }
    case 'RESET_DEMO': {
      const defaults = getDocuments();
      const demoDocs = defaults.filter((d) => d.method === 'demo');
      const demoIds = new Set(demoDocs.map((d) => d.id));
      const others = state.documents.filter((d) => !demoIds.has(d.id));
      return { ...withDocuments(state, [...others, ...demoDocs]), demo: FRESH_DEMO };
    }
    case 'RESET_ALL': {
      const documents = getDocuments();
      return {
        ...state,
        documents,
        allIssues: indexIssues(documents),
        demo: FRESH_DEMO,
        toasts: state.toasts,
      };
    }
    case 'TOAST':
      return { ...state, toasts: [...state.toasts.slice(-2), action.toast] };
    case 'DISMISS_TOAST':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) };
    default:
      return state;
  }
}

type Stats = {
  total: number;
  pending: number;
  reviewed: number;
  validated: number;
  anomalies: number;
  totalAmount: number;
  validatedAmount: number;
  avgConfidence: number;
  todayImports: number;
  duplicates: number;
};

interface StoreValue {
  documents: InvoiceDocument[];
  allIssues: Map<string, Issue[]>;
  issuesFor: (id: string) => Issue[];
  updateDocument: (id: string, patch: Partial<InvoiceDocument>) => void;
  setStatus: (id: string, status: InvoiceDocument['status']) => void;
  validateMany: (ids: string[]) => void;
  demo: DemoState;
  toasts: Toast[];
  notify: (kind: Toast['kind'], message: string) => void;
  dismissToast: (id: string) => void;
  resetAll: () => void;
  addDocuments: (docs: InvoiceDocument[]) => void;
  startDemo: () => void;
  stepDemo: () => void;
  finishDemo: () => void;
  resetDemo: () => void;
  stats: () => Stats;
}

const StoreContext = createContext<StoreValue | null>(null);

let toastSeq = 0;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ documents: state.documents, demo: state.demo }),
      );
    } catch {
      // stockage indisponible : l'application reste fonctionnelle en mémoire
    }
  }, [state.documents, state.demo]);

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );

  const notify = useCallback((kind: Toast['kind'], message: string) => {
    toastSeq += 1;
    const id = `toast-${toastSeq}`;
    dispatch({ type: 'TOAST', toast: { id, kind, message } });
    const timer = window.setTimeout(() => dispatch({ type: 'DISMISS_TOAST', id }), 4200);
    timers.current.push(timer);
  }, []);

  const dismissToast = useCallback((id: string) => {
    dispatch({ type: 'DISMISS_TOAST', id });
  }, []);

  const addDocuments = useCallback((docs: InvoiceDocument[]) => {
    dispatch({ type: 'ADD_DOCUMENTS', documents: docs });
  }, []);

  const value = useMemo<StoreValue>(() => {
    return {
      documents: state.documents,
      allIssues: state.allIssues,
      issuesFor: (id: string) => state.allIssues.get(id) ?? [],
      updateDocument: (id: string, patch: Partial<InvoiceDocument>) => {
        dispatch({ type: 'UPDATE_DOCUMENT', id, patch });
      },
      setStatus: (id: string, status: InvoiceDocument['status']) => {
        dispatch({ type: 'SET_STATUS', id, status });
      },
      validateMany: (ids: string[]) => {
        dispatch({ type: 'VALIDATE_MANY', ids });
      },
      demo: state.demo,
      toasts: state.toasts,
      notify,
      dismissToast,
      resetAll: () => {
        dispatch({ type: 'RESET_ALL' });
        notify('info', 'Données de démonstration réinitialisées.');
      },
      addDocuments,
      startDemo: () => dispatch({ type: 'START_DEMO' }),
      stepDemo: () => dispatch({ type: 'STEP_DEMO' }),
      finishDemo: () => dispatch({ type: 'FINISH_DEMO' }),
      resetDemo: () => dispatch({ type: 'RESET_DEMO' }),
      stats: () => computeStats(state.documents, state.allIssues) as Stats,
    };
  }, [state.documents, state.allIssues, state.demo, state.toasts, notify, dismissToast, addDocuments]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
