import type { FieldKey, InvoiceDocument, Issue } from '../types';
import { FIELD_LABELS, daysBetween, normalizeText, todayISO } from './format';

/** Champs dont l'absence bloque la validation. */
export const REQUIRED_FIELDS: FieldKey[] = [
  'supplier',
  'invoiceNumber',
  'issueDate',
  'dueDate',
  'amountHT',
  'amountTTC',
];

/** Taux de TVA français usuels, avec tolérance d'arrondi. */
const STANDARD_VAT_RATES = [0, 2.1, 5.5, 8.5, 10, 13, 20];
const APPROVAL_THRESHOLD = 25_000;

const eur = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function isBlank(value: string | number | null): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

/** Moteur de contrôle déterministe : complétude, cohérence arithmétique, échéances, seuils d'approbation et doublons. */
export function computeIssues(doc: InvoiceDocument, all: InvoiceDocument[]): Issue[] {
  const issues: Issue[] = [];

  for (const field of REQUIRED_FIELDS) {
    if (isBlank(doc[field])) {
      issues.push({
        code: `missing:${field}`,
        severity: 'error',
        field,
        message: `${FIELD_LABELS[field]} manquant`,
      });
    }
  }

  if (isBlank(doc.purchaseOrder)) {
    issues.push({
      code: 'missing:purchaseOrder',
      severity: 'warning',
      field: 'purchaseOrder',
      message: 'Bon de commande non renseigné',
    });
  }

  if (doc.amountHT !== null && doc.vat !== null && doc.amountTTC !== null) {
    const expected = Math.round((doc.amountHT + doc.vat) * 100) / 100;
    if (Math.abs(expected - doc.amountTTC) > 0.02) {
      issues.push({
        code: 'math:ttc',
        severity: 'error',
        field: 'amountTTC',
        message: `Incohérence de calcul : HT + TVA = ${eur.format(expected)} € alors que le TTC indiqué est ${eur.format(doc.amountTTC)} €`,
      });
    }
  }

  if (doc.amountHT !== null && doc.amountHT > 0 && doc.vat !== null) {
    const rate = (doc.vat / doc.amountHT) * 100;
    const known = STANDARD_VAT_RATES.some((r) => Math.abs(r - rate) < 0.25);
    if (!known) {
      issues.push({
        code: 'vat:rate',
        severity: 'warning',
        field: 'vat',
        message: `Taux de TVA inhabituel (${rate.toFixed(2)} %) — à contrôler`,
      });
    }
  }

  if (doc.issueDate && doc.dueDate) {
    if (doc.dueDate < doc.issueDate) {
      issues.push({
        code: 'dates:order',
        severity: 'error',
        field: 'dueDate',
        message: 'La date d\'échéance est antérieure à la date d\'émission',
      });
    } else if (doc.dueDate < todayISO() && doc.status !== 'validated') {
      issues.push({
        code: 'dates:overdue',
        severity: 'warning',
        field: 'dueDate',
        message: `Échéance dépassée de ${Math.abs(daysBetween(doc.dueDate, todayISO()))} jour(s)`,
      });
    }
  }

  if (doc.amountTTC !== null && doc.amountTTC > APPROVAL_THRESHOLD) {
    issues.push({
      code: 'amount:threshold',
      severity: 'warning',
      message: `Montant supérieur au seuil de validation N2 (${APPROVAL_THRESHOLD.toLocaleString('fr-FR')} €)`,
    });
  }

  // Doublons
  const number = normalizeText(doc.invoiceNumber);
  if (number.length >= 3) {
    const dup = all.find(
      (other) => other.id !== doc.id && normalizeText(other.invoiceNumber) === number && normalizeText(other.supplier) === normalizeText(doc.supplier),
    );
    const crossSupplier = all.find(
      (other) => other.id !== doc.id && normalizeText(other.invoiceNumber) === number && normalizeText(other.supplier) !== normalizeText(doc.supplier) && other.supplier !== '',
    );

    if (dup) {
      issues.push({
        code: 'duplicate:exact',
        severity: 'warning',
        field: 'invoiceNumber',
        duplicateOf: dup.id,
        message: `Doublon potentiel : ${dup.supplier} — ${dup.invoiceNumber} déjà présent (${dup.status === 'validated' ? 'validé' : 'en cours'})`,
      });
    } else if (crossSupplier) {
      issues.push({
        code: 'duplicate:number',
        severity: 'warning',
        field: 'invoiceNumber',
        duplicateOf: crossSupplier.id,
        message: `Ce numéro de facture existe déjà pour un autre fournisseur (${crossSupplier.supplier})`,
      });
    }
  }

  // Les points bloquants sont présentés en premier
  return [...issues].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1,
  );
}

export function hasBlockingIssue(issues: Issue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

export function hasDuplicateIssue(issues: Issue[]): boolean {
  return issues.some((i) => i.code.startsWith('duplicate:'));
}

export function suggestedStatus(issues: Issue[]): 'pending' | 'review' {
  return hasBlockingIssue(issues) || hasDuplicateIssue(issues) ? 'review' : 'pending';
}

export function findDuplicates(documents: InvoiceDocument[], all: InvoiceDocument[]): { doc: InvoiceDocument; duplicateOf?: string }[] {
  const result: { doc: InvoiceDocument; duplicateOf?: string }[] = [];
  for (const doc of documents) {
    const number = normalizeText(doc.invoiceNumber);
    if (number.length < 3) continue;
    const dup = all.find(
      (other) => other.id !== doc.id && normalizeText(other.invoiceNumber) === number,
    );
    if (dup) {
      result.push({ doc, duplicateOf: dup.id });
    }
  }
  return result;
}
