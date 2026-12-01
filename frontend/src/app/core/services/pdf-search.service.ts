import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpEventType, HttpResponse } from '@angular/common/http';
import { Observable, map, filter, tap, finalize, catchError, throwError } from 'rxjs';
import { environment } from '@env/environment';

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
  /** False when the source blocks iframe embedding outright (e.g. PMC) — show a download-only state instead of an iframe. */
  previewable: boolean;
  /** Scan resolution (pixels/inch) for physical-book scans — currently only ever set for Internet Archive, and only when its own scanning pipeline recorded one. Always null for native digital PDFs (Gutenberg/arXiv/PMC). */
  scanPpi: number | null;
  /** 'uncertain': fonte senza copertina né pagine o scansione a bassa risoluzione — l'anteprima potrebbe non aprirsi bene. */
  reliability?: 'uncertain';
}

export interface PdfSearchOutcome {
  results: PdfSearchResult[];
  /** Fonti che non hanno risposto in tempo: i risultati possono essere incompleti. */
  failedSources: PdfSource[];
}

@Injectable({ providedIn: 'root' })
export class PdfSearchService {
  private readonly api = `${environment.apiUrl}/pdf-search`;
  private readonly http = inject(HttpClient);

  readonly isLoading = signal<boolean>(false);
  /** Avanzamento del download del PDF in corso, da 0 a 100; null se la dimensione non è nota (o nessun download). */
  readonly downloadProgress = signal<number | null>(null);

  search(query: string): Observable<PdfSearchOutcome> {
    this.isLoading.set(true);
    return this.http
      .get<{ results: PdfSearchResult[]; failedSources?: PdfSource[] }>(this.api, { params: { q: query } })
      .pipe(
        map((res) => ({ results: res.results ?? [], failedSources: res.failedSources ?? [] })),
        finalize(() => this.isLoading.set(false)),
        catchError((err) => throwError(() => err)),
      );
  }

  /**
   * Fetches a result's PDF bytes for handoff to the Workspace tool. Gutenberg
   * results already point at our own backend (CORS already open to this
   * frontend), but Internet Archive/arXiv/PMC don't send
   * Access-Control-Allow-Origin on the file itself — those go through our
   * `/pdf-search/proxy` relay instead, which does.
   */
  downloadBlob(result: PdfSearchResult): Observable<Blob> {
    const url = result.source === 'gutenberg'
      ? result.pdfUrl
      : `${this.api}/proxy?url=${encodeURIComponent(result.pdfUrl)}`;
    this.downloadProgress.set(null);
    return this.http.get(url, { responseType: 'blob', observe: 'events', reportProgress: true }).pipe(
      tap((event) => {
        if (event.type === HttpEventType.DownloadProgress && event.total) {
          this.downloadProgress.set(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      }),
      filter((event): event is HttpResponse<Blob> => event.type === HttpEventType.Response),
      map((event) => event.body as Blob),
      finalize(() => this.downloadProgress.set(null)),
    );
  }
}
