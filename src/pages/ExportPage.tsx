import { useMemo, useState } from 'react';
import type { Page } from '../types';
import { useStore } from '../store/store';
import { computeStats } from '../lib/stats';
import { IconCheck, IconDownload, IconFile, IconShield } from '../components/icons';
import { exportCsv, exportExcel, exportPdfReport } from '../lib/exporters';
import { formatCurrency, formatDateTime, todayISO } from '../lib/format';

export function ExportPage({ go }: { go: (page: Page, documentId?: string) => void }) {
  const { documents, allIssues, notify } = useStore();
  const [lastExport, setLastExport] = useState<{ format: string; count: number; at: string } | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const stats = useMemo(() => computeStats(documents, allIssues), [documents, allIssues]);
  const scope = useMemo(
    () => [...documents].sort((a, b) => a.importedAt.localeCompare(b.importedAt)),
    [documents],
  );

  const amount = scope.reduce((sum, doc) => sum + (doc.amountTTC ?? 0), 0);
  const anomalies = scope.filter((doc) => (allIssues.get(doc.id)?.length ?? 0) > 0).length;

  const done = (format: string) => {
    setLastExport({ format, count: scope.length, at: new Date().toISOString() });
    notify('success', `Export ${format} généré pour ${scope.length} document(s).`);
  };

  const handleCsv = () => {
    if (scope.length === 0) {
      notify('error', 'Aucun document à exporter.');
      return;
    }
    try {
      exportCsv(scope, allIssues);
      done('CSV');
    } catch {
      notify('error', 'L’export CSV a échoué. Réessayez.');
    }
  };

  const handleExcel = async () => {
    if (scope.length === 0) {
      notify('error', 'Aucun document à exporter.');
      return;
    }
    setPending('Excel');
    try {
      await exportExcel(scope, allIssues);
      done('Excel');
    } catch {
      notify('error', 'La génération du classeur Excel a échoué.');
    } finally {
      setPending(null);
    }
  };

  const handlePdf = () => {
    if (scope.length === 0) {
      notify('error', 'Aucun document à exporter.');
      return;
    }
    try {
      exportPdfReport(scope, allIssues, {
        total: scope.length,
        validated: scope.filter((d) => d.status === 'validated').length,
        review: scope.filter((d) => d.status === 'review').length,
        anomalies,
        totalAmount: amount,
      });
      done('PDF');
    } catch {
      notify('error', 'La génération du rapport PDF a échoué.');
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Exports</span>
          <h1>Exporter les documents</h1>
          <p className="page-sub">
            Formats ouverts et portables pour la direction administrative et le contrôle de gestion.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn--ghost" onClick={() => go('documents')}>
            Voir les documents
          </button>
        </div>
      </header>

      <div className="export-summary">
        <div className="export-summary-item">
          <span>Documents à exporter</span>
          <strong>{scope.length}</strong>
        </div>
        <div className="export-summary-item">
          <span>Montant total TTC</span>
          <strong>{formatCurrency(amount)}</strong>
        </div>
        <div className="export-summary-item">
          <span>Documents validés</span>
          <strong>{stats.validated}</strong>
        </div>
        <div className="export-summary-item">
          <span>Documents avec anomalies</span>
          <strong>{anomalies}</strong>
        </div>
      </div>

      {lastExport && (
        <div className="export-done">
          <IconCheck width={16} height={16} />
          <span>
            Export {lastExport.format} terminé · {lastExport.count} document(s) ·{' '}
            {formatDateTime(lastExport.at)}
          </span>
        </div>
      )}

      <div className="export-grid">
        <div className="card export-card">
          <div className="card-body">
            <span className="export-icon export-icon--green">
              <IconFile width={19} height={19} />
            </span>
            <h3>CSV</h3>
            <p>Tableur universel, séparateur point-virgule, encodage UTF-8 avec BOM.</p>
            <ul className="export-list">
              <li>13 colonnes : fournisseur, n° facture, dates, HT, TVA, TTC, statut…</li>
              <li>Nombre d’anomalies et origine des données inclus</li>
              <li>Ouvrable directement dans Excel ou LibreOffice</li>
            </ul>
            <button type="button" className="btn btn--primary btn--block" onClick={handleCsv}>
              <IconDownload width={15} height={15} /> Exporter en CSV
            </button>
          </div>
        </div>

        <div className="card export-card">
          <div className="card-body">
            <span className="export-icon export-icon--blue">
              <IconFile width={19} height={19} />
            </span>
            <h3>Excel (.xlsx)</h3>
            <p>Classeur mis en forme avec en-têtes et montants numériques alignés.</p>
            <ul className="export-list">
              <li>En-tête bleu nuit, colonnes ajustées</li>
              <li>Montants au format numérique #,##0.00</li>
              <li>Prêt pour un tableau croisé dynamique</li>
            </ul>
            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={() => void handleExcel()}
              disabled={pending !== null}
            >
              <IconDownload width={15} height={15} />{' '}
              {pending === 'Excel' ? 'Génération en cours…' : 'Exporter en Excel'}
            </button>
          </div>
        </div>

        <div className="card export-card">
          <div className="card-body">
            <span className="export-icon export-icon--navy">
              <IconFile width={19} height={19} />
            </span>
            <h3>Rapport PDF</h3>
            <p>Synthèse de direction avec indicateurs, tableau et alertes par document.</p>
            <ul className="export-list">
              <li>Indicateurs : documents, validés, anomalies, montant TTC</li>
              <li>Tableau paginé avec statut et bon de commande</li>
              <li>Mention légale : données fictives de démonstration</li>
            </ul>
            <button type="button" className="btn btn--primary btn--block" onClick={handlePdf}>
              <IconDownload width={15} height={15} /> Exporter en PDF
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">Aperçu du rapport</h3>
            <div className="card-sub">Extrait des 5 premiers documents, triés par date d’import</div>
          </div>
          <div className="card-action">
            <span className="pill">
              <span className="version-dot" /> {todayISO()}
            </span>
          </div>
        </div>
        <div className="card-body">
          <div className="export-preview">
            <div className="export-preview-head">
              <span>NEXORA Document AI — Démonstrateur commercial</span>
              <span>
                {scope.length} document(s) · {formatCurrency(amount)} TTC
              </span>
            </div>
            <div className="table-wrap">
              <table className="table table--compact">
                <thead>
                  <tr>
                    <th>Fournisseur</th>
                    <th>N° facture</th>
                    <th>Importé le</th>
                    <th className="cell-num">TTC</th>
                    <th>Statut</th>
                    <th className="cell-num">Alertes</th>
                  </tr>
                </thead>
                <tbody>
                  {scope.slice(0, 5).map((doc) => {
                    const count = allIssues.get(doc.id)?.length ?? 0;
                    return (
                      <tr key={doc.id} className="row-clickable" onClick={() => go('document', doc.id)}>
                        <td className="cell-strong">{doc.supplier || '—'}</td>
                        <td className="mono">{doc.invoiceNumber || '—'}</td>
                        <td>{formatDateTime(doc.importedAt)}</td>
                        <td className="cell-num">{formatCurrency(doc.amountTTC)}</td>
                        <td>
                          <span className={`badge badge--${doc.status}`}>
                            <span className="badge-dot" />
                            {doc.status === 'validated' ? 'Validé' : doc.status === 'review' ? 'À vérifier' : 'En attente'}
                          </span>
                        </td>
                        <td className="cell-num">
                          {count === 0 ? <span className="cell-missing">—</span> : count}
                        </td>
                      </tr>
                    );
                  })}
                  {scope.length === 0 && (
                    <tr>
                      <td colSpan={6} className="cell-missing">
                        Aucun document à afficher.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {scope.length > 5 && (
              <div className="export-chips">
                <span className="export-chip">+ {scope.length - 5} autres documents</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="footnote footnote--legal">
        <IconShield width={13} height={13} />
        <span>
          Documents fictifs de démonstration. Pas de valeur comptable. Non destiné à une utilisation
          fiscale ou comptable. Les exports sont générés localement dans le navigateur.
        </span>
      </div>
    </div>
  );
}
