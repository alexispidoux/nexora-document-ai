import type { Page } from '../types';
import { useStore } from '../store/store';
import { Card, StatCard } from '../components/ui';
import { DocumentTable } from '../components/DocumentTable';
import { ActivityChart } from '../components/ActivityChart';
import {
  IconUpload, IconPlay, IconAlert, IconClock, IconEuro, IconFile, IconCheck, IconChevronRight,
} from '../components/icons';
import { formatCurrency } from '../lib/format';

interface Props {
  go: (page: Page, id?: string) => void;
}

export function Dashboard({ go }: Props) {
  const { documents, stats: getStats, issuesFor } = useStore();
  const stats = getStats();
  const recent = [...documents]
    .sort((a, b) => b.importedAt.localeCompare(a.importedAt))
    .slice(0, 6);
  const alerts = documents
    .filter((doc) => issuesFor(doc.id).length > 0)
    .sort((a, b) => {
      const order = { pending: 0, review: 1, validated: 2 };
      return order[a.status] - order[b.status];
    })
    .slice(0, 5);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Démonstrateur</span>
          <h1>Tableau de bord · NEXORA Document AI</h1>
          <p className="page-sub">Traitement et suivi des factures et bons de commande — données fictives.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn--ghost" onClick={() => go('import')}>
            <IconUpload width={15} height={15} /> Importer
          </button>
          <button type="button" className="btn btn--primary" onClick={() => go('demo')}>
            <IconPlay width={15} height={15} /> Démo 90 s
          </button>
        </div>
      </header>

      <div className="kpi-grid">
        <StatCard
          label="Documents"
          value={stats.total}
          hint={`${stats.pending} en attente · ${stats.validated} validés`}
          icon={<IconFile width={14} height={14} />}
        />
        <StatCard
          label="En attente"
          value={stats.pending}
          hint="À vérifier manuellement"
          tone="warn"
          icon={<IconClock width={14} height={14} />}
        />
        <StatCard
          label="Validés"
          value={stats.validated}
          hint="Déjà approuvés"
          tone="success"
          icon={<IconCheck width={14} height={14} />}
        />
        <StatCard
          label="Anomalies"
          value={stats.anomalies}
          hint="Documents avec alertes"
          tone="danger"
          icon={<IconAlert width={14} height={14} />}
        />
        <StatCard
          label="Montant total TTC"
          value={formatCurrency(stats.totalAmount)}
          hint={`Validés : ${formatCurrency(stats.validatedAmount)}`}
          tone="navy"
          icon={<IconEuro width={14} height={14} />}
        />
      </div>

      <div className="dash-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 13, minWidth: 0 }}>
          <Card title="Activité de traitement" subtitle="Documents importés par jour, sur les 14 derniers jours d'activité">
            <ActivityChart documents={documents} />
          </Card>

          <Card title="Documents récemment importés" subtitle="Cliquez sur une ligne pour ouvrir la fiche" flush>
            <DocumentTable
              documents={recent}
              onOpen={(id) => go('document', id)}
              issuesFor={(doc) => issuesFor(doc.id)}
            />
          </Card>
        </div>

        <div className="dash-side">
          <Card title="Répartition par statut" subtitle="Sur l'ensemble du portefeuille">
            <div className="status-split">
              <div className="status-line--pending">
                <div className="status-line-head">
                  <span className="cell-strong">En attente</span>
                  <span className="status-line-count">{stats.pending}</span>
                </div>
                <div className="status-bar">
                  <span style={{ width: `${stats.total ? (stats.pending / stats.total) * 100 : 0}%` }} />
                </div>
              </div>
              <div className="status-line--review">
                <div className="status-line-head">
                  <span className="cell-strong">À vérifier</span>
                  <span className="status-line-count">{stats.reviewed}</span>
                </div>
                <div className="status-bar">
                  <span style={{ width: `${stats.total ? (stats.reviewed / stats.total) * 100 : 0}%` }} />
                </div>
              </div>
              <div className="status-line--validated">
                <div className="status-line-head">
                  <span className="cell-strong">Validés</span>
                  <span className="status-line-count">{stats.validated}</span>
                </div>
                <div className="status-bar">
                  <span style={{ width: `${stats.total ? (stats.validated / stats.total) * 100 : 0}%` }} />
                </div>
              </div>
            </div>
            <div className="mini-metrics">
              <div>
                <span className="mini-label">Confiance moyenne</span>
                <span className="mini-value">{Math.round(stats.avgConfidence * 100)} %</span>
              </div>
              <div>
                <span className="mini-label">Alertes ouvertes</span>
                <span className={`mini-value${stats.anomalies > 0 ? ' mini-value--warn' : ''}`}>{stats.anomalies}</span>
              </div>
              <div>
                <span className="mini-label">Doublons potentiels</span>
                <span className="mini-value">{stats.duplicates}</span>
              </div>
            </div>
          </Card>

          <Card title="Alertes à traiter" subtitle="Contrôles automatiques en échec">
            {alerts.length === 0 ? (
              <p className="muted-note">Aucune alerte : tous les documents sont conformes.</p>
            ) : (
              <div className="priority-list">
                {alerts.map((doc) => (
                  <button key={doc.id} type="button" onClick={() => go('document', doc.id)}>
                    <span className="priority-icon">
                      <IconAlert width={13} height={13} />
                    </span>
                    <span className="priority-text">
                      <strong>{doc.supplier || 'Fournisseur non identifié'}</strong>
                      <small>
                        {doc.invoiceNumber || 'N° manquant'} · {issuesFor(doc.id).length} alerte(s)
                      </small>
                    </span>
                    <span className="priority-amount">{formatCurrency(doc.amountTTC)}</span>
                    <IconChevronRight width={14} height={14} />
                  </button>
                ))}
              </div>
            )}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => go('documents')}>
              Voir tous les documents
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
}
