import type { InvoiceDocument } from '../types';
import { parseAmount } from './format';

export { parseCsv, detectColumns } from './parse';
export { findDuplicates } from './validation';

/** Factures fictives utilisées par le scénario guidé. */
export const demoDocs: InvoiceDocument[] = [
  {
    id: 'demo-1098',
    supplier: 'TRANSPORT EXPRESS DELTA',
    invoiceNumber: 'FAC-2026-1098',
    issueDate: '2026-01-08',
    dueDate: '2026-02-07',
    amountHT: 8640,
    vat: 1728,
    amountTTC: 10368,
    purchaseOrder: 'CMD-2026-0245',
    fileName: 'facture-transports-delta.pdf',
    fileSize: 96000,
    pageCount: 1,
    importedAt: '2026-01-10T10:00:00',
    status: 'pending',
    method: 'demo',
    extractionNote: 'Données de démonstration',
    coverage: 0.96,
  },
  {
    id: 'demo-77502',
    supplier: 'NOVATECH SOLUTIONS',
    invoiceNumber: 'PDN-77502',
    issueDate: '2026-01-12',
    dueDate: '2026-02-11',
    amountHT: 6400,
    vat: 1280,
    amountTTC: 7680,
    purchaseOrder: 'CMD-2026-0270',
    fileName: 'bon-de-commande-novatech.pdf',
    fileSize: 105000,
    pageCount: 1,
    importedAt: '2026-01-10T11:00:00',
    status: 'pending',
    method: 'demo',
    extractionNote: 'Données de démonstration',
    coverage: 0.95,
  },
  {
    id: 'demo-0398',
    supplier: 'LA BOULANGERIE PATISSERIE',
    invoiceNumber: 'LA-2026-0398',
    issueDate: '2026-01-15',
    dueDate: '2026-02-14',
    amountHT: 840,
    vat: 1344,
    amountTTC: 7600,
    purchaseOrder: '',
    fileName: 'facture-la-boulangerie.pdf',
    fileSize: 56000,
    pageCount: 1,
    importedAt: '2026-01-10T12:00:00',
    status: 'pending',
    method: 'demo',
    extractionNote: 'Données de démonstration',
    coverage: 0.82,
  },
];

/** Transforme les lignes d'un CSV en documents, d'après le mappage de colonnes détecté. */
export function rowsToInvoiceDocuments(
  rows: string[][],
  mapping: Record<string, number>,
  sourceName: string,
): InvoiceDocument[] {
  const now = new Date().toISOString();
  return rows.map((cells, index) => {
    const lookup = (key: string): string => {
      const idx = mapping[key];
      if (idx === undefined || idx >= cells.length) return '';
      return cells[idx].trim();
    };
    const amount = (key: string): number | null => {
      const raw = lookup(key);
      return raw ? parseAmount(raw) : null;
    };
    return {
      id: `csv-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      supplier: lookup('supplier'),
      invoiceNumber: lookup('invoiceNumber'),
      issueDate: lookup('issueDate'),
      dueDate: lookup('dueDate'),
      amountHT: amount('amountHT'),
      vat: amount('vat'),
      amountTTC: amount('amountTTC'),
      purchaseOrder: lookup('purchaseOrder'),
      fileName: `${sourceName} · ligne ${index + 1}`,
      fileSize: cells.join(';').length,
      pageCount: 1,
      importedAt: now,
      status: 'pending',
      method: 'manual',
      extractionNote: 'Import CSV',
      coverage: 0.8,
    };
  });
}
