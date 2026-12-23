# NEXORA Document AI

**Invoice processing, from PDF to validated data — entirely in the browser.**

NEXORA Document AI is a working demonstrator for accounts-payable document processing. It turns invoice PDFs and CSV exports into structured records, runs a deterministic control engine on every field, puts anomalies in front of a human reviewer, and exports a clean ledger to CSV, Excel or a PDF report.

There is no backend, no API key and no generative model: extraction, validation and export all run client-side, in the user's own browser.

## Highlights

- **Local PDF text extraction** with `pdfjs-dist` — native text only, up to 12 pages read per document, 20 MB maximum per file.
- **Rule-based field parsing** — supplier, invoice number, issue date, due date, amount excl. tax (HT), VAT, amount incl. tax (TTC) and purchase order, with French and English label patterns.
- **CSV import** — automatic delimiter (`;` or `,`) and column detection with French/English header synonyms, up to 200 rows per file.
- **Deterministic control engine** — completeness, arithmetic consistency, VAT rate plausibility, date logic, approval threshold and duplicate detection.
- **Human-in-the-loop review** — three statuses (`pending`, `review`, `validated`), editable fields and explicit provenance for every record.
- **Three exports** — UTF-8 CSV (13 columns), a formatted `.xlsx` workbook and a management PDF report.
- **Guided demo** — a five-step scenario with fictional invoices and an on-the-fly sample PDF, so the whole path can be shown without preparing a file.

## How it works

```text
Import  ->  Extract  ->  Validate  ->  Review  ->  Export
 PDF/CSV     local         rules        human       CSV / XLSX / PDF
```

1. **Import** — drag and drop PDF or CSV files. Each file is staged for inspection before anything is added to the workspace. Rejected files (wrong type, password-protected, unreadable, oversized, or scanned PDFs with no text layer) come with a clear reason.
2. **Extract** — the PDF text layer is read in the browser and parsed with label-and-pattern rules. Nothing is guessed silently: the interface shows *how* each record was obtained (`pdf-text`, `demo` or `manual`) and its field coverage.
3. **Validate** — every document is checked against the control rules below; issues are sorted so blocking errors appear first.
4. **Review** — a record flagged with an error or a possible duplicate is routed to `review`. The reviewer corrects fields, then validates — individually or in bulk.
5. **Export** — validated and pending documents alike can be exported, with the number of anomalies and their origin included.

## Control rules

| Check | Severity | Detail |
| --- | --- | --- |
| Required fields | Error | Supplier, invoice number, issue date, due date, amount HT and amount TTC must be present |
| Purchase order | Warning | Reported as missing when absent |
| TTC arithmetic | Error | HT + VAT must equal TTC, within a €0.02 rounding tolerance |
| VAT rate | Warning | Rate must match a standard French rate (0, 2.1, 5.5, 8.5, 10, 13 or 20 %) within 0.25 points |
| Date order | Error | Due date cannot precede the issue date |
| Overdue | Warning | Due date is in the past and the document is not validated |
| Approval threshold | Warning | TTC amount above €25,000 is flagged for N2 approval |
| Duplicate | Warning | Same invoice number and supplier already in the workspace, or the same number used by another supplier |

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 18 + TypeScript 5.6 |
| Build | Vite 6 |
| PDF reading | `pdfjs-dist` (bundled worker) |
| PDF writing | `jspdf` |
| Excel export | `write-excel-file` |
| CSV export | Hand-written serialiser (UTF-8 BOM, `;` separator) |
| Styling | Hand-written CSS design system, Inter variable font, inline SVG icons |
| State | React Context + `useReducer`, persisted in `localStorage` |

No UI framework and no state library: the whole interface is built from a small set of local components.

## Getting started

Requires Node.js 18 or later.

```bash
npm install
npm run dev      # http://127.0.0.1:5173
```

Other scripts:

```bash
npm run build    # type-check with tsc --noEmit, then production bundle
npm run preview  # serve the production build locally
```

To try the product without any file of your own, open **Démo** and launch the guided scenario, or click **Facture PDF d'exemple** on the import page to generate a fictional invoice and run the real extraction pipeline on it.

## Project structure

```text
src/
  App.tsx                 Page routing (dashboard, import, documents, document, export, demo)
  types.ts                Data model: InvoiceDocument, InvoiceFields, Issue, DocStatus
  store/store.tsx         Reducer, selectors and localStorage persistence
  lib/
    pdf.ts                Local PDF text extraction and sample invoice generation
    parse.ts              Rule-based invoice parsing, CSV parsing and column detection
    validation.ts         Deterministic control engine and duplicate detection
    stats.ts              Dashboard indicators
    exporters.ts          CSV, Excel and PDF report generation
    format.ts             French formatting helpers and labels
    demoData.ts           Fictional invoices and historical records for the demo
  pages/                  Dashboard, Import, Documents, DocumentDetail, Export, Demo
  components/             Shell, DocumentTable, ActivityChart, UI kit, icons
```

## Privacy by design

- Documents are read, parsed and exported **locally**; no file, field or statistic is sent to a server.
- The workspace lives in the browser's `localStorage` (key `nexora.document-ai.v2`), so a single browser holds a single workspace.
- Fictional demo records are labelled as such, and the generated sample PDF carries a footer stating that it is not a real invoice.
- The HTML shell is marked `noindex, nofollow`.

## Scope and limitations

- **Not an accounting system.** NEXORA is a processing and review demonstrator, not a ledger, and it does not connect to an ERP or a bank.
- **Native PDF text only.** Scanned documents need OCR — out of scope today — so they are rejected with an explanation and must be entered manually.
- **Heuristic extraction.** Rules cover common French invoice layouts; unusual templates may need manual correction. That is exactly why every field is reviewable.
- **Single-user, single-browser.** There is no authentication, no multi-user workflow and no server-side database.
- **French context.** Currency, VAT rates and approval threshold are set for France.

## Author

**Alexis Pidoux**
GitHub: [@alexispidoux](https://github.com/alexispidoux)

No licence file has been added yet: the code is © Alexis Pidoux, all rights reserved.
