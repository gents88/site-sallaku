import { beforeEach, describe, expect, it } from 'vitest';
import { findPagesWithText, isDoubleTap, loadLastPage, loadOutlineEntries, normalizeText, pinchStep, saveLastPage } from './reader-tools';

describe('pinchStep', () => {
  it('ingrandisce, riduce o ignora', () => {
    expect(pinchStep(100, 150)).toBe(1);
    expect(pinchStep(100, 60)).toBe(-1);
    expect(pinchStep(100, 110)).toBe(0);
    expect(pinchStep(100, 92)).toBe(0);
    expect(pinchStep(0, 100)).toBe(0);
  });
});

describe('isDoubleTap', () => {
  it('serve un tocco vicino nel tempo e nello spazio', () => {
    expect(isDoubleTap(null, { t: 100, x: 0, y: 0 })).toBe(false);
    expect(isDoubleTap({ t: 0, x: 10, y: 10 }, { t: 200, x: 15, y: 12 })).toBe(true);
    expect(isDoubleTap({ t: 0, x: 10, y: 10 }, { t: 500, x: 10, y: 10 })).toBe(false);
    expect(isDoubleTap({ t: 0, x: 10, y: 10 }, { t: 100, x: 100, y: 10 })).toBe(false);
  });
});

describe('ultima pagina letta', () => {
  beforeEach(() => localStorage.clear());

  it('salva e ritrova la pagina; a pagina 1 la voce sparisce', () => {
    expect(loadLastPage('a')).toBe(1);
    saveLastPage('a', 12);
    expect(loadLastPage('a')).toBe(12);
    saveLastPage('a', 1);
    expect(loadLastPage('a')).toBe(1);
  });

  it('tiene solo gli ultimi 50 documenti', () => {
    for (let i = 0; i < 60; i++) saveLastPage(`doc-${i}`, 5);
    expect(loadLastPage('doc-0')).toBe(1);
    expect(loadLastPage('doc-59')).toBe(5);
    expect(Object.keys(JSON.parse(localStorage.getItem('pdf_search_last_pages')!))).toHaveLength(50);
  });

  it('un valore rovinato non rompe niente', () => {
    localStorage.setItem('pdf_search_last_pages', '{non json');
    expect(loadLastPage('a')).toBe(1);
    saveLastPage('a', 3);
    expect(loadLastPage('a')).toBe(3);
  });
});

describe('normalizeText', () => {
  it('toglie accenti e maiuscole', () => expect(normalizeText('Principè ÉLAN')).toBe('principe elan'));
});

function fakeDoc(pages: string[]) {
  return {
    numPages: pages.length,
    getPage: async (n: number) => ({
      getTextContent: async () => ({ items: pages[n - 1].split(' ').map((str) => ({ str })) }),
      cleanup: () => undefined,
    }),
  };
}

describe('findPagesWithText', () => {
  const doc = fakeDoc(['il piccolo principe', 'capitolo uno', 'il PRINCIPE e la volpe', '']);

  it('trova le pagine, senza badare ad accenti e maiuscole', async () => {
    expect(await findPagesWithText(doc as never, 'principè')).toEqual([1, 3]);
  });
  it('segnala ogni pagina appena trovata', async () => {
    const seen: number[] = [];
    await findPagesWithText(doc as never, 'principe', { onMatch: (p) => seen.push(p) });
    expect(seen).toEqual([1, 3]);
  });
  it('può essere interrotta', async () => {
    let calls = 0;
    const found = await findPagesWithText(doc as never, 'principe', { shouldStop: () => ++calls > 1 });
    expect(found).toEqual([1]);
  });
  it('testi troppo corti o PDF senza testo non danno risultati', async () => {
    expect(await findPagesWithText(doc as never, 'a')).toEqual([]);
    expect(await findPagesWithText(fakeDoc(['', '']) as never, 'principe')).toEqual([]);
  });
  it('una pagina che dà errore non ferma la ricerca', async () => {
    const broken = { numPages: 2, getPage: async (n: number) => { if (n === 1) throw new Error('x'); return fakeDoc(['', 'principe']).getPage(2); } };
    expect(await findPagesWithText(broken as never, 'principe')).toEqual([2]);
  });
});

describe('loadOutlineEntries', () => {
  const doc = {
    numPages: 10,
    getOutline: async () => [
      { title: 'Introduzione', dest: [{ num: 1 }], items: [{ title: 'Premessa', dest: 'p', items: [] }] },
      { title: 'Capitolo 1', dest: [4], items: [] },
      { title: 'Fuori pagina', dest: [99], items: [] },
      { title: '  ', dest: [1], items: [] },
    ],
    getDestination: async () => [{ num: 2 }],
    getPageIndex: async (ref: { num: number }) => ref.num,
  };

  it('appiattisce l\'indice con pagina e livello, scartando le voci non valide', async () => {
    expect(await loadOutlineEntries(doc as never)).toEqual([
      { title: 'Introduzione', page: 2, depth: 0 },
      { title: 'Premessa', page: 3, depth: 1 },
      { title: 'Capitolo 1', page: 5, depth: 0 },
    ]);
  });
  it('senza indice o con errore restituisce una lista vuota', async () => {
    expect(await loadOutlineEntries({ ...doc, getOutline: async () => null } as never)).toEqual([]);
    expect(await loadOutlineEntries({ ...doc, getOutline: async () => { throw new Error('x'); } } as never)).toEqual([]);
  });
});
