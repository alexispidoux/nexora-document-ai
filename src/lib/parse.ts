import type { FieldKey, InvoiceFields } from '../types';
import { parseAmount, parseDateToISO } from './format';

const DATE_RE = /(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/g;

const LABEL_SUPPLIER = /(fournisseur|vendeur|émetteur|emetteur|raison sociale|société|societe)/i;
const LABEL_INVOICE = /(n[°o]\s*d?e?\s*facture|num[ée]ro\s*de\s*facture|facture\s*n[°o]|invoice\s*(no|number|n[°o])?|n[°o]\s*facture)/i;
const LABEL_ISSUE = /(date\s*d?.?[ée]mission|date\s*de\s*la\s*facture|date\s*facture|date\s*de\s*facturation)/i;
const LABEL_DUE = /(date\s*d?.?[ée]ch[ée]ance|[ée]ch[ée]ance|date\s*limite|payable\s*(le|avant)?|due\s*date)/i;
const LABEL_HT = /(total\s*h\.?\s*t\.?\s*|montant\s*h\.?\s*t\.?\s*|sous[- ]total\s*h\.t\.?)/i;
const LABEL_VAT = /(t\.?\s*v\.?\s*a\.?\s*|tva\s*[\d,.]*\s*%?)/i;
const LABEL_TTC = /(total\s*t\.?\s*t\.?\s*c\.?\s*|montant\s*t\.?\s*t\.?\s*c\.?\s*|net\s*à\s*payer|total\s*g[ée]n[ée]ral)/i;
const LABEL_PO = /(bon\s*de\s*commande|n[°o]\s*de\s*commande|commande\s*n[°o]?|r[ée]f[ée]rence\s*commande|purchase\s*order|\bpo\b|\bbc\b)/i;

const DOC_NOISE = /^(facture|avoir|devis|bon de commande|bon de livraison|original|duplicata|copie)\b/i;

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Valeur située après le libellé, sur la même ligne ou sur la suivante. */
function valueAfter(lines: string[], label: RegExp): string | undefined {
  for (let i = 0; i < lines.length; i += 1) {
    if (!label.test(lines[i])) continue;
    const parts = lines[i].split(/[:\u003a]/);
    const tail = parts.length > 1 ? parts.slice(1).join(':') : '';
    if (tail.trim()) return tail.trim();
    const afterLabel = lines[i].replace(label, '').replace(/^[\\s:–-]+/, '').trim();
    if (afterLabel && /[\w\d]/.test(afterLabel)) return afterLabel;
    if (lines[i + 1] && !/^[a-zà-ÿ\s]{3,}$/i.test(lines[i + 1])) return lines[i + 1].trim();
  }
  return undefined;
}

/** Montant monétaire : on exige des centimes pour éviter de capter un taux ou un SIRET. */
function moneyOn(line: string): number | null {
  const matches = [...line.matchAll(/(\d{1,3}(?:[ .\u00a0]\d{3})*,\d{2}|\d+[.,]\d{2})(?!\d)/g)];
  if (matches.length === 0) return null;
  return parseAmount(matches[matches.length - 1][1]);
}

function amountAfter(lines: string[], label: RegExp): number | null {
  for (const line of lines) {
    if (!label.test(line)) continue;
    const afterLabel = line.split(label).pop() ?? '';
    const amount = moneyOn(afterLabel) ?? moneyOn(line);
    if (amount !== null) return amount;
  }
  return null;
}

function dateAfter(lines: string[], label: RegExp): string {
  const value = valueAfter(lines, label);
  if (!value) return '';
  const match = value.match(DATE_RE);
  return match ? parseDateToISO(match[0]) : '';
}

function cleanSupplier(value: string): string {
  return value
    .replace(/^(fournisseur|vendeur|émetteur|emetteur|raison sociale|société|societe)\s*[:\-]?\s*/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 80);
}

export interface ParsedInvoice {
  fields: Partial<InvoiceFields>;
  matchedFields: FieldKey[];
}

/** Extraction par règles sur le texte natif du PDF (aucun modèle, aucun appel réseau). */
export function parseInvoiceText(text: string): ParsedInvoice {
  const lines = splitLines(text);
  const fields: Partial<InvoiceFields> = {};

  // Fournisseur
  let supplier = valueAfter(lines, LABEL_SUPPLIER) ?? '';
  if (!supplier) {
    supplier = lines.slice(0, 8).find((line) => {
      if (DOC_NOISE.test(line)) return false;
      if (line.length < 3 || line.length > 70) return false;
      if (/\d{4,}/.test(line)) return false;
      if (/facture|total|tva|date|page|siret|tva intracom/i.test(line)) return false;
      return /[a-zà-ÿ]{3,}/i.test(line);
    }) ?? '';
  }
  if (supplier) fields.supplier = cleanSupplier(supplier);

  // N° de facture
  let invoiceNumber = '';
  const labelledInvoice = valueAfter(lines, LABEL_INVOICE);
  if (labelledInvoice) {
    const match = labelledInvoice.match(/\b([A-Z0-9]{1,6}[-/_. ]?[A-Z0-9]{0,12}\d[A-Z0-9\-/_.]{0,10})\b/i);
    if (match) invoiceNumber = match[1].trim();
  }
  if (!invoiceNumber) {
    for (const line of lines) {
      if (!/facture|invoice/i.test(line)) continue;
      const match = line.match(/\b([A-Z]{1,5}[-/_.]?\d{3,}(?:[-/_.]\d+)*)\b/);
      if (match) {
        invoiceNumber = match[1];
        break;
      }
    }
  }
  if (invoiceNumber) fields.invoiceNumber = invoiceNumber.replace(/[.,;:]$/, '');

  // Dates
  const issueDate = dateAfter(lines, LABEL_ISSUE);
  if (issueDate) fields.issueDate = issueDate;
  const dueDate = dateAfter(lines, LABEL_DUE);
  if (dueDate) fields.dueDate = dueDate;

  if (!fields.issueDate) {
    const dates = [...text.matchAll(DATE_RE)].map((m) => parseDateToISO(m[0])).filter(Boolean);
    if (dates.length) fields.issueDate = dates[0];
  }

  // Montants
  const ht = amountAfter(lines, LABEL_HT);
  if (ht !== null) fields.amountHT = ht;

  const ttc = amountAfter(lines, LABEL_TTC);
  if (ttc !== null) fields.amountTTC = ttc;

  const vatLines = lines.filter(
    (line) =>
      LABEL_VAT.test(line) &&
      !/intracom|siret|identifiant|n\s*[°o]\s*tva/i.test(line) &&
      moneyOn(line) !== null,
  );
  let vat = vatLines.length > 0 ? moneyOn(vatLines[vatLines.length - 1]) : null;
  if (vat === null && ht !== null && ttc !== null) {
    vat = Math.round((ttc - ht) * 100) / 100;
  }
  if (vat !== null) fields.vat = vat;

  // Bon de commande
  const po = valueAfter(lines, LABEL_PO);
  if (po) {
    const match = po.match(/\b([A-Z]{0,4}[-/_. ]?\d{3,}[A-Z0-9\-/_.]*)\b/i);
    fields.purchaseOrder = (match ? match[1] : po).trim().slice(0, 40);
  }

  const matchedFields = (Object.keys(fields) as FieldKey[]).filter((key) => {
    const value = fields[key];
    return value !== null && value !== undefined && value !== '';
  });

  return { fields, matchedFields };
}

export function looksLikeInvoice(text: string): boolean {
  if (text.trim().length < 40) return false;
  return /facture|invoice|total|tva|montant/i.test(text);
}

/** Sépare une ligne CSV en respectant les guillemets doubles. */
function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const clean = text.replace(/^\ufeff/, '').trim();
  if (!clean) return { headers: [], rows: [] };
  const lines = clean.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length === 0) return { headers: [], rows: [] };
  const first = lines[0];
  // Détecte le séparateur : point-virgule (Excel français) ou virgule.
  const delimiter = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const headers = splitCsvLine(first, delimiter);
  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line, delimiter);
    return headers.map((_, index) => cells[index] ?? '');
  });
  return { headers, rows };
}

