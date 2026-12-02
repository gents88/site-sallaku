import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Eccezione voluta: le schermate riservate all'amministratore (che legge l'inglese) mostrano il motivo del server,
 * perché spiega regole di business («At least one admin must remain», «No confirmed subscribers»).
 */
const ADMIN_ONLY = ['features/admin/users-manage/', 'features/admin/newsletter-manage/', 'features/admin/blog-manage/'];

/**
 * Il testo di errore del server è in inglese: i componenti non devono mostrarlo all'utente.
 * Si usa `apiErrorText` / `apiErrorKey` (`shared/utils/api-error.ts`), che scelgono una chiave tradotta.
 */
function components(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) components(p, out);
    else if (name.endsWith('.component.ts')) out.push(p);
  }
  return out;
}

describe('errori delle API nei componenti', () => {
  it('nessun componente legge error.message del server', () => {
    const root = join(process.cwd(), 'src/app');
    const bad = components(root)
      .filter((f) => !ADMIN_ONLY.some((a) => f.includes(a)))
      .filter((f) => /\berr(?:or)?\??\.error\??\.message\b/.test(readFileSync(f, 'utf8')))
      .map((f) => f.replace(root, 'src/app'));
    expect(bad, bad.join('\n')).toEqual([]);
  });
});
