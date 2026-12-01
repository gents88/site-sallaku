import { describe, expect, it } from 'vitest';
import { searchErrorKey } from './search-error';

describe('searchErrorKey', () => {
  it('rete assente (status 0)', () => expect(searchErrorKey({ status: 0 })).toBe('pdf_search.err_network'));
  it('query troppo corta o troppo lunga', () => {
    expect(searchErrorKey({ status: 400, error: { message: 'q must be at least 2 characters' } })).toBe('pdf_search.err_query_short');
    expect(searchErrorKey({ status: 400, error: { message: ['q must be at most 200 characters'] } })).toBe('pdf_search.err_query_long');
  });
  it('troppe richieste', () => expect(searchErrorKey({ status: 429 })).toBe('pdf_search.err_rate_limit'));
  it('servizio non disponibile', () => expect(searchErrorKey({ status: 503, error: { message: 'The source took too long' } })).toBe('pdf_search.err_unavailable'));
  it('tutto il resto, anche senza dettagli', () => {
    expect(searchErrorKey({ status: 500 })).toBe('pdf_search.err_search');
    expect(searchErrorKey(null)).toBe('pdf_search.err_search');
    expect(searchErrorKey(undefined)).toBe('pdf_search.err_search');
  });
  it('non restituisce mai il testo inglese del server', () => {
    expect(searchErrorKey({ status: 400, error: { message: 'Something unexpected' } })).toBe('pdf_search.err_search');
  });
});
