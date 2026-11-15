import { Capacitor, registerPlugin } from '@capacitor/core';
import { parseCarfax, type ExtractedDocument } from './carfax';
import { readPackage, type ImportPackage } from './format';
const Files = registerPlugin<{
  pickDocument(): Promise<ExtractedDocument>;
  cancelDocument(): Promise<void>;
}>('StewardFiles');
export async function cancelNativeDocument() {
  await Files.cancelDocument();
}
export const nativeDocumentImport = () => Capacitor.getPlatform() === 'ios';
export async function pickNativeDocument(): Promise<ImportPackage | null> {
  return packageFromDocument(await Files.pickDocument());
}
export async function packageFromDocument(
  document: ExtractedDocument,
): Promise<ImportPackage | null> {
  if (document.canceled) return null;
  if (document.json !== undefined) return readPackage(document.json);
  if (
    /CARFAX Car Care|Service History\s*[-–]\s*CARFAX/i.test(
      document.pages.map((p) => p.text).join('\n'),
    )
  )
    return { format: 'steward-profile-import', version: 1, groups: [parseCarfax(document)] };
  // Other documents can be retained as a reviewed reference, not guessed structured facts.
  const text = document.pages.map((p) => `Page ${p.page}\n${p.text}`).join('\n\n');
  if (text.length > 50000)
    throw new Error(
      'This reference is too long. Use a shorter document or a reviewed JSON import.',
    );
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const sourceId =
    'Local document ' +
    Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  return {
    format: 'steward-profile-import',
    version: 1,
    groups: [
      {
        key: 'reference',
        kind: 'home',
        label: 'Home document reference',
        sourceName: document.name,
        sourceId,
        asOf: null,
        warnings: [
          ...document.warnings,
          'This layout has no verified structured parser. Text is saved only as a reference; it will not establish component ages or maintenance schedules. Use a reviewed Steward JSON file for structured property facts.',
        ],
        records: [
          {
            kind: 'note',
            date: null,
            mileage: null,
            provider: '',
            title: 'Document reference',
            services: [],
            factKey: 'document-reference',
            factValue: '',
            pages: document.pages.map((p) => p.page),
            notes: text,
          },
        ],
      },
    ],
  };
}