function normalizeHeader(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function detectColumns(headers: string[]): Record<string, number> {
  const mapping: Record<string, number> = {};
  const normalized = headers.map(normalizeHeader);

  const find = (keys: string[]): number => {
    // 1) correspondance exacte
    for (const key of keys) {
      const index = normalized.indexOf(key);
      if (index !== -1) return index;
    }
    // 2) correspondance partielle (le libellé contient le synonyme)
    for (const key of keys) {
      if (key.length < 3) continue;
      const index = normalized.findIndex((h) => h.includes(key));
      if (index !== -1) return index;
    }
    return -1;
  };

  const rules: { field: string; keys: string[] }[] = [
    { field: 'supplier', keys: ['fournisseur', 'supplier', 'vendeur', 'emetteur', 'raison sociale', 'societe'] },
    { field: 'invoiceNumber', keys: ['numero de facture', 'numero facture', 'n facture', 'no facture', 'num facture', 'facture n', 'invoice number', 'invoice no', 'n de facture'] },
    { field: 'issueDate', keys: ['date emission', 'date d emission', 'date de facture', 'date facture', 'issue date', 'date de facturation'] },
    { field: 'dueDate', keys: ['date echeance', 'date d echeance', 'echeance', 'date limite', 'due date'] },
    { field: 'amountHT', keys: ['montant ht', 'total ht', 'sous total ht', 'amount ht', 'montant h t', 'total h t', 'ht'] },
    { field: 'vat', keys: ['montant tva', 'tva amount', 'tva', 'vat'] },
    { field: 'amountTTC', keys: ['montant ttc', 'total ttc', 'amount ttc', 'net a payer', 'montant t t c', 'total t t c', 'ttc'] },
    { field: 'purchaseOrder', keys: ['bon de commande', 'numero de commande', 'n de commande', 'commande n', 'purchase order', 'po', 'bc'] },
  ];

  for (const rule of rules) {
    const index = find(rule.keys);
    if (index !== -1) mapping[rule.field] = index;
  }
  return mapping;
}
