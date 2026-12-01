import { describe, expect, it } from 'vitest';
import { suggestQueries } from './no-results-tips';

describe('suggestQueries', () => {
  it('toglie accenti e punteggiatura', () => {
    expect(suggestQueries('Saint-Exupéry')).toEqual(['Saint Exupery', 'Saint']);
  });
  it('propone meno parole', () => {
    expect(suggestQueries('il piccolo principe edizione illustrata')).toEqual(['il piccolo', 'il piccolo principe edizione']);
  });
  it('con due parole toglie l\'ultima', () => {
    expect(suggestQueries('piccolo principe')).toEqual(['piccolo']);
  });
  it('una sola parola semplice non ha alternative', () => {
    expect(suggestQueries('pinocchio')).toEqual([]);
  });
  it('non ripete la ricerca originale né duplicati, e rispetta il massimo', () => {
    expect(suggestQueries('  Pinocchio  ')).toEqual([]);
    expect(suggestQueries('a b c d e f', 2)).toHaveLength(2);
  });
  it('scarta le alternative troppo corte', () => {
    expect(suggestQueries('x y')).toEqual([]);
  });
});
