import type { TranslateService } from '@ngx-translate/core';

/**
 * Dal fallimento di una chiamata API alla chiave di traduzione del messaggio per l'utente.
 * Il server risponde in inglese ("The source took too long to respond"): quel testo non va mai mostrato.
 * Qui si distinguono solo i casi che l'utente può capire e a cui può rimediare (rete, tempo scaduto, file troppo
 * grande, troppe richieste, servizio non disponibile); tutto il resto usa il messaggio specifico della schermata.
 * `byStatus` permette a una schermata di dare un testo proprio a un codice (es. 409 «già registrato»).
 */
export function apiErrorKey(err: unknown, fallbackKey: string, byStatus: Record<number, string> = {}): string {
  const status = (err as { status?: number } | null | undefined)?.status;
  if (status !== undefined && byStatus[status]) return byStatus[status];
  if (status === 0) return 'errors.network';
  if (status === 408 || status === 504) return 'errors.timeout';
  if (status === 413) return 'errors.too_large';
  if (status === 429) return 'errors.rate_limit';
  if (status === 502 || status === 503) return 'errors.unavailable';
  return fallbackKey;
}

export function apiErrorText(err: unknown, translate: TranslateService, fallbackKey: string, byStatus: Record<number, string> = {}): string {
  return translate.instant(apiErrorKey(err, fallbackKey, byStatus));
}
