import type { PdfDocument } from '../../../core/services/pdfjs.service';

// ── Gesti ────────────────────────────────────────────────────────────────────
/** Pizzica con due dita: +1 = ingrandisci di un livello, -1 = riduci, 0 = movimento troppo piccolo. */
export function pinchStep(startDistance: number, endDistance: number): -1 | 0 | 1 {
  if (startDistance <= 0 || endDistance <= 0) return 0;
  const ratio = endDistance / startDistance;
  if (ratio >= 1.2) return 1;
  if (ratio <= 1 / 1.2) return -1;
  return 0;
}

export interface Tap { t: number; x: number; y: number }

/** Due tocchi ravvicinati nel tempo e nello spazio = doppio tocco. */
export function isDoubleTap(prev: Tap | null, cur: Tap, maxMs = 300, maxDistance = 30): boolean {
  if (!prev) return false;
  return cur.t - prev.t <= maxMs && Math.hypot(cur.x - prev.x, cur.y - prev.y) <= maxDistance;
}

// ── Ultima pagina letta per documento ────────────────────────────────────────
const LAST_PAGES_KEY = 'pdf_search_last_pages';
const LAST_PAGES_MAX = 50;

type LastPages = Record<string, number>;

function readLastPages(): LastPages {
  try {
    const raw = localStorage.getItem(LAST_PAGES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}

export function loadLastPage(id: string): number {
  const n = readLastPages()[id];
  return Number.isInteger(n) && n > 1 ? n : 1;
}

/** Salva la pagina; a pagina 1 si toglie la voce. Si tengono gli ultimi 50 documenti. */
export function saveLastPage(id: string, page: number): void {
  try {
    const all = readLastPages();
    delete all[id];
    if (page > 1) all[id] = page;
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - LAST_PAGES_MAX))) delete all[k];
    localStorage.setItem(LAST_PAGES_KEY, JSON.stringify(all));
  } catch { /* memoria piena o non disponibile: si perde solo il segnalibro */ }
}

// ── Testo e indice del PDF ───────────────────────────────────────────────────
/** Minuscolo e senza accenti: "Principè" e "principe" sono la stessa parola per chi cerca. */
export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Cerca un testo in tutte le pagine del PDF e restituisce i numeri di pagina che lo contengono, in ordine.
 * `onMatch` viene chiamato a ogni pagina trovata (così la prima compare subito), `shouldStop` interrompe la ricerca.
 * Un PDF scansionato senza testo non ha nulla da cercare: il risultato è vuoto.
 */
export async function findPagesWithText(
  doc: Pick<PdfDocument, 'numPages' | 'getPage'>,
  query: string,
  opts: { onMatch?: (page: number) => void; shouldStop?: () => boolean } = {},
): Promise<number[]> {
  const needle = normalizeText(query.trim());
  if (needle.length < 2) return [];
  const found: number[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    if (opts.shouldStop?.()) break;
    try {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      page.cleanup?.();
      const text = normalizeText(content.items.map((i) => ('str' in i ? i.str : '')).join(' ').replace(/\s+/g, ' '));
      if (text.includes(needle)) { found.push(n); opts.onMatch?.(n); }
    } catch { /* una pagina illeggibile non ferma la ricerca */ }
  }
  return found;
}

export interface OutlineEntry { title: string; page: number; depth: number }

/** Indice (segnalibri) del PDF, appiattito, con il numero di pagina di ogni voce. Vuoto se il PDF non ne ha. */
export async function loadOutlineEntries(
  doc: Pick<PdfDocument, 'numPages' | 'getOutline' | 'getDestination' | 'getPageIndex'>,
  maxDepth = 3,
  maxEntries = 200,
): Promise<OutlineEntry[]> {
  const out: OutlineEntry[] = [];
  let outline: Awaited<ReturnType<PdfDocument['getOutline']>> | null = null;
  try { outline = await doc.getOutline(); } catch { return []; }
  if (!outline) return [];

  const walk = async (items: NonNullable<typeof outline>, depth: number): Promise<void> => {
    for (const item of items) {
      if (out.length >= maxEntries) return;
      let page = 0;
      try {
        const dest = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest;
        const ref = dest?.[0];
        if (ref !== undefined && ref !== null) {
          page = (typeof ref === 'number' ? ref : await doc.getPageIndex(ref)) + 1;
        }
      } catch { page = 0; }
      if (page >= 1 && page <= doc.numPages && item.title?.trim()) out.push({ title: item.title.trim(), page, depth });
      if (depth < maxDepth && item.items?.length) await walk(item.items, depth + 1);
    }
  };
  await walk(outline, 0);
  return out;
}
