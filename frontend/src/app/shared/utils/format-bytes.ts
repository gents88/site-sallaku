/**
 * Dimensione di un file in forma leggibile: «820 B», «4,2 KB» (un decimale sotto 10), «512 KB», «1.25 MB», «2.3 GB».
 * Valori non validi o negativi → «—». Unica versione per tutta l'app (prima ce n'erano 8, con arrotondamenti diversi).
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(2) : mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  return `${gb < 10 ? gb.toFixed(2) : gb.toFixed(1)} GB`;
}
