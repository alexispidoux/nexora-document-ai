// Données de démonstration pour NEXORA Document AI.
// Documents historiques validés (antérieurs à la session) + 3 factures de démonstration.

import type { InvoiceDocument } from '../types';
import { demoDocs } from './import';

interface SeedRow {
  supplier: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  ht: number;
  purchaseOrder: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  importedAt: string;
  validatedAt: string;
  coverage: number;
}

const SEED_ROWS: SeedRow[] = [
  { supplier: 'MAISON ÉCLAT', invoiceNumber: 'FAC-2025-1001', issueDate: '2025-11-05', dueDate: '2025-12-05', ht: 24800, purchaseOrder: 'CMD-2025-0882', fileName: 'facture-maison-eclat.pdf', fileSize: 185000, pageCount: 2, importedAt: '2025-11-06T09:12:00', validatedAt: '2025-11-07T16:45:00', coverage: 0.91 },
  { supplier: 'TRANSPORT EXPRESS DELTA', invoiceNumber: 'FAC-2025-1098', issueDate: '2025-10-28', dueDate: '2025-11-27', ht: 8640, purchaseOrder: 'CMD-2025-0745', fileName: 'facture-transports-delta.pdf', fileSize: 96000, pageCount: 1, importedAt: '2025-10-29T11:30:00', validatedAt: '2025-10-30T10:20:00', coverage: 0.96 },
  { supplier: 'CABINET RENARD & ASSOCIÉS', invoiceNumber: 'FAC-2025-1150', issueDate: '2025-11-12', dueDate: '2025-12-12', ht: 4200, purchaseOrder: 'CMD-2025-0933', fileName: 'facture-cabinet-renard.pdf', fileSize: 64000, pageCount: 1, importedAt: '2025-11-13T08:15:00', validatedAt: '2025-11-14T14:30:00', coverage: 0.89 },
  { supplier: 'NOVATECH SOLUTIONS', invoiceNumber: 'PDN-77502', issueDate: '2025-10-15', dueDate: '2025-11-14', ht: 5100, purchaseOrder: 'CMD-2025-0611', fileName: 'bon-de-commande-novatech.pdf', fileSize: 112000, pageCount: 1, importedAt: '2025-10-16T15:40:00', validatedAt: '2025-10-17T11:05:00', coverage: 0.93 },
  { supplier: 'GREENPOWER ÉNERGIE', invoiceNumber: 'FAC-2025-1201', issueDate: '2025-11-20', dueDate: '2025-12-20', ht: 15600, purchaseOrder: 'CMD-2025-0978', fileName: 'facture-greenpower.pdf', fileSize: 210000, pageCount: 3, importedAt: '2025-11-21T10:00:00', validatedAt: '2025-11-22T09:55:00', coverage: 0.87 },
  { supplier: 'MÉDIALAB GROUP', invoiceNumber: 'FAC-2025-0956', issueDate: '2025-09-30', dueDate: '2025-10-30', ht: 32400, purchaseOrder: 'CMD-2025-0402', fileName: 'facture-medialab.pdf', fileSize: 320000, pageCount: 4, importedAt: '2025-10-01T14:20:00', validatedAt: '2025-10-02T16:10:00', coverage: 0.94 },
  { supplier: 'BIOFARM LABORATOIRES', invoiceNumber: 'FAC-2025-1252', issueDate: '2025-11-25', dueDate: '2025-12-24', ht: 9800, purchaseOrder: 'CMD-2025-1015', fileName: 'facture-biofarm.pdf', fileSize: 145000, pageCount: 2, importedAt: '2025-11-26T08:50:00', validatedAt: '2025-11-27T15:25:00', coverage: 0.9 },
  { supplier: 'URBANBUILD CONSTRUCTION', invoiceNumber: 'FAC-2025-1301', issueDate: '2025-12-01', dueDate: '2026-01-01', ht: 37200, purchaseOrder: 'CMD-2025-1045', fileName: 'facture-urbanbuild.pdf', fileSize: 450000, pageCount: 5, importedAt: '2025-12-02T09:30:00', validatedAt: '2025-12-03T13:15:00', coverage: 0.92 },
  { supplier: 'FINANCEO CONSEIL', invoiceNumber: 'FAC-2025-1048', issueDate: '2025-10-10', dueDate: '2025-11-09', ht: 6800, purchaseOrder: 'CMD-2025-0567', fileName: 'facture-financeo.pdf', fileSize: 88000, pageCount: 1, importedAt: '2025-10-11T11:45:00', validatedAt: '2025-10-12T10:30:00', coverage: 0.95 },
  { supplier: 'AGROTECH FRANCE', invoiceNumber: 'FAC-2025-1180', issueDate: '2025-11-08', dueDate: '2025-12-08', ht: 12400, purchaseOrder: 'CMD-2025-0855', fileName: 'facture-agrotech.pdf', fileSize: 167000, pageCount: 2, importedAt: '2025-11-09T14:15:00', validatedAt: '2025-11-10T09:40:00', coverage: 0.88 },
  { supplier: 'CLOUDIFY SAS', invoiceNumber: 'FAC-2025-1320', issueDate: '2025-12-03', dueDate: '2026-01-02', ht: 4500, purchaseOrder: 'CMD-2025-1082', fileName: 'facture-cloudify.pdf', fileSize: 72000, pageCount: 1, importedAt: '2025-12-04T10:20:00', validatedAt: '2025-12-05T16:50:00', coverage: 0.91 },
  { supplier: 'LUXURY BRANDS PARIS', invoiceNumber: 'FAC-2025-1388', issueDate: '2025-12-08', dueDate: '2026-01-07', ht: 28500, purchaseOrder: 'CMD-2025-1140', fileName: 'facture-luxury-brands.pdf', fileSize: 530000, pageCount: 6, importedAt: '2025-12-09T08:30:00', validatedAt: '2025-12-10T11:20:00', coverage: 0.93 },
  { supplier: 'EDUTECH ACADEMY', invoiceNumber: 'PDN-88210', issueDate: '2025-12-10', dueDate: '2026-01-09', ht: 7600, purchaseOrder: 'CMD-2025-1175', fileName: 'bon-de-commande-edutech.pdf', fileSize: 98000, pageCount: 1, importedAt: '2025-12-11T15:00:00', validatedAt: '2025-12-12T14:35:00', coverage: 0.9 },
  { supplier: 'SÉCURITÉ PLUS', invoiceNumber: 'FAC-2025-1402', issueDate: '2025-12-12', dueDate: '2026-01-11', ht: 19200, purchaseOrder: 'CMD-2025-1198', fileName: 'facture-securite-plus.pdf', fileSize: 245000, pageCount: 3, importedAt: '2025-12-13T09:10:00', validatedAt: '2025-12-14T13:45:00', coverage: 0.89 },
  { supplier: 'IMMOBILIER AVENIR', invoiceNumber: 'FAC-2025-1450', issueDate: '2025-12-15', dueDate: '2026-01-14', ht: 22100, purchaseOrder: 'CMD-2025-1230', fileName: 'facture-immobilier-avenir.pdf', fileSize: 310000, pageCount: 4, importedAt: '2025-12-16T11:30:00', validatedAt: '2025-12-17T10:25:00', coverage: 0.94 },
  { supplier: 'TEXTILE MODERNE', invoiceNumber: 'FAC-2025-1488', issueDate: '2025-12-18', dueDate: '2026-01-17', ht: 14300, purchaseOrder: 'CMD-2025-1255', fileName: 'facture-textile-moderne.pdf', fileSize: 175000, pageCount: 2, importedAt: '2025-12-19T14:00:00', validatedAt: '2025-12-20T16:30:00', coverage: 0.91 },
  { supplier: 'HYDROTECH EAU', invoiceNumber: 'PDN-66487', issueDate: '2025-12-20', dueDate: '2026-01-19', ht: 18900, purchaseOrder: 'CMD-2025-1280', fileName: 'bon-de-commande-hydratech.pdf', fileSize: 210000, pageCount: 2, importedAt: '2025-12-21T08:50:00', validatedAt: '2025-12-22T10:15:00', coverage: 0.92 },
  { supplier: 'STARTUPLAB INNOVATION', invoiceNumber: 'PDN-99120', issueDate: '2025-12-22', dueDate: '2026-01-21', ht: 3400, purchaseOrder: 'CMD-2025-1305', fileName: 'bon-de-commande-startuplab.pdf', fileSize: 82000, pageCount: 1, importedAt: '2025-12-23T11:20:00', validatedAt: '2025-12-24T15:40:00', coverage: 0.87 },
  { supplier: 'LOGISTIQUE ATLANTIQUE', invoiceNumber: 'PDN-77931', issueDate: '2025-12-24', dueDate: '2026-01-23', ht: 26500, purchaseOrder: 'CMD-2025-1328', fileName: 'bon-de-commande-logistique.pdf', fileSize: 280000, pageCount: 3, importedAt: '2025-12-25T09:30:00', validatedAt: '2025-12-26T14:50:00', coverage: 0.9 },
];

const round2 = (value: number) => Math.round(value * 100) / 100;

export const HISTORICAL: InvoiceDocument[] = SEED_ROWS.map((row, index) => {
  const vat = round2(row.ht * 0.2);
  return {
    id: `hist-${index + 1}`,
    supplier: row.supplier,
    invoiceNumber: row.invoiceNumber,
    issueDate: row.issueDate,
    dueDate: row.dueDate,
    amountHT: row.ht,
    vat,
    amountTTC: round2(row.ht + vat),
    purchaseOrder: row.purchaseOrder,
    fileName: row.fileName,
    fileSize: row.fileSize,
    pageCount: row.pageCount,
    importedAt: row.importedAt,
    status: 'validated',
    method: 'pdf-text',
    extractionNote: 'Extraction PDF locale',
    coverage: row.coverage,
    validatedAt: row.validatedAt,
    seed: true,
  };
});

export const DEMO_INVOICES: InvoiceDocument[] = demoDocs;

export const DEMO_NUMBERS = demoDocs.map((doc) => doc.invoiceNumber);

export function getDocuments(): InvoiceDocument[] {
  return [...HISTORICAL.map((doc) => ({ ...doc })), ...DEMO_INVOICES.map((doc) => ({ ...doc }))];
}
