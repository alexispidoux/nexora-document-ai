import { useCallback, useRef, useState } from 'react';
import type { InvoiceDocument, Page } from '../types';
import { useStore } from '../store/store';
import { parseCsv, detectColumns, rowsToInvoiceDocuments } from '../lib/import';
import { parseInvoiceText } from '../lib/parse';
import { extractPdfText, buildSampleInvoicePdf, PdfExtractionError } from '../lib/pdf';
import { Card, StatusBadge } from '../components/ui';
import { IconAlert, IconCheck, IconFile, IconShield, IconUpload } from '../components/icons';
import { formatBytes, formatCurrency } from '../lib/format';

interface Rejected {
  name: string;
  message: string;
}

function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Lecture impossible'));
    reader.readAsText(file);
  });
}

async function fileToDocument(file: File): Promise<InvoiceDocument[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv')) {
    const text = await readTextFile(file);
    const { headers, rows } = parseCsv(text);
    if (headers.length < 2 || rows.length === 0) {
      throw new Error('Fichier CSV vide ou mal formaté.');
    }
    const mapping = detectColumns(headers);
    if (Object.keys(mapping).length === 0) {
      throw new Error('Colonnes non reconnues. Utilisez au moins : fournisseur, n° facture, montants.');
    }
    return rowsToInvoiceDocuments(rows, mapping, file.name).slice(0, 200);
  }

  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const { text, pageCount } = await extractPdfText(file);
    const parsed = parseInvoiceText(text);
    const f = parsed.fields;
    const doc: InvoiceDocument = {
      id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      supplier: f.supplier ?? '',
      invoiceNumber: f.invoiceNumber ?? '',
      issueDate: f.issueDate ?? '',
      dueDate: f.dueDate ?? '',
      amountHT: f.amountHT ?? null,
      vat: f.vat ?? null,
      amountTTC: f.amountTTC ?? null,
      purchaseOrder: f.purchaseOrder ?? '',
      fileName: file.name,
      fileSize: file.size,
      pageCount,
      importedAt: new Date().toISOString(),
      status: 'pending',
      method: 'pdf-text',
      extractionNote: 'Extraction PDF locale',
      coverage: Math.round((parsed.matchedFields.length / 8) * 100) / 100,
    };
    return [doc];
  }

  throw new Error('Format non pris en charge : choisissez un PDF ou un CSV.');
}

