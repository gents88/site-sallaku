import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Regole di igiene dei template, per non reintrodurre problemi già corretti. */
function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if ((/\.html$/.test(name) || /\.component\.ts$/.test(name)) && !name.endsWith('.spec.ts')) out.push(p);
  }
  return out;
}

function templateOf(file: string): string | null {
  const src = readFileSync(file, 'utf8');
  if (file.endsWith('.html')) return src;
  return /template:\s*`([\s\S]*?)`/.exec(src)?.[1] ?? null;
}

describe('igiene dei template', () => {
  const root = join(process.cwd(), 'src/app');
  const all = files(root).map((f) => [f.replace(root, 'src/app'), templateOf(f)] as const).filter(([, t]) => t !== null);

  it('ogni <button> dichiara il tipo (dentro un <form> senza tipo invierebbe il modulo)', () => {
    const bad: string[] = [];
    for (const [file, tpl] of all) {
      for (const m of (tpl as string).matchAll(/<button\b([^>]*)>/g)) {
        if (!/\btype\s*=|\[type\]|\[attr\.type\]/.test(m[1])) bad.push(file);
      }
    }
    expect(bad, [...new Set(bad)].join('\n')).toEqual([]);
  });

  it('niente `$any($event.target).value|checked`: si usano inputValue/inputChecked (shared/utils/dom-event.ts)', () => {
    const bad = all.filter(([, tpl]) => /\$any\(\$event\.target\)\.(value|checked)/.test(tpl as string)).map(([f]) => f);
    expect(bad, bad.join('\n')).toEqual([]);
  });
});
