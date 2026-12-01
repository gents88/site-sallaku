/**
 * Dal fallimento di una ricerca alla chiave di traduzione del messaggio da mostrare.
 * Il backend risponde in inglese ("The source took too long to respond"): all'utente non va mai mostrato il testo
 * grezzo, in un sito in sette lingue.
 */
export function searchErrorKey(err: unknown): string {
  const e = err as { status?: number; error?: { message?: string | string[] } } | null | undefined;
  const status = e?.status;
  const raw = e?.error?.message;
  const message = (Array.isArray(raw) ? raw.join(' ') : raw ?? '').toLowerCase();

  if (status === 0) return 'pdf_search.err_network';
  if (status === 400 && message.includes('at least')) return 'pdf_search.err_query_short';
  if (status === 400 && message.includes('at most')) return 'pdf_search.err_query_long';
  if (status === 429) return 'pdf_search.err_rate_limit';
  if (status === 503) return 'pdf_search.err_unavailable';
  return 'pdf_search.err_search';
}
