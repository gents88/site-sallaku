import DOMPurify from 'dompurify';

/**
 * Ripulisce l'HTML che sta per essere mostrato con `bypassSecurityTrustHtml`: toglie script, gestori di eventi
 * (`onerror=…`), `javascript:` e tag di incorporamento. È la seconda difesa dopo l'escape del convertitore Markdown.
 * Senza DOM (rendering sul server) restituisce una stringa vuota invece di HTML non verificato.
 */
export function sanitizeHtml(html: string): string {
  if (!DOMPurify.isSupported) return '';
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'link', 'meta', 'iframe', 'object', 'embed', 'form'],
  });
}
