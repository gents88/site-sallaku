import { describe, expect, it } from 'vitest';
import { apiErrorKey, apiErrorText } from './api-error';

describe('apiErrorKey', () => {
  it('distingue rete, tempo scaduto, file troppo grande, troppe richieste e servizio non disponibile', () => {
    expect(apiErrorKey({ status: 0 }, 'x.fallback')).toBe('errors.network');
    expect(apiErrorKey({ status: 408 }, 'x.fallback')).toBe('errors.timeout');
    expect(apiErrorKey({ status: 504 }, 'x.fallback')).toBe('errors.timeout');
    expect(apiErrorKey({ status: 413 }, 'x.fallback')).toBe('errors.too_large');
    expect(apiErrorKey({ status: 429 }, 'x.fallback')).toBe('errors.rate_limit');
    expect(apiErrorKey({ status: 503 }, 'x.fallback')).toBe('errors.unavailable');
  });
  it('per gli altri casi usa il messaggio della schermata, mai il testo del server', () => {
    expect(apiErrorKey({ status: 400, error: { message: 'q must be at least 2 characters' } }, 'x.fallback')).toBe('x.fallback');
    expect(apiErrorKey({ status: 500 }, 'x.fallback')).toBe('x.fallback');
    expect(apiErrorKey(null, 'x.fallback')).toBe('x.fallback');
    expect(apiErrorKey(undefined, 'x.fallback')).toBe('x.fallback');
  });
  it('un testo per codice scelto dalla schermata ha la precedenza', () => {
    expect(apiErrorKey({ status: 409 }, 'x.fallback', { 409: 'x.conflict' })).toBe('x.conflict');
    expect(apiErrorKey({ status: 429 }, 'x.fallback', { 429: 'x.slow' })).toBe('x.slow');
  });
  it('apiErrorText traduce la chiave scelta', () => {
    const t = { instant: (k: string) => `T(${k})` } as never;
    expect(apiErrorText({ status: 0 }, t, 'x.fallback')).toBe('T(errors.network)');
  });
});
