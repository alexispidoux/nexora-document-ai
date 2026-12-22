import { useMemo, useState } from 'react';
import type { Page } from '../types';
import { useStore } from '../store/store';
import { computeStats } from '../lib/stats';
import { DocumentTable } from '../components/DocumentTable';
import { Card } from '../components/ui';
import { IconCheck, IconSearch, IconUpload } from '../components/icons';
import { formatCurrency } from '../lib/format';

type Filter = 'all' | 'pending' | 'review' | 'validated' | 'issues';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tous' },
  { key: 'pending', label: 'En attente' },
  { key: 'review', label: 'À vérifier' },
  { key: 'validated', label: 'Validés' },
  { key: 'issues', label: 'Avec alertes' },
];

export function DocumentsPage({ go }: { go: (page: Page, documentId?: string) => void }) {
  const { documents, allIssues, validateMany, notify } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);

  const counts = useMemo(() => {
    const stats = computeStats(documents, allIssues);
    return {
      all: documents.length,
      pending: stats.pending,
      review: stats.reviewed,
      validated: stats.validated,
      issues: documents.filter((d) => (allIssues.get(d.id)?.length ?? 0) > 0).length,
    } satisfies Record<Filter, number>;
  }, [documents, allIssues]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents
      .filter((doc) => {
        if (filter === 'issues') {
          if ((allIssues.get(doc.id)?.length ?? 0) === 0) return false;
        } else if (filter !== 'all' && doc.status !== filter) {
          return false;
        }
        if (q) {
          const haystack = [
            doc.supplier,
            doc.invoiceNumber,
            doc.purchaseOrder,
            doc.extractionNote ?? '',
            doc.fileName,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const order = { pending: 0, review: 1, validated: 2 };
        return order[a.status] - order[b.status] || b.importedAt.localeCompare(a.importedAt);
      });
  }, [documents, filter, query, allIssues]);

  const totalAmount = filtered.reduce((sum, doc) => sum + (doc.amountTTC ?? 0), 0);

  const handleBulkValidate = () => {
    const target = documents.filter((doc) => selected.includes(doc.id));
    const eligible = target.filter(
      (doc) => !(allIssues.get(doc.id) ?? []).some((issue) => issue.severity === 'error'),
    );
    if (eligible.length === 0) {
      notify('error', 'Aucun document sélectionné ne peut être validé : des champs manquent.');
      return;
    }
    validateMany(eligible.map((doc) => doc.id));
    const skipped = target.length - eligible.length;
    notify(
      'success',
      `${eligible.length} document(s) validé(s)${skipped > 0 ? ` · ${skipped} ignoré(s) pour contrôles bloquants` : ''}.`,
    );
    setSelected([]);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Documents</span>
          <h1>Documents traités</h1>
          <p className="page-sub">
            {filtered.length} document(s) affiché(s) · {formatCurrency(totalAmount)} de TTC
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn--ghost" onClick={() => go('import')}>
            <IconUpload width={15} height={15} /> Importer
          </button>
        </div>
      </header>

      {selected.length > 0 && (
        <div className="bulk-bar">
          <span>
            <strong>{selected.length}</strong> document(s) sélectionné(s)
          </span>
          <div className="bulk-actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSelected([])}>
              Tout désélectionner
            </button>
            <button type="button" className="btn btn--primary btn--sm" onClick={handleBulkValidate}>
              <IconCheck width={13} height={13} /> Valider la sélection
            </button>
          </div>
        </div>
      )}

      <div className="filter-bar">
        <div className="tabs" role="tablist" aria-label="Filtres par statut">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={`tab${filter === f.key ? ' tab--active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
              <span className="tab-count">{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <div className="search">
          <IconSearch width={14} height={14} />
          <input
            type="search"
            placeholder="Rechercher un fournisseur, un n° de facture…"
            aria-label="Rechercher un document"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      <Card flush>
        <DocumentTable
          documents={filtered}
          onOpen={(id) => go('document', id)}
          issuesFor={(doc) => allIssues.get(doc.id) ?? []}
          selectable
          selected={selected}
          onToggle={(id) =>
            setSelected((current) =>
              current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
            )
          }
          emptyLabel={
            query.trim() !== ''
              ? 'Aucun document ne correspond à cette recherche.'
              : 'Aucun document ne correspond à ce filtre.'
          }
        />
      </Card>
    </div>
  );
}
