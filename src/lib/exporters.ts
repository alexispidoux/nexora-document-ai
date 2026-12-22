import writeXlsxFile, { type Cell } from 'write-excel-file';
import { jsPDF } from 'jspdf';
import type { InvoiceDocument, Issue } from '../types';
import { STATUS_LABELS, formatDate, formatDateTime, todayISO } from './format';

type IssueMap = Map<string, Issue[]>;

const METHOD_LABELS: Record<InvoiceDocument['method'], string> = {
  'pdf-text': 'Extraction PDF',
  demo: 'Données de démonstration',
  manual: 'Saisie manuelle',
};

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function csvCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'number' ? value.toFixed(2).replace('.', ',') : value;
  return `"${text.replace(/"/g, '""')}"`;
}

const HEADERS = [
  'Fournisseur',
  'Numéro de facture',
  "Date d'émission",
  "Date d'échéance",
  'Montant HT',
  'TVA',
  'Montant TTC',
  'Bon de commande',
  'Statut',
  'Anomalies',
  'Origine des données',
  'Fichier',
  'Importé le',
];

function rowValues(doc: InvoiceDocument, issues: Issue[]): (string | number | null)[] {
  return [
    doc.supplier,
    doc.invoiceNumber,
    doc.issueDate,
    doc.dueDate,
    doc.amountHT,
    doc.vat,
    doc.amountTTC,
    doc.purchaseOrder,
    STATUS_LABELS[doc.status],
    issues.length,
    METHOD_LABELS[doc.method],
    doc.fileName,
    formatDateTime(doc.importedAt),
  ];
}

export function exportCsv(docs: InvoiceDocument[], issuesById: IssueMap): void {
  const lines = [HEADERS.map(csvCell).join(';')];
  for (const doc of docs) {
    lines.push(rowValues(doc, issuesById.get(doc.id) ?? []).map(csvCell).join(';'));
  }
  // BOM UTF-8 pour un affichage correct des accents dans Excel.
  const blob = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  download(blob, `NEXORA_documents_${todayISO()}.csv`);
}

export async function exportExcel(docs: InvoiceDocument[], issuesById: IssueMap): Promise<void> {
  const headerRow: Cell[] = HEADERS.map((label) => ({
    value: label,
    fontWeight: 'bold',
    color: '#ffffff',
    backgroundColor: '#0d1b2f',
    height: 26,
    align: 'left',
  }));

  const body: Cell[][] = docs.map((doc) => {
    const values = rowValues(doc, issuesById.get(doc.id) ?? []);
    return values.map((value, index) => {
      const isAmount = index >= 4 && index <= 6;
      const isNumericAmount = isAmount && typeof value === 'number';
      return {
        value: value === null || value === undefined ? '' : value,
        format: isNumericAmount ? '#,##0.00' : undefined,
        align: isNumericAmount ? 'right' : 'left',
        borderColor: '#dbe3ee',
        borderStyle: 'thin',
        height: 22,
      } as Cell;
    });
  });

  await writeXlsxFile([headerRow, ...body], {
    columns: [
      { width: 30 },
      { width: 20 },
      { width: 16 },
      { width: 16 },
      { width: 14 },
      { width: 12 },
      { width: 14 },
      { width: 18 },
      { width: 14 },
      { width: 11 },
      { width: 24 },
      { width: 30 },
      { width: 20 },
    ],
    fileName: `NEXORA_documents_${todayISO()}.xlsx`,
  });
}

