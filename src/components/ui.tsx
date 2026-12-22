import type { ReactNode } from 'react';
import type { DocStatus, ExtractionMethod, Issue } from '../types';
import { STATUS_LABELS } from '../lib/format';
import { IconAlert, IconCheck, IconClock, IconCopy, IconClose } from './icons';
import { useStore } from '../store/store';

export function Card({
  title,
  subtitle,
  action,
  children,
  className,
  flush = false,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <div className={'card' + (className ? ` ${className}` : '')}>
      {(title || subtitle || action) && (
        <div className="card-head">
          <div>
            {title && <h3 className="card-title">{title}</h3>}
            {subtitle && <div className="card-sub">{subtitle}</div>}
          </div>
          {action && <div className="card-action">{action}</div>}
        </div>
      )}
      <div className={'card-body' + (flush ? ' card-body--flush' : '')}>{children}</div>
    </div>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const pct = Math.min(100, Math.max(0, value * 100));
  return (
    <div className={'progress' + (className ? ` ${className}` : '')}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function StatusBadge({ status, annotate = true }: { status: DocStatus; annotate?: boolean }) {
  return (
    <span className={`badge badge--${status}`}>
      <span className="badge-dot" />
      {annotate ? STATUS_LABELS[status] : null}
    </span>
  );
}

const METHOD_META: Record<ExtractionMethod, { label: string; hint: string }> = {
  'pdf-text': {
    label: 'Extraction PDF locale',
    hint: 'Champs lus dans le texte natif du PDF, puis contrôlés par des règles.',
  },
  demo: {
    label: 'Données de démonstration',
    hint: 'Document fictif préchargé : ces montants ne sont pas issus d’une extraction.',
  },
  manual: {
    label: 'Import CSV',
    hint: 'Champs issus d’un fichier CSV importé, puis contrôlés par des règles.',
  },
};

export function MethodTag({ method }: { method: ExtractionMethod }) {
  return (
    <span className={`method method--${method}`} title={METHOD_META[method].hint}>
      {method === 'demo' ? <IconCopy width={12} height={12} /> : null}
      {METHOD_META[method].label}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: 'default' | 'warn' | 'success' | 'navy' | 'danger';
  icon?: ReactNode;
}) {
  return (
    <div className={`kpi${tone !== 'default' ? ` kpi--${tone}` : ''}`}>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {icon && <span className="kpi-icon">{icon}</span>}
      </div>
      <div className="kpi-value">{value}</div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.kind}`}>
          <span className="toast-icon">
            {toast.kind === 'success' ? (
              <IconCheck width={13} height={13} />
            ) : toast.kind === 'error' ? (
              <IconAlert width={13} height={13} />
            ) : (
              <IconClock width={13} height={13} />
            )}
          </span>
          <span>{toast.message}</span>
          <button type="button" className="toast-close" onClick={() => dismissToast(toast.id)} aria-label="Fermer">
            <IconClose width={12} height={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function IssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) {
    return (
      <div className="issues issues--clean">
        <span className="issue-icon issue-icon--ok">
          <IconCheck width={14} height={14} />
        </span>
        <span>Aucun contrôle en échec sur ce document.</span>
      </div>
    );
  }
  return (
    <ul className="issues">
      {issues.map((issue) => (
        <li key={issue.code} className={`issue issue--${issue.severity}`}>
          <span className="issue-icon">
            <IconAlert width={14} height={14} />
          </span>
          <div>
            <span className="issue-msg">{issue.message}</span>
            <span className="issue-sev">{issue.severity === 'error' ? 'Bloquant' : 'Avertissement'}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <IconClose width={14} height={14} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-mark">
        <IconCheck width={20} height={20} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
