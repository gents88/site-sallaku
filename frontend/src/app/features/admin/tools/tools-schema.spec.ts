import { describe, expect, it } from 'vitest';
import { labSchemaParts, labToolIdsInRegistry } from './tools-schema';

const ORIGIN = 'https://gentsallaku.it';

describe('dati strutturati di /lab', () => {
  it('contengono gli stessi 17 indirizzi di prima, nello stesso ordine', () => {
    expect(labSchemaParts(ORIGIN).map((p) => p.url)).toEqual([
      'https://gentsallaku.it/lab/pdf-translate', 'https://gentsallaku.it/lab/ai-ppt', 'https://gentsallaku.it/lab/ai-formatter',
      'https://gentsallaku.it/lab/pdf-summary', 'https://gentsallaku.it/lab/convert', 'https://gentsallaku.it/lab/pdf-editor',
      'https://gentsallaku.it/lab/viewer', 'https://gentsallaku.it/lab/editor', 'https://gentsallaku.it/lab/ocr',
      'https://gentsallaku.it/lab/scanner', 'https://gentsallaku.it/lab/pdf-search', 'https://gentsallaku.it/lab/library',
      'https://gentsallaku.it/lab/workspace', 'https://gentsallaku.it/lab/sign-pdf', 'https://gentsallaku.it/lab/compress-pdf',
      'https://gentsallaku.it/lab/image-tools', 'https://gentsallaku.it/lab/qr-code',
    ]);
  });

  it('ogni strumento pubblico del Lab nel registro è nei dati strutturati (nessuno dimenticato)', () => {
    const inSchema = new Set(labSchemaParts(ORIGIN).map((p) => p.url.replace(`${ORIGIN}/lab/`, '')));
    const missing = labToolIdsInRegistry().filter((id) => !inSchema.has(id));
    // l'id nel registro coincide con la parte finale della rotta, tranne «my-files» (escluso a monte)
    expect(missing, `Mancano nei dati strutturati: ${missing.join(', ')}`).toEqual([]);
  });
});