export function exportPdfReport(
  docs: InvoiceDocument[],
  issuesById: IssueMap,
  stats: { total: number; validated: number; review: number; anomalies: number; totalAmount: number },
): void {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const header = () => {
    pdf.setFillColor(13, 27, 47);
    pdf.rect(0, 0, pageWidth, 30, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.text('NEXORA', margin, 14);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text('DOCUMENT AI', margin + 24, 14);
    pdf.setFontSize(10);
    pdf.text('Rapport de traitement documentaire', margin, 22);
    pdf.setFontSize(8);
    pdf.text(
      `Généré le ${formatDateTime(new Date().toISOString())}`,
      pageWidth - margin,
      22,
      { align: 'right' },
    );
  };

  header();

  // Indicateurs
  const kpis: [string, string][] = [
    ['Documents', `${stats.total}`],
    ['Validés', `${stats.validated}`],
    ['Anomalies', `${stats.anomalies}`],
    ['Montant TTC', `${stats.totalAmount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} EUR`],
  ];
  const boxWidth = (contentWidth - 9) / 4;
  kpis.forEach(([label, value], index) => {
    const x = margin + index * (boxWidth + 3);
    pdf.setFillColor(246, 248, 251);
    pdf.roundedRect(x, 38, boxWidth, 20, 2, 2, 'F');
    pdf.setTextColor(100, 116, 139);
    pdf.setFontSize(7.5);
    pdf.text(label.toUpperCase(), x + 4, 45);
    pdf.setTextColor(15, 29, 51);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.text(value, x + 4, 53);
    pdf.setFont('helvetica', 'normal');
  });

  // Tableau
  const columns: { key: keyof InvoiceDocument | 'status'; label: string; width: number; align?: 'right' }[] = [
    { key: 'supplier', label: 'Fournisseur', width: 48 },
    { key: 'invoiceNumber', label: 'N° facture', width: 30 },
    { key: 'issueDate', label: 'Émission', width: 20 },
    { key: 'dueDate', label: 'Échéance', width: 20 },
    { key: 'amountTTC', label: 'Montant TTC', width: 26, align: 'right' },
    { key: 'status', label: 'Statut', width: 22 },
    { key: 'purchaseOrder', label: 'Commande', width: 19 },
  ];

  let y = 68;
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.setFont('helvetica', 'bold');
  let x = margin;
  for (const col of columns) {
    pdf.text(col.label, col.align === 'right' ? x + col.width : x, y, {
      align: col.align === 'right' ? 'right' : 'left',
    });
    x += col.width;
  }
  pdf.setDrawColor(219, 227, 238);
  pdf.line(margin, y + 2, pageWidth - margin, y + 2);
  y += 6;

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(15, 29, 51);

  const addPage = () => {
    pdf.addPage();
    header();
    y = 44;
  };

  for (const doc of docs) {
    if (y > 272) addPage();
    const issues = issuesById.get(doc.id) ?? [];
    x = margin;
    for (const col of columns) {
      let text = '';
      if (col.key === 'status') text = STATUS_LABELS[doc.status];
      else if (col.key === 'amountTTC')
        text = doc.amountTTC === null ? '-' : doc.amountTTC.toFixed(2).replace('.', ',');
      else if (col.key === 'issueDate' || col.key === 'dueDate')
        text = formatDate(doc[col.key] as string);
      else if (col.key === 'purchaseOrder') text = doc.purchaseOrder || '-';
      else text = String(doc[col.key] ?? '');
      pdf.text(text.slice(0, 46), col.align === 'right' ? x + col.width : x, y, {
        align: col.align === 'right' ? 'right' : 'left',
      });
      if (col.key === 'supplier' && issues.length > 0) {
        pdf.setTextColor(180, 35, 24);
        pdf.text(`${issues.length} alerte(s)`, x, y + 3.6);
        pdf.setTextColor(15, 29, 51);
      }
      x += col.width;
    }
    y += issues.length > 0 ? 9 : 6.5;
    pdf.setDrawColor(238, 242, 248);
    pdf.line(margin, y - 3, pageWidth - margin, y - 3);
  }

  const disclaimer =
    "Données de démonstration à caractère fictif. Ce rapport illustre un flux de traitement documentaire et ne constitue pas un document comptable, fiscal ou juridique. Toute validation reste de la responsabilité de l'entreprise.";

  if (y > 250) addPage();
  pdf.setFontSize(7);
  pdf.setTextColor(120, 132, 148);
  pdf.text(pdf.splitTextToSize(disclaimer, contentWidth), margin, Math.max(y + 8, 268));

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setFontSize(7);
    pdf.setTextColor(148, 163, 184);
    pdf.text('NEXORA Document AI — démonstrateur', margin, 292);
    pdf.text(`${page}/${pages}`, pageWidth - margin, 292, { align: 'right' });
  }

  pdf.save(`NEXORA_rapport_${todayISO()}.pdf`);
}

export { METHOD_LABELS };