export function ImportPage({ go }: { go: (page: Page, id?: string) => void }) {
  const { addDocuments, notify } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [staged, setStaged] = useState<InvoiceDocument[]>([]);
  const [rejected, setRejected] = useState<Rejected[]>([]);
  const [addedCount, setAddedCount] = useState<number | null>(null);

  const handleFiles = useCallback(async (fileList: FileList | File[] | null) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) return;
    setBusy(true);
    setAddedCount(null);
    setRejected([]);
    const nextDocs: InvoiceDocument[] = [];
    const nextRejected: Rejected[] = [];

    for (const file of files) {
      setBusyLabel(`${file.name}`);
      try {
        const docs = await fileToDocument(file);
        nextDocs.push(...docs);
      } catch (error) {
        const message =
          error instanceof PdfExtractionError || error instanceof Error
            ? error.message
            : 'Fichier illisible.';
        nextRejected.push({ name: file.name, message });
      }
    }

    setStaged((current) => [...current, ...nextDocs]);
    setRejected(nextRejected);
    setBusy(false);
    setBusyLabel('');
    if (nextDocs.length > 0) {
      notify('info', `${nextDocs.length} document(s) analysé(s). Vérifiez l'aperçu puis ajoutez-les.`);
    }
    if (nextRejected.length > 0) {
      notify('error', `${nextRejected.length} fichier(s) n'ont pas pu être traités.`);
    }
  }, [notify]);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragOver(false);
      void handleFiles(event.dataTransfer.files);
    },
    [handleFiles],
  );

  const handleSample = useCallback(() => {
    const sample = buildSampleInvoicePdf();
    void handleFiles([sample]);
  }, [handleFiles]);

  const addToWorkspace = useCallback(() => {
    if (staged.length === 0) return;
    addDocuments(staged);
    setAddedCount(staged.length);
    notify('success', `${staged.length} document(s) ajouté(s) à l'espace de travail.`);
    setStaged([]);
  }, [staged, addDocuments, notify]);

  const hasQueue = staged.length > 0 || rejected.length > 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Importer</span>
          <h1>Importer des documents</h1>
          <p className="page-sub">
            Déposez des factures PDF ou un fichier CSV. Le texte est lu localement dans le navigateur, puis
            contrôlé par des règles déterministes. Aucune donnée n'est envoyée à un serveur.
          </p>
        </div>
        {addedCount !== null && (
          <div className="page-actions">
            <button type="button" className="btn btn--primary" onClick={() => go('documents')}>
              <IconCheck width={15} height={15} /> Voir les {addedCount} document(s) ajouté(s)
            </button>
          </div>
        )}
      </header>

      <div className="import-grid">
        <Card title="Déposer un fichier" subtitle="PDF ou CSV · 20 Mo maximum par PDF">
          <div
            className={`dropzone${dragOver ? ' is-over' : ''}${busy ? ' is-busy' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="Déposer un fichier PDF ou CSV"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <div className="dropzone-mark">
              <IconUpload width={22} height={22} />
            </div>
            <h3>{busy ? 'Analyse du document…' : 'Déposez vos fichiers ici'}</h3>
            <p>
              {busy
                ? `${busyLabel} — extraction du texte et détection des champs.`
                : 'Factures PDF avec texte natif, bons de commande ou fichiers CSV (séparateur ; ou ,).'}
            </p>
            <span className="btn btn--primary dropzone-cta">
              <IconUpload width={15} height={15} /> Choisir des fichiers
            </span>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.csv,application/pdf,text/csv"
              multiple
              hidden
              onChange={(event) => {
                void handleFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </div>

          <div className="import-methods">
            <button type="button" className="method-card" onClick={handleSample} disabled={busy}>
              <span className="method-card-icon method-card-icon--blue">
                <IconFile width={15} height={15} />
              </span>
              <span>
                <strong>Facture PDF d'exemple</strong>
                <small>Génère une facture fictive et lance l'extraction réelle du texte.</small>
              </span>
            </button>
            <button type="button" className="method-card" onClick={() => go('demo')}>
              <span className="method-card-icon">
                <IconShield width={15} height={15} />
              </span>
              <span>
                <strong>Scénario guidé</strong>
                <small>Suivre le parcours complet en 5 étapes, sans préparer de fichier.</small>
              </span>
            </button>
          </div>

          <div className="secure-note">
            <IconShield width={14} height={14} />
            <span>
              Traitement 100 % local : le fichier reste dans votre navigateur. Les données sont conservées
              dans le stockage local de ce poste. Démonstrateur non certifié, données fictives.
            </span>
          </div>
        </Card>

        <Card
          title="File de traitement"
          subtitle={
            hasQueue
              ? `${staged.length} document(s) prêt(s) à ajouter`
              : 'Aucun fichier en attente'
          }
        >
          {!hasQueue && (
            <div className="queue-empty">
              <IconUpload width={22} height={22} />
              <span>Les documents analysés apparaîtront ici avant leur ajout à l'espace de travail.</span>
            </div>
          )}

          {staged.length > 0 && (
            <div className="queue">
              {staged.map((doc) => (
                <div key={doc.id} className="queue-item">
                  <div className="queue-row">
                    <span className="queue-icon">
                      <IconFile width={14} height={14} />
                    </span>
                    <span className="queue-text">
                      <span className="queue-name">{doc.fileName}</span>
                      <span className="queue-meta">
                        {doc.supplier || 'Fournisseur non identifié'} ·{' '}
                        {doc.invoiceNumber || 'N° manquant'} · {formatCurrency(doc.amountTTC)} ·{' '}
                        {formatBytes(doc.fileSize)}
                      </span>
                    </span>
                    <StatusBadge status={doc.status} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {rejected.length > 0 && (
            <div className="queue" style={{ marginTop: 11 }}>
              {rejected.map((item, index) => (
                <div key={`${item.name}-${index}`} className="queue-item queue-item--error">
                  <div className="queue-row" style={{ marginBottom: 0 }}>
                    <span className="queue-icon">
                      <IconAlert width={14} height={14} />
                    </span>
                    <span className="queue-text">
                      <span className="queue-name">{item.name}</span>
                      <span className="queue-message queue-message--error">{item.message}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {staged.length > 0 && (
            <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
              <button type="button" className="btn btn--ghost" onClick={() => setStaged([])}>
                Vider
              </button>
              <button type="button" className="btn btn--primary" onClick={addToWorkspace}>
                <IconCheck width={15} height={15} /> Ajouter {staged.length} document(s)
              </button>
            </div>
          )}
        </Card>
      </div>

      <div className="import-tips">
        <div>
          <strong>Extraction sans IA générative</strong>
          <p>
            Le texte natif du PDF est lu avec pdf.js, puis les champs sont repérés par des expressions
            régulières (fournisseur, n° de facture, dates, HT, TVA, TTC, bon de commande).
          </p>
        </div>
        <div>
          <strong>Contrôles automatiques</strong>
          <p>
            Complétude des champs obligatoires, cohérence HT + TVA = TTC, taux de TVA, échéances, seuil
            d'approbation et doublons potentiels.
          </p>
        </div>
        <div>
          <strong>Correction humaine</strong>
          <p>
            Les champs manquants ou incohérents restent visibles dans la fiche du document. Vous corrigez,
            enregistrez, puis validez.
          </p>
        </div>
      </div>
    </div>
  );
}
