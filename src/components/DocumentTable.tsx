import type { InvoiceDocument } from '../types';
import { formatDate, formatCurrency } from '../lib/format';
import { MethodTag, StatusBadge } from './ui';
import { IconAlert, IconChevronRight, IconFile } from './icons';

interface Props {
  documents: InvoiceDocument[];
  onOpen: (id: string) => void;
  issuesFor: (doc: InvoiceDocument) => { severity: 'error' | 'warning'; message: string }[];
  selectable?: boolean;
  selected?: string[];
  onToggle?: (id: string) => void;
  emptyLabel?: string;
}

export function DocumentTable({
  documents,
  onOpen,
  issuesFor,
  selectable = false,
  selected = [],
  onToggle,
  emptyLabel = 'Aucun document ne correspond à ce filtre.',
}: Props) {
  if (documents.length === 0) {
    return <div className="table-empty">{emptyLabel}</div>;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {selectable ? <th className="cell-check" aria-label="Sélection" /> : null}
            <th>Document</th>
            <th>Fournisseur</th>
            <th>N° facture</th>
            <th>Échéance</th>
            <th className="cell-num">Montant TTC</th>
            <th>Statut</th>
            <th className="cell-check">Alertes</th>
            <th aria-label="Ouvrir" />
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => {
            const issues = issuesFor(doc);
            const blocking = issues.some((i) => i.severity === 'error');
            return (
              <tr key={doc.id} onClick={() => onOpen(doc.id)} className="row-clickable">
                {selectable ? (
                  <td className="cell-check" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.includes(doc.id)}
                      onChange={() => onToggle?.(doc.id)}
                      aria-label={`Sélectionner ${doc.fileName}`}
                    />
                  </td>
                ) : null}
                <td>
                  <div className="doc-cell">
                    <span className="doc-icon">
                      <IconFile width={15} height={15} />
                    </span>
                    <div className="doc-cell-text">
                      <span className="doc-name">{doc.fileName}</span>
                      <MethodTag method={doc.method} />
                    </div>
                  </div>
                </td>
                <td>
                  <span className="cell-strong">{doc.supplier || <em className="cell-missing">Non identifié</em>}</span>
                </td>
                <td className="mono">{doc.invoiceNumber || <em className="cell-missing">—</em>}</td>
                <td>{formatDate(doc.dueDate)}</td>
                <td className="cell-num">{formatCurrency(doc.amountTTC)}</td>
                <td>
                  <StatusBadge status={doc.status} />
                </td>
                <td className="cell-check">
                  {issues.length === 0 ? (
                    <span className="alert-count alert-count--none">—</span>
                  ) : (
                    <span className={`alert-count ${blocking ? 'alert-count--error' : 'alert-count--warn'}`}>
                      <IconAlert width={12} height={12} />
                      {issues.length}
                    </span>
                  )}
                </td>
                <td className="cell-chevron">
                  <IconChevronRight width={15} height={15} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
