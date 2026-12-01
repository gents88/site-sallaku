import { Injectable, Logger } from '@nestjs/common';
import { InternetArchiveProvider } from './providers/internet-archive.provider';
import { GutenbergProvider } from './providers/gutenberg.provider';
import { ArxivProvider } from './providers/arxiv.provider';
import { PmcProvider } from './providers/pmc.provider';
import { ZenodoProvider } from './providers/zenodo.provider';
import { WikimediaProvider } from './providers/wikimedia.provider';
import { PdfSearchProvider, PdfSearchResult, PdfSource } from './interfaces/pdf-search-result.interface';

// 20, not 12: the frontend's source filter (books / papers) narrows this
// same result set client-side, so a wider pool keeps each filtered view from
// looking sparse.
const DEFAULT_LIMIT = 30;

/** Tempo massimo di attesa comune: una fonte lenta non deve bloccare tutte le altre (i suoi risultati arrivano dopo, e si saltano). */
export const SEARCH_DEADLINE_MS = 7_000;
/** Le stesse ricerche si ripetono (link condivisi, "indietro"): si riusano i risultati completi per 10 minuti. */
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX = 100;
/** Un risultato "incerto" scende di tre posti rispetto a uno affidabile della stessa fonte. */
const UNCERTAIN_PENALTY = 3;
/** Sotto questa risoluzione (pixel per pollice) una scansione si legge male: stessa soglia dell'etichetta "bassa" nel frontend. */
const LOW_SCAN_PPI = 150;

export interface PdfSearchOutcome {
  results: PdfSearchResult[];
  /** Fonti che non hanno risposto in tempo o hanno dato errore: i risultati possono essere incompleti. */
  failedSources: PdfSource[];
}

/** Wikimedia Commons non dà copertina né pagine, e molti file sono scansioni con pagine vuote; le scansioni a bassa risoluzione si leggono male. */
function reliabilityOf(r: PdfSearchResult): PdfSearchResult['reliability'] {
  if (r.source === 'wikimedia') return 'uncertain';
  if (r.scanPpi !== null && r.scanPpi < LOW_SCAN_PPI) return 'uncertain';
  return undefined;
}

@Injectable()
export class PdfSearchService {
  private readonly logger = new Logger(PdfSearchService.name);
  private readonly providers: PdfSearchProvider[];

  constructor(
    internetArchive: InternetArchiveProvider,
    gutenberg: GutenbergProvider,
    arxiv: ArxivProvider,
    pmc: PmcProvider,
    zenodo: ZenodoProvider,
    wikimedia: WikimediaProvider,
  ) {
    this.providers = [internetArchive, gutenberg, arxiv, pmc, zenodo, wikimedia];
  }

  private readonly cache = new Map<string, { at: number; value: PdfSearchOutcome }>();

  async search(query: string, limit: number = DEFAULT_LIMIT, deadlineMs: number = SEARCH_DEADLINE_MS): Promise<PdfSearchOutcome> {
    const key = `${limit}:${query.trim().toLowerCase()}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

    // Over-fetch per provider so a shared limit still gets contributions from every source instead of one
    // provider's results crowding out the others, and so per-item attrition (restricted items, slow/failed
    // metadata lookups) doesn't visibly shrink the result count under real network conditions.
    const perProvider = Math.ceil(limit / this.providers.length) + 6;
    const failed = new Set<PdfSource>();
    const lists: PdfSearchResult[][] = this.providers.map(() => []);

    await Promise.all(this.providers.map(async (provider, i) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), deadlineMs); });
      try {
        const list = await Promise.race([provider.search(query, perProvider, { onFailure: () => failed.add(provider.source) }), timeout]);
        if (list === null) {
          failed.add(provider.source);
          this.logger.warn(`Provider ${provider.source} did not answer within ${deadlineMs} ms`);
        } else {
          lists[i] = list;
        }
      } catch (err) {
        failed.add(provider.source);
        this.logger.warn(`Provider ${provider.source} failed: ${(err as Error).message}`);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }));

    // Come prima, alternanza tra le fonti (a parità di posizione vince l'ordine delle fonti), ma i risultati
    // "incerti" scendono di qualche posto: un file di Commons senza copertina non passa avanti a uno con copertina.
    const ranked: Array<{ result: PdfSearchResult; score: number; provider: number; index: number }> = [];
    lists.forEach((list, provider) => list.forEach((raw, index) => {
      const reliability = reliabilityOf(raw);
      const result = reliability ? { ...raw, reliability } : raw;
      ranked.push({ result, score: index + (reliability ? UNCERTAIN_PENALTY : 0), provider, index });
    }));
    ranked.sort((a, b) => a.score - b.score || a.provider - b.provider || a.index - b.index);

    const outcome: PdfSearchOutcome = {
      results: ranked.slice(0, limit).map((r) => r.result),
      failedSources: this.providers.map((p) => p.source).filter((s) => failed.has(s)),
    };

    // Solo risposte complete e non vuote: una fonte che ha fallito non deve restare "fallita" per 10 minuti.
    if (outcome.failedSources.length === 0 && outcome.results.length > 0) {
      this.cache.set(key, { at: Date.now(), value: outcome });
      if (this.cache.size > CACHE_MAX) this.cache.delete(this.cache.keys().next().value as string);
    }
    return outcome;
  }
}
