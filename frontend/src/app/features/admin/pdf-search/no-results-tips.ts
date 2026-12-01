/**
 * Ricerche alternative da proporre quando non c'è nessun risultato: meno parole, senza accenti né punteggiatura.
 * Restano fuori quelle uguali all'originale, troppo corte o già proposte.
 */
export function suggestQueries(query: string, max = 3): string[] {
  const original = query.trim().replace(/\s+/g, ' ');
  const out: string[] = [];
  const add = (q: string) => {
    const v = q.trim().replace(/\s+/g, ' ');
    if (v.length >= 2 && v.toLowerCase() !== original.toLowerCase() && !out.some((o) => o.toLowerCase() === v.toLowerCase())) out.push(v);
  };

  // Senza accenti e punteggiatura ("Saint-Exupéry" → "Saint Exupery").
  const plain = original.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ');
  add(plain);

  const words = plain.split(/\s+/).filter(Boolean);
  if (words.length >= 3) add(words.slice(0, 2).join(' '));
  if (words.length >= 2) add(words.slice(0, -1).join(' '));
  return out.slice(0, max);
}
