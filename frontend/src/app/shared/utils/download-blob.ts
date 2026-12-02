/**
 * Avvia il download di un file creato nel browser.
 * L'URL temporaneo si revoca dopo qualche secondo e non subito: su Safari/iOS il download parte in modo
 * asincrono e un `revokeObjectURL` immediato lo annulla (file vuoto o «impossibile scaricare»).
 */
export function downloadBlob(blob: Blob, filename: string, revokeAfterMs = 4000): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), revokeAfterMs);
}
