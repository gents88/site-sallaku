import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Nei template, `aria-label`, `title`, `alt` e `placeholder` con parole scritte a mano non passano dalla traduzione:
 * in un sito in sette lingue restano in una sola lingua. Devono essere legati a una chiave (`[attr.aria-label]="'…' | translate"`).
 * Nomi propri e simboli sono ammessi.
 */
const ALLOWED = new Set(['LinkedIn', 'GitHub', 'Email', 'GS', 'Facebook', 'X', 'WhatsApp', 'Telegram', 'Gent Sallaku', 'Instagram', 'Gmail', 'PDF', 'QR']);

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(html|component\.ts)$/.test(name) && !name.endsWith('.spec.ts')) out.push(p);
  }
  return out;
}

describe('attributi accessibili fissi nei template', () => {
  it('nessun aria-label/title/alt/placeholder con parole scritte a mano', () => {
    const root = join(process.cwd(), 'src/app');
    const bad: string[] = [];
    for (const file of files(root)) {
      let src = readFileSync(file, 'utf8');
      if (file.endsWith('.ts')) {
        const m = /template:\s*`([\s\S]*?)`/.exec(src);
        if (!m) continue;
        src = m[1];
      }
      src.split('\n').forEach((line, i) => {
        for (const m of line.matchAll(/(?<![\w\[\]().:-])(aria-label|title|alt|placeholder)="([^"{}]*)"/g)) {
          const value = m[2].trim();
          if (!/[A-Za-zÀ-ÿ]{3,}/.test(value) || ALLOWED.has(value) || value.includes('@') || /^(https?:|\/|#|\.\.\.)/.test(value)) continue;
          bad.push(`${file.replace(root, 'src/app')}:${i + 1} ${m[1]}="${value}"`);
        }
      });
    }
    expect(bad, bad.join('\n')).toEqual([]);
  });
});
