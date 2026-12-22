import type { InvoiceDocument } from '../types';
import { todayISO } from './format';

/** Indicateurs agrégés du dashboard, calculés localement. */
export function computeStats(documents: InvoiceDocument[], issues: Map<string, unknown[]>) {
  const pending = documents.filter((d) => d.status === 'pending');
  const validated = documents.filter((d) => d.status === 'validated');
  const reviewed = documents.filter((d) => d.status === 'review');
  const anomalies = documents.filter((d) => (issues.get(d.id)?.length ?? 0) > 0);
  const totalAmount = documents.reduce((sum, d) => sum + (d.amountTTC ?? 0), 0);
  const validatedAmount = validated.reduce((sum, d) => sum + (d.amountTTC ?? 0), 0);
  const avgConfidence = documents.length
    ? documents.reduce((sum, d) => sum + d.coverage, 0) / documents.length
    : 0;

  return {
    total: documents.length,
    pending: pending.length,
    validated: validated.length,
    reviewed: reviewed.length,
    anomalies: anomalies.length,
    totalAmount,
    validatedAmount,
    avgConfidence,
    todayImports: documents.filter((d) => d.importedAt.slice(0, 10) === todayISO()).length,
    duplicates: documents.filter((d) =>
      (issues.get(d.id) as { code: string }[] | undefined)?.some((i) =>
        i.code.startsWith('duplicate:'),
      ),
    ).length,
  };
}
