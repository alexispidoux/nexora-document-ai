/**
 * Modèle de données du démonstrateur NEXORA Document AI.
 * Toutes les données sont traitées localement dans le navigateur de l'utilisateur.
 */

export type Page = 'dashboard' | 'import' | 'documents' | 'document' | 'export' | 'demo';

export type DocStatus = 'pending' | 'review' | 'validated';

/**
 * Provenance de l'extraction. Elle est affichée dans l'interface : on ne présente
 * jamais des données pré-remplies comme le résultat d'une IA.
 */
export type ExtractionMethod = 'pdf-text' | 'demo' | 'manual';

export type FieldKey =
  | 'supplier'
  | 'invoiceNumber'
  | 'issueDate'
  | 'dueDate'
  | 'amountHT'
  | 'vat'
  | 'amountTTC'
  | 'purchaseOrder';

export interface InvoiceFields {
  supplier: string;
  invoiceNumber: string;
  issueDate: string; // ISO yyyy-mm-dd
  dueDate: string; // ISO yyyy-mm-dd
  amountHT: number | null;
  vat: number | null;
  amountTTC: number | null;
  purchaseOrder: string;
}

export interface InvoiceDocument extends InvoiceFields {
  id: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  importedAt: string; // ISO datetime
  status: DocStatus;
  method: ExtractionMethod;
  /** Message affiché à l'utilisateur sur l'origine et la qualité de l'extraction. */
  extractionNote?: string;
  /** Taux de champs renseignés automatiquement (0 → 1). */
  coverage: number;
  validatedAt?: string;
  /** Document historique du jeu de démonstration (antérieur à la session). */
  seed?: boolean;
  /** Nombre de corrections manuelles enregistrées. */
  edits?: number;
}

export interface Issue {
  code: string;
  severity: 'error' | 'warning';
  field?: FieldKey;
  message: string;
  /** Identifiant du document dont celui-ci semble être le doublon. */
  duplicateOf?: string;
}

export interface Toast {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}
