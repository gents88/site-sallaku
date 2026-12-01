export type PdfSource = 'internet_archive' | 'gutenberg' | 'arxiv' | 'pmc' | 'zenodo' | 'wikimedia';

export interface PdfSearchResult {
  id: string;
  title: string;
  author: string;
  year: string;
  source: PdfSource;
  sourceLabel: string;
  pdfUrl: string;
  coverUrl: string | null;
  detailsUrl: string;
  /** False when the source's own server refuses iframe embedding outright (e.g. PMC sends X-Frame-Options: DENY) — the frontend must skip the preview iframe and go straight to a download link. */
  previewable: boolean;
  /**
   * Scan resolution in pixels per inch, for sources that are physical-book
   * scans (currently only Internet Archive). Only meaningful there — arXiv,
   * PMC and Gutenberg-generated PDFs are native digital documents, never
   * scans, so this is always null for them. Also null on Internet Archive
   * itself when the item was uploaded as a ready-made PDF rather than run
   * through IA's own scanning pipeline — the field simply isn't recorded.
   */
  scanPpi: number | null;
  /**
   * Quanto ci si può fidare che il file si apra e si legga bene. 'uncertain' = fonte senza copertina né numero di
   * pagine (Wikimedia Commons) o scansione a bassa risoluzione: il frontend mostra "Anteprima non garantita" e il
   * risultato viene dopo gli altri. Assente = nessun motivo di dubbio.
   */
  reliability?: 'uncertain';
}

/** Canale con cui una fonte dice "non ho potuto rispondere" (errore o tempo scaduto) senza lanciare eccezioni. */
export interface PdfSearchContext {
  onFailure(): void;
}

export interface PdfSearchProvider {
  readonly source: PdfSource;
  search(query: string, limit: number, ctx?: PdfSearchContext): Promise<PdfSearchResult[]>;
}
