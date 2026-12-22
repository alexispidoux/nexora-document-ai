import { useEffect, useState } from 'react';
import type { FieldKey, InvoiceDocument, Page } from '../types';
import { useStore } from '../store/store';
import { Card, IssueList, MethodTag, ProgressBar, StatusBadge } from '../components/ui';
import {
  IconAlert, IconArrowLeft, IconCheck, IconChevronRight, IconFile, IconRefresh, IconSave, IconShield,
} from '../components/icons';
import {
  FIELD_LABELS, formatBytes, formatCurrency, formatDate, formatDateTime, parseAmount,
} from '../lib/format';
import { computeIssues, hasBlockingIssue, hasDuplicateIssue } from '../lib/validation';

type FormState = Record<FieldKey, string>;

const EMPTY_FORM: FormState = {
  supplier: '',
  invoiceNumber: '',
  issueDate: '',
  dueDate: '',
  amountHT: '',
  vat: '',
  amountTTC: '',
  purchaseOrder: '',
};

const FIELDS: { key: FieldKey; kind: 'text' | 'date' | 'amount'; wide?: boolean; hint?: string }[] = [
  { key: 'supplier', kind: 'text', wide: true, hint: 'Raison sociale telle qu’elle figure sur le document' },
  { key: 'invoiceNumber', kind: 'text', hint: 'Référence unique du fournisseur' },
  { key: 'purchaseOrder', kind: 'text', hint: 'Rapprochement avec le bon de commande' },
  { key: 'issueDate', kind: 'date' },
  { key: 'dueDate', kind: 'date' },
  { key: 'amountHT', kind: 'amount' },
  { key: 'vat', kind: 'amount' },
  { key: 'amountTTC', kind: 'amount' },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toForm(doc: InvoiceDocument): FormState {
  const amount = (value: number | null) =>
    value === null || value === undefined ? '' : String(value).replace('.', ',');
  return {
    supplier: doc.supplier,
    invoiceNumber: doc.invoiceNumber,
    issueDate: doc.issueDate,
    dueDate: doc.dueDate,
    amountHT: amount(doc.amountHT),
    vat: amount(doc.vat),
    amountTTC: amount(doc.amountTTC),
    purchaseOrder: doc.purchaseOrder,
  };
}

export function DocumentDetail({
  documentId,
  go,
}: {
  documentId: string;
  go: (page: Page, id?: string) => void;
}) {
  const { documents, updateDocument, setStatus, notify } = useStore();
  const doc = documents.find((d) => d.id === documentId);
  const [form, setForm] = useState<FormState>(() => (doc ? toForm(doc) : EMPTY_FORM));

  useEffect(() => {
    const current = documents.find((d) => d.id === documentId);
    setForm(current ? toForm(current) : EMPTY_FORM);
    // Réinitialise le formulaire uniquement quand on change de document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  if (!doc) {
    return (
      <div className="page">
        <div className="not-found">
          <h2>Document introuvable</h2>
          <p>Ce document n’existe plus dans l’espace de travail.</p>
          <button type="button" className="btn btn--primary" onClick={() => go('documents')}>
            Retour aux documents
          </button>
        </div>
      </div>
    );
  }

  const original = toForm(doc);
  const dirty = (Object.keys(original) as FieldKey[]).some((key) => original[key] !== form[key]);

  const parseAmountField = (raw: string): number | null => {
    if (raw.trim() === '') return null;
    return parseAmount(raw);
  };

  const merged: InvoiceDocument = {
    ...doc,
    supplier: form.supplier.trim(),
    invoiceNumber: form.invoiceNumber.trim(),
    purchaseOrder: form.purchaseOrder.trim(),
    issueDate: form.issueDate,
    dueDate: form.dueDate,
    amountHT: parseAmountField(form.amountHT),
    vat: parseAmountField(form.vat),
    amountTTC: parseAmountField(form.amountTTC),
  };

  const issues = computeIssues(merged, documents);
  const blocking = hasBlockingIssue(issues);
  const duplicate = hasDuplicateIssue(issues);
  const duplicateIssue = issues.find((issue) => issue.duplicateOf);
  const duplicateDoc = duplicateIssue ? documents.find((d) => d.id === duplicateIssue.duplicateOf) : undefined;

  const save = (): boolean => {
    if (!dirty) return true;
    if (merged.supplier === '') {
      notify('error', 'Le fournisseur ne peut pas être vide.');
      return false;
    }
    if (form.invoiceNumber.trim() === '') {
      notify('error', 'Le numéro de facture ne peut pas être vide.');
      return false;
    }
    if (form.issueDate !== '' && !DATE_RE.test(form.issueDate)) {
      notify('error', 'Date d’émission invalide.');
      return false;
    }
    if (form.dueDate !== '' && !DATE_RE.test(form.dueDate)) {
      notify('error', 'Date d’échéance invalide.');
      return false;
    }
    const invalidAmount = (['amountHT', 'vat', 'amountTTC'] as const).find(
      (key) => form[key].trim() !== '' && merged[key] === null,
    );
    if (invalidAmount) {
      notify('error', `Montant invalide : ${FIELD_LABELS[invalidAmount]}.`);
      return false;
    }
    updateDocument(doc.id, {
      supplier: merged.supplier,
      invoiceNumber: merged.invoiceNumber,
      purchaseOrder: merged.purchaseOrder,
      issueDate: merged.issueDate,
      dueDate: merged.dueDate,
      amountHT: merged.amountHT,
      vat: merged.vat,
      amountTTC: merged.amountTTC,
      edits: (doc.edits ?? 0) + 1,
    });
    setForm(toForm(merged));
    notify('success', 'Corrections enregistrées sur le document.');
    return true;
  };

  const validate = () => {
    if (blocking) {
      notify('error', 'Validation impossible : corrigez d’abord les champs signalés comme bloquants.');
      return;
    }
    if (duplicate) {
      notify('error', 'Doublon détecté : ce document existe déjà dans l’historique.');
      return;
    }
    if (dirty && !save()) return;
    setStatus(doc.id, 'validated');
    notify('success', 'Document validé.');
  };

  return (
    <div className="page">
      <header className="document-head">
        <div className="document-head-main">
          <span className="document-avatar">
            <IconFile width={20} height={20} />
          </span>
          <div>
            <div className="document-head-tags">
              <StatusBadge status={doc.status} />
              <MethodTag method={doc.method} />
              {issues.length === 0 ? (
                <span className="head-ok">
                  <IconCheck width={12} height={12} /> Contrôles conformes
                </span>
              ) : (
                <span className="head-alert">
                  <IconAlert width={12} height={12} /> {issues.length} alerte(s)
                </span>
              )}
            </div>
            <h1>{doc.fileName}</h1>
            <p className="page-sub">
              {doc.supplier || 'Fournisseur non identifié'} · {doc.invoiceNumber || 'N° manquant'} ·{' '}
              {formatCurrency(doc.amountTTC)}
            </p>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn--ghost" onClick={() => go('documents')}>
            <IconArrowLeft width={14} height={14} /> Documents
          </button>
          {dirty && (
            <button type="button" className="btn btn--ghost" onClick={() => setForm(toForm(doc))}>
              <IconRefresh width={14} height={14} /> Annuler
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={save} disabled={!dirty}>
            <IconSave width={14} height={14} /> Enregistrer
          </button>
          <button type="button" className="btn btn--primary" onClick={validate}>
            <IconCheck width={14} height={14} /> Valider
          </button>
        </div>
      </header>

      <div className="detail-grid">
        <Card title="Fiche du document" subtitle="Corrigez un champ si nécessaire, enregistrez, puis validez">
          <div className="fields">
            {FIELDS.map((field) => {
              const fieldIssue = issues.find((issue) => issue.field === field.key);
              const tone = fieldIssue ? (fieldIssue.severity === 'error' ? 'field--error' : 'field--warn') : '';
              return (
                <div
                  key={field.key}
                  className={`field${field.wide ? ' field--wide' : ''}${tone ? ` ${tone}` : ''}`}
                >
                  <label htmlFor={`field-${field.key}`}>
                    {FIELD_LABELS[field.key]}
                    {field.hint ? <span className="field-hint">{field.hint}</span> : null}
                  </label>
                  {field.kind === 'amount' ? (
                    <div className="input-affix">
                      <input
                        id={`field-${field.key}`}
                        type="text"
                        inputMode="decimal"
                        placeholder="0,00"
                        value={form[field.key]}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, [field.key]: event.target.value }))
                        }
                      />
                      <span>€</span>
                    </div>
                  ) : (
                    <input
                      id={`field-${field.key}`}
                      type={field.kind === 'date' ? 'date' : 'text'}
                      placeholder={field.kind === 'date' ? '' : 'Saisir…'}
                      value={form[field.key]}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, [field.key]: event.target.value }))
                      }
                    />
                  )}
                  {fieldIssue && (
                    <span className="field-msg">
                      <IconAlert width={11} height={11} /> {fieldIssue.message}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="extraction-provenance">
            <div className="provenance-head">
              <span className="provenance-title">Provenance des données</span>
              <MethodTag method={doc.method} />
            </div>
            <p>
              {doc.extractionNote ?? 'Extraction PDF locale'} — les champs sont lus dans le document puis
              contrôlés par des règles déterministes, sans IA générative.
            </p>
            <div className="provenance-bar">
              <div className="provenance-bar-head">
                <span>Champs renseignés automatiquement</span>
                <strong>{Math.round(doc.coverage * 100)} %</strong>
              </div>
              <ProgressBar value={doc.coverage} className="progress--green" />
            </div>
            <p className="provenance-legal">
              <IconShield width={12} height={12} /> Démonstrateur commercial : données fictives, aucune
              écriture comptable.
            </p>
          </div>
        </Card>

        <div className="detail-side">
          <Card title="Contrôles automatiques" subtitle="Complétude, cohérence, échéances, doublons">
            <IssueList issues={issues} />
            {duplicate && duplicateDoc && (
              <button
                type="button"
                className="duplicate-card"
                onClick={() => go('document', duplicateDoc.id)}
              >
                <span className="duplicate-icon">
                  <IconAlert width={13} height={13} />
                </span>
                <span>
                  <strong>Doublon potentiel</strong>
                  <small>
                    Ce numéro existe déjà chez {duplicateDoc.supplier} ({duplicateDoc.fileName})
                  </small>
                </span>
                <IconChevronRight width={14} height={14} />
              </button>
            )}
          </Card>

          <Card title="Informations" subtitle="Métadonnées du document">
            <dl className="meta-list">
              <div>
                <dt>Fichier</dt>
                <dd>{doc.fileName}</dd>
              </div>
              <div>
                <dt>Taille</dt>
                <dd>{formatBytes(doc.fileSize)}</dd>
              </div>
              <div>
                <dt>Pages</dt>
                <dd>{doc.pageCount}</dd>
              </div>
              <div>
                <dt>Importé le</dt>
                <dd>{formatDateTime(doc.importedAt)}</dd>
              </div>
              <div>
                <dt>Validé le</dt>
                <dd>{doc.validatedAt ? formatDateTime(doc.validatedAt) : '—'}</dd>
              </div>
              <div>
                <dt>Corrections</dt>
                <dd>{doc.edits ?? 0}</dd>
              </div>
              <div>
                <dt>Date d’émission</dt>
                <dd>{doc.issueDate ? formatDate(doc.issueDate) : '—'}</dd>
              </div>
              <div>
                <dt>Échéance</dt>
                <dd>{doc.dueDate ? formatDate(doc.dueDate) : '—'}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
