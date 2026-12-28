import { z } from 'zod';
import { money } from './catalog';
export const compositionCell = z.object({ value: z.union([z.string(), z.number()]), kind: z.enum(['text','number','money']) });
export const compositionSchema = z.object({
  extras: z.array(z.object({ label: z.string(), code: z.string(), value: z.number() })).optional(),
  sections: z.array(z.object({ title: z.string(), rows: z.array(z.object({ cells: z.record(z.string(), compositionCell), header: z.boolean() })), notes: z.array(z.string()) })),
  account: z.object({ title: z.string(), headers: z.array(z.string()), rows: z.array(z.object({ label: z.string(), amount: compositionCell, emphasis: z.boolean() })) }).nullable(),
  incidents: z.object({ title: z.string(), headers: z.array(z.string()), rows: z.array(z.array(compositionCell)) }).nullable(),
});
export type CompositionCell = z.infer<typeof compositionCell>;
export function formatCompositionCell(cell: CompositionCell | undefined): string {
  if (!cell || cell.value === '') return '—';
  if (typeof cell.value === 'string') return cell.value;
  if (cell.kind === 'money') return money(cell.value);
  if (Number.isInteger(cell.value) && cell.value >= 10000000) return String(cell.value);
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 8 }).format(cell.value);
}
export function sectionColumns(rows: { cells: Record<string, CompositionCell> }[]): string[] {
  return [...new Set(rows.flatMap(r => Object.keys(r.cells)))].sort((a,b) => Number(a)-Number(b));
}
/** Honorários adicionais do cabeçalho da planilha, além de hospitalar, médico e anestesia. */
export function extraFees(data: unknown) {
  const parsed = compositionSchema.safeParse(data);
  return parsed.success ? parsed.data.extras ?? [] : [];
}
