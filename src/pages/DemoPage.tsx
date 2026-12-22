import { useEffect, useMemo, useRef, useState } from 'react';
import type { Page } from '../types';
import { useStore } from '../store/store';
import { Card, ProgressBar, StatusBadge } from '../components/ui';
import {
  IconAlert,
  IconArrowLeft,
  IconCheck,
  IconClock,
  IconDownload,
  IconPlay,
  IconRefresh,
  IconShield,
} from '../components/icons';
import { formatCurrency } from '../lib/format';
import { exportCsv, exportPdfReport } from '../lib/exporters';
import { hasBlockingIssue } from '../lib/validation';
import { DEMO_NUMBERS } from '../lib/demoData';

const STEPS = [
  {
    title: 'Importer 3 factures fictives',
    description: 'Trois PDF de démonstration pré-remplis entrent dans la file de traitement.',
  },
  {
    title: 'Lancer les contrôles automatiques',
    description: 'Le moteur vérifie complétude, cohérence arithmétique, échéances et doublons.',
  },
  {
    title: 'Lire les données extraites',
    description: 'Champs normalisés, provenance affichée et alertes positionnées.',
  },
  {
    title: 'Traiter l’anomalie et valider',
    description: 'Deux factures conformes sont validées, la troisième reste à vérifier.',
  },
  {
    title: 'Exporter les résultats',
    description: 'CSV exploitable et rapport PDF de synthèse pour la direction.',
  },
];

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${`${m}`.padStart(2, '0')}:${`${s}`.padStart(2, '0')}`;
}

export function DemoPage({ go }: { go: (page: Page, documentId?: string) => void }) {
  const {
    documents,
    allIssues,
    demo,
    startDemo,
    stepDemo,
    finishDemo,
    resetDemo,
    validateMany,
    setStatus,
    notify,
  } = useStore();
  const [analyzing, setAnalyzing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!demo.started || demo.finished || !demo.startedAt) {
      return;
    }
    const start = new Date(demo.startedAt).getTime();
    const tick = () => setElapsed(Math.max(0, Math.round((Date.now() - start) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [demo.started, demo.finished, demo.startedAt]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const demoDocs = useMemo(
    () =>
      documents
        .filter((doc) => doc.method === 'demo' && DEMO_NUMBERS.includes(doc.invoiceNumber))
        .sort((a, b) => DEMO_NUMBERS.indexOf(a.invoiceNumber) - DEMO_NUMBERS.indexOf(b.invoiceNumber)),
    [documents],
  );

  const conforming = demoDocs.filter((doc) => !hasBlockingIssue(allIssues.get(doc.id) ?? []));
  const anomalyDocs = demoDocs.filter((doc) => (allIssues.get(doc.id) ?? []).length > 0);
  const mainAnomaly = anomalyDocs.find((doc) => hasBlockingIssue(allIssues.get(doc.id) ?? [])) ?? anomalyDocs[0];
  const totalAmount = demoDocs.reduce((sum, doc) => sum + (doc.amountTTC ?? 0), 0);
  const anomalyCount = anomalyDocs.length;

  const currentIndex = demo.finished ? STEPS.length : demo.started ? Math.min(demo.step, STEPS.length - 1) : 0;
  const currentStep = STEPS[Math.min(currentIndex, STEPS.length - 1)];
  const progress = demo.finished ? 1 : demo.started ? Math.min(1, demo.step / 4) : 0;
  const stateLabel = demo.finished ? 'Terminé' : demo.started ? 'En cours' : 'Prêt';

  const handleStart = () => {
    setAnalyzing(false);
    setElapsed(0);
    startDemo();
    notify('info', '3 factures fictives importées. Lancez les contrôles automatiques.');
  };

  const handleAnalyze = () => {
    if (analyzing) return;
    setAnalyzing(true);
    timerRef.current = window.setTimeout(() => {
      setAnalyzing(false);
      stepDemo();
      notify('info', `${demoDocs.length} document(s) analysé(s) : ${anomalyCount} anomalie(s) détectée(s).`);
    }, 1200);
  };

  const handleValidate = () => {
    const ids = conforming.map((doc) => doc.id);
    if (ids.length === 0) {
      notify('error', 'Aucune facture conforme à valider.');
      return;
    }
    validateMany(ids);
    for (const doc of demoDocs) {
      if (!ids.includes(doc.id)) setStatus(doc.id, 'review');
    }
    stepDemo();
    notify('success', `${ids.length} facture(s) conforme(s) validée(s). La troisième reste à vérifier.`);
  };

  const handleFinish = () => {
    finishDemo();
    notify('success', 'Scénario terminé. Exportez vos résultats ci-dessous.');
  };

  const handleRestart = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setAnalyzing(false);
    setElapsed(0);
    resetDemo();
    notify('info', 'Scénario réinitialisé.');
  };

  const exportData = demoDocs.length > 0 ? demoDocs : documents;

  const handleExportCsv = () => {
    exportCsv(exportData, allIssues);
    notify('success', 'Export CSV téléchargé.');
  };

  const handleExportPdf = () => {
    const data = exportData;
    exportPdfReport(data, allIssues, {
      total: data.length,
      validated: data.filter((d) => d.status === 'validated').length,
      review: data.filter((d) => d.status === 'review').length,
      anomalies: data.filter((d) => (allIssues.get(d.id) ?? []).length > 0).length,
      totalAmount: data.reduce((sum, doc) => sum + (doc.amountTTC ?? 0), 0),
    });
    notify('success', 'Rapport PDF téléchargé.');
  };

  const renderDocList = () => (
    <div className="demo-doclist">
      {demoDocs.map((doc) => {
        const count = allIssues.get(doc.id)?.length ?? 0;
        return (
          <div key={doc.id} className="demo-doc-row">
            <StatusBadge status={doc.status} />
            <span>
              <strong>{doc.supplier}</strong>
              <small>
                {doc.fileName} · {doc.invoiceNumber}
              </small>
            </span>
            {count > 0 ? (
              <span className="head-alert">
                <IconAlert width={12} height={12} /> {count} alerte(s)
              </span>
            ) : (
              <span className="head-ok">
                <IconCheck width={12} height={12} /> Conforme
              </span>
            )}
            <strong>{formatCurrency(doc.amountTTC)}</strong>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Démonstration</span>
          <h1>Scénario guidé 90 s</h1>
          <p className="page-sub">
            Importez, contrôlez, corrigez et exportez — de bout en bout, sans préparation.
          </p>
        </div>
      </header>

      <div className="demo-strip">
        <div className="demo-strip-item">
          <span className="demo-strip-label">Temps écoulé</span>
          <span className="demo-timer">
            <IconClock width={13} height={13} /> {formatElapsed(elapsed)}
          </span>
        </div>
        <div className="demo-strip-progress">
          <div className="demo-strip-head">
            <span>
              Étape {demo.finished ? STEPS.length : currentIndex + 1} sur {STEPS.length} — {currentStep.title}
            </span>
            <span>{Math.round(progress * 100)} %</span>
          </div>
          <ProgressBar value={progress} className={demo.finished ? 'progress--green' : undefined} />
        </div>
        <div className="demo-strip-item demo-strip-item--right">
          <span className="demo-strip-label">État</span>
          <span
            className={`demo-state${demo.finished ? ' demo-state--done' : demo.started ? ' demo-state--live' : ''}`}
          >
            {stateLabel}
          </span>
        </div>
      </div>

      <div className="demo-grid">
        <div className="stepper" aria-label="Étapes du scénario">
          {STEPS.map((step, index) => {
            const done = index < currentIndex || demo.finished;
            const current = !demo.finished && index === currentIndex;
            return (
              <div key={step.title} className={`step${done ? ' step--done' : ''}${current ? ' step--current' : ''}`}>
                <span className="step-num">{done ? <IconCheck width={12} height={12} /> : index + 1}</span>
                <div className="step-body">
                  <strong>{step.title}</strong>
                  <p>{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="demo-panel">
          {demo.finished ? (
            <Card title="Scénario terminé" subtitle="Les 5 étapes ont été réalisées">
              <div className="demo-finish">
                <div className="demo-finish-head">
                  <span className="demo-finish-icon">
                    <IconCheck width={16} height={16} />
                  </span>
                  <div>
                    <strong>Démo terminée avec succès</strong>
                    <p>
                      {formatCurrency(totalAmount)} de factures traitées · {conforming.length} validées ·{' '}
                      {anomalyCount} anomalie(s) détectée(s)
                    </p>
                  </div>
                </div>
                <div className="demo-results">
                  <div className="demo-result">
                    <span className="demo-result-label">Documents traités</span>
                    <strong>{demoDocs.length}</strong>
                  </div>
                  <div className="demo-result">
                    <span className="demo-result-label">Validés</span>
                    <strong>{demoDocs.filter((doc) => doc.status === 'validated').length}</strong>
                  </div>
                  <div className="demo-result demo-result--alert">
                    <span className="demo-result-label">Anomalies</span>
                    <strong>{anomalyCount}</strong>
                  </div>
                </div>
                <div className="demo-export-actions">
                  <button type="button" className="btn btn--primary" onClick={handleExportCsv}>
                    <IconDownload width={15} height={15} /> Exporter CSV
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={handleExportPdf}>
                    <IconDownload width={15} height={15} /> Rapport PDF
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => go('dashboard')}>
                    Voir le tableau de bord
                  </button>
                </div>
                <div className="demo-finish-actions">
                  <button type="button" className="btn btn--ghost" onClick={handleRestart}>
                    <IconRefresh width={14} height={14} /> Recommencer
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => go('document', mainAnomaly ? mainAnomaly.id : demoDocs[0]?.id)}
                  >
                    Ouvrir la fiche du document à vérifier
                  </button>
                </div>
              </div>
            </Card>
          ) : !demo.started ? (
            <Card title="Le scénario en 5 étapes" subtitle="Suivez le fil du traitement documentaire">
              <div className="demo-action">
                <div className="demo-intro">
                  <span className="demo-intro-icon">
                    <IconPlay width={15} height={15} />
                  </span>
                  <span>
                    Trois factures fictives vont être importées, contrôlées, puis validées. Une facture
                    contient une anomalie volontaire (incohérence HT + TVA ≠ TTC) : elle restera à vérifier.
                  </span>
                </div>
                <ul className="demo-points">
                  <li>
                    <IconCheck width={14} height={14} /> Traitement local dans le navigateur, sans serveur
                  </li>
                  <li>
                    <IconCheck width={14} height={14} /> Aucune IA générative : règles déterministes
                  </li>
                  <li>
                    <IconCheck width={14} height={14} /> Exports CSV et rapport PDF téléchargeables
                  </li>
                </ul>
                <button type="button" className="btn btn--primary" onClick={handleStart}>
                  <IconPlay width={15} height={15} /> Démarrer la démo
                </button>
              </div>
            </Card>
          ) : demo.step <= 1 ? (
            <Card
              title="Étape 1 · Import des factures fictives"
              subtitle="3 documents ajoutés à la file de traitement"
              action={
                <button type="button" className="btn btn--ghost btn--sm" onClick={handleRestart}>
                  <IconRefresh width={13} height={13} /> Recommencer
                </button>
              }
            >
              <div className="demo-action">
                {renderDocList()}
                {analyzing ? (
                  <div className="demo-analyzing">
                    <ProgressBar value={1} />
                    <span>Analyse des champs et application des contrôles…</span>
                  </div>
                ) : (
                  <button type="button" className="btn btn--primary" onClick={handleAnalyze}>
                    <IconShield width={15} height={15} /> Lancer les contrôles automatiques
                  </button>
                )}
              </div>
            </Card>
          ) : demo.step === 2 ? (
            <Card
              title="Étape 2 · Contrôles automatiques"
              subtitle="Complétude, cohérence arithmétique, échéances, doublons"
              action={
                <button type="button" className="btn btn--ghost btn--sm" onClick={handleRestart}>
                  <IconRefresh width={13} height={13} /> Recommencer
                </button>
              }
            >
              <div className="demo-action">
                <div className="demo-results">
                  <div className="demo-result">
                    <span className="demo-result-label">Documents analysés</span>
                    <strong>{demoDocs.length}</strong>
                  </div>
                  <div className="demo-result">
                    <span className="demo-result-label">Factures conformes</span>
                    <strong>{conforming.length}</strong>
                  </div>
                  <div className="demo-result demo-result--alert">
                    <span className="demo-result-label">Autre à vérifier</span>
                    <strong>{demoDocs.length - conforming.length}</strong>
                  </div>
                </div>
                <p className="demo-lead">
                  Les contrôles ont relevé des alertes sur {anomalyDocs.length} document(s).{' '}
                  {conforming.length} facture(s) ne présentent aucun contrôle bloquant et peuvent être
                  validées ; {demoDocs.length - conforming.length} document(s) restent à vérifier.
                </p>
                {renderDocList()}
                <button type="button" className="btn btn--primary" onClick={handleValidate}>
                  <IconCheck width={15} height={15} /> Valider les {conforming.length} factures conformes
                </button>
              </div>
            </Card>
          ) : demo.step === 3 ? (
            <Card
              title="Étape 3 · Données extraites et anomalie"
              subtitle="Les factures conformes sont validées ; l’anomalie est documentée"
              action={
                <button type="button" className="btn btn--ghost btn--sm" onClick={handleRestart}>
                  <IconRefresh width={13} height={13} /> Recommencer
                </button>
              }
            >
              <div className="demo-action">
                {renderDocList()}
                {mainAnomaly && (
                  <div className="demo-anomaly">
                    <span className="demo-anomaly-icon">
                      <IconAlert width={14} height={14} />
                    </span>
                    <div>
                      <strong>
                        {mainAnomaly.supplier} · {mainAnomaly.invoiceNumber}
                      </strong>
                      <ul className="demo-anomaly-list">
                        {(allIssues.get(mainAnomaly.id) ?? []).map((issue) => (
                          <li key={issue.code}>{issue.message}</li>
                        ))}
                      </ul>
                      <p>
                        Cette facture reste au statut « à vérifier ». Ouvrez sa fiche pour corriger les
                        montants ou contrôler le doublon.
                      </p>
                    </div>
                  </div>
                )}
                <div className="demo-export-actions">
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => go('document', mainAnomaly ? mainAnomaly.id : demoDocs[0]?.id)}
                  >
                    <IconArrowLeft width={14} height={14} /> Ouvrir la fiche à vérifier
                  </button>
                  <button type="button" className="btn btn--primary" onClick={handleFinish}>
                    <IconCheck width={15} height={15} /> Terminer le scénario
                  </button>
                </div>
              </div>
            </Card>
          ) : (
            <Card title="Étape 5 · Export des résultats" subtitle="CSV et PDF de synthèse">
              <div className="demo-action">
                <p className="demo-lead">
                  Exportez les documents du scénario pour illustrer la restitution vers la direction.
                </p>
                <div className="demo-export-actions">
                  <button type="button" className="btn btn--primary" onClick={handleExportCsv}>
                    <IconDownload width={15} height={15} /> Exporter CSV
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={handleExportPdf}>
                    <IconDownload width={15} height={15} /> Rapport PDF
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={handleRestart}>
                    <IconRefresh width={14} height={14} /> Recommencer
                  </button>
                </div>
              </div>
            </Card>
          )}

          <div className="demo-disclaimer">
            <IconShield width={13} height={13} />
            Démonstrateur commercial : documents fictifs, aucun modèle d’IA générative, aucune écriture
            comptable. Non destiné à un usage en production.
          </div>
        </div>
      </div>
    </div>
  );
}
