import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { jsPDF } from 'jspdf';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export interface PdfTextResult {
  text: string;
  pageCount: number;
}

/** 20 Mo : au-delà, le traitement local devient trop lourd pour un navigateur. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export class PdfExtractionError extends Error {
  code: 'not-pdf' | 'too-large' | 'encrypted' | 'unreadable' | 'empty';
  constructor(code: PdfExtractionError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Extrait le texte natif d'un PDF, entièrement dans le navigateur.
 * Le fichier n'est jamais transmis à un serveur.
 */
export async function extractPdfText(file: File): Promise<PdfTextResult> {
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    throw new PdfExtractionError('not-pdf', 'Seuls les fichiers PDF sont pris en charge.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new PdfExtractionError('too-large', 'Fichier supérieur à 20 Mo.');
  }

  const buffer = new Uint8Array(await file.arrayBuffer());

  let pdf: pdfjs.PDFDocumentProxy;
  try {
    pdf = await pdfjs.getDocument({
      data: buffer,
      isEvalSupported: false,
      useSystemFonts: false,
    }).promise;
  } catch (error) {
    const name = (error as { name?: string }).name ?? '';
    if (name === 'PasswordException') {
      throw new PdfExtractionError('encrypted', 'PDF protégé par mot de passe.');
    }
    throw new PdfExtractionError('unreadable', 'PDF illisible ou corrompu.');
  }

  const pages: string[] = [];
  const maxPages = Math.min(pdf.numPages, 12);

  for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    let line = '';
    const lines: string[] = [];

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Math.round(item.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        lines.push(line.trim());
        line = '';
      }
      line += `${item.str} `;
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    pages.push(lines.join('\n'));
    page.cleanup();
  }

  const pageCount = pdf.numPages;
  await pdf.destroy();

  const text = pages.join('\n\n').replace(/[ \t]{2,}/g, ' ').trim();
  if (text.length < 20) {
    throw new PdfExtractionError(
      'empty',
      "Aucun texte natif détecté : PDF scanné ou image. Une saisie manuelle est nécessaire.",
    );
  }

  return { text, pageCount };
}

/**
 * Fabrique une facture PDF d'exemple pour vérifier le pipeline d'extraction réel
 * sans dépendre d'un fichier externe.
 */
export function buildSampleInvoicePdf(): File {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const today = new Date();
  const issue = new Date(today);
  issue.setDate(issue.getDate() - 2);
  const due = new Date(today);
  due.setDate(due.getDate() + 28);

  const fmt = (d: Date) =>
    `${`${d.getDate()}`.padStart(2, '0')}/${`${d.getMonth() + 1}`.padStart(2, '0')}/${d.getFullYear()}`;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('AXIOME INDUSTRIE SAS', 20, 25);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('14 rue des Ateliers - 69800 Saint-Priest', 20, 31);
  doc.text('SIRET 812 456 789 00021 - TVA FR 42 812456789', 20, 36);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('FACTURE', 150, 25);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Fournisseur : AXIOME INDUSTRIE SAS', 20, 55);
  doc.text('N° facture : FAC-2026-1104', 20, 62);
  doc.text(`Date d'émission : ${fmt(issue)}`, 20, 69);
  doc.text(`Date d'échéance : ${fmt(due)}`, 20, 76);
  doc.text('Bon de commande : BC-2026-0192', 20, 83);

  doc.line(20, 92, 190, 92);
  doc.text('Désignation', 20, 100);
  doc.text('Qté', 120, 100);
  doc.text('Montant HT', 150, 100);
  doc.line(20, 103, 190, 103);
  doc.text('Composants hydrauliques série XR', 20, 110);
  doc.text('12', 122, 110);
  doc.text('3 940,00 EUR', 150, 110);
  doc.text('Prestation de montage', 20, 117);
  doc.text('1', 122, 117);
  doc.text('380,00 EUR', 150, 117);

  doc.line(110, 128, 190, 128);
  doc.text('Total HT :', 110, 135);
  doc.text('4 320,00 EUR', 155, 135);
  doc.text('TVA 20 % :', 110, 142);
  doc.text('864,00 EUR', 155, 142);
  doc.setFont('helvetica', 'bold');
  doc.text('Total TTC :', 110, 149);
  doc.text('5 184,00 EUR', 155, 149);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Document de démonstration genere par NEXORA - ne constitue pas une facture reelle.', 20, 280);

  const blob = doc.output('blob');
  return new File([blob], 'AXIOME_FAC-2026-1104_demo.pdf', { type: 'application/pdf' });
}
