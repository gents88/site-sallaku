import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Le sette lingue hanno le stesse chiavi e nessun testo vuoto. L'app non carica più l'italiano come lingua di
 * riserva (era un secondo file da circa 240 kB per ogni visitatore non italiano): una chiave mancante in una
 * lingua mostrerebbe il nome della chiave, quindi questo test deve restare verde.
 */
const LANGS = ['it', 'en', 'es', 'fr', 'de', 'pt', 'sq'];

function flat(obj: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

const files = Object.fromEntries(LANGS.map((l) => [l, flat(JSON.parse(readFileSync(join(process.cwd(), 'public/i18n', `${l}.json`), 'utf8')))]));

describe('parità delle traduzioni', () => {
  const base = Object.keys(files['it']);

  for (const lang of LANGS.slice(1)) {
    it(`${lang}: stesse chiavi dell'italiano`, () => {
      const keys = new Set(Object.keys(files[lang]));
      const missing = base.filter((k) => !keys.has(k));
      const extra = [...keys].filter((k) => !(k in files['it']));
      expect(missing, `Mancano in ${lang}: ${missing.slice(0, 10).join(', ')}`).toEqual([]);
      expect(extra, `In più in ${lang}: ${extra.slice(0, 10).join(', ')}`).toEqual([]);
    });
  }

  for (const lang of LANGS) {
    it(`${lang}: nessun testo vuoto dove l'italiano ha un testo`, () => {
      const empty = base.filter((k) => files['it'][k].trim() !== '' && (files[lang][k] ?? '').trim() === '');
      expect(empty, `Vuote in ${lang}: ${empty.slice(0, 10).join(', ')}`).toEqual([]);
    });
  }
});
