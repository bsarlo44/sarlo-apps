import { z } from 'zod';
import { validDate } from '../tasks/dates';
const text = z.string().trim().max(2000);
const date = z.string().refine(validDate, 'Invalid calendar date');
export const recordSchema = z
  .object({
    kind: z.enum(['service', 'registration', 'property', 'component', 'note']),
    date: date.nullable(),
    mileage: z.number().int().min(0).max(10000000).nullable(),
    provider: text,
    title: text.min(1),
    services: z.array(text.min(1)).max(100),
    factKey: text.max(80),
    factValue: text,
    pages: z.array(z.number().int().min(1).max(50)).min(1).max(50),
    notes: z.string().max(50000),
  })
  .strict()
  .refine((r) => [...r.services, r.notes].join('\n').length <= 100000, 'Entry text is too long');
export const groupSchema = z
  .object({
    key: text.min(1).max(200),
    kind: z.enum(['vehicle', 'home']),
    label: text.min(1),
    sourceName: text.min(1),
    sourceId: text,
    asOf: date.nullable(),
    warnings: z.array(text).max(100),
    records: z.array(recordSchema).min(1).max(500),
  })
  .strict()
  .superRefine((g, ctx) => {
    if (
      g.records.some((r) =>
        g.kind === 'home'
          ? ['service', 'registration'].includes(r.kind) || r.mileage !== null
          : ['property', 'component'].includes(r.kind),
      )
    )
      ctx.addIssue({ code: 'custom', message: 'Records do not match the profile type.' });
  });
export const importSchema = z
  .object({
    format: z.literal('steward-profile-import'),
    version: z.literal(1),
    groups: z.array(groupSchema).min(1).max(20),
  })
  .strict()
  .refine(
    (p) => new Set(p.groups.map((g) => g.key)).size === p.groups.length,
    'Duplicate group keys',
  );
export type ImportRecord = z.infer<typeof recordSchema>;
export type ImportGroup = z.infer<typeof groupSchema>;
export type ImportPackage = z.infer<typeof importSchema>;
export function readPackage(text: string): ImportPackage {
  if (new TextEncoder().encode(text).length > 2000000) throw new Error('Import exceeds 2 MB.');
  try {
    return importSchema.parse(JSON.parse(text));
  } catch {
    throw new Error(
      'This is not a valid Steward profile import. Use version 1 JSON or a supported CARFAX PDF.',
    );
  }
}
