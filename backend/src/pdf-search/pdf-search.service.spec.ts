import { PdfSearchService } from './pdf-search.service';
import { InternetArchiveProvider } from './providers/internet-archive.provider';
import { GutenbergProvider } from './providers/gutenberg.provider';
import { ArxivProvider } from './providers/arxiv.provider';
import { PmcProvider } from './providers/pmc.provider';
import { ZenodoProvider } from './providers/zenodo.provider';
import { WikimediaProvider } from './providers/wikimedia.provider';
import { PdfSearchResult } from './interfaces/pdf-search-result.interface';

function makeResult(source: PdfSearchResult['source'], id: string): PdfSearchResult {
  return {
    id, title: `Title ${id}`, author: '', year: '', source, sourceLabel: source,
    pdfUrl: `https://example.com/${id}.pdf`, coverUrl: null, detailsUrl: `https://example.com/${id}`,
    previewable: true, scanPpi: null,
  };
}

describe('PdfSearchService', () => {
  let service: PdfSearchService;
  let internetArchive: jest.Mocked<Pick<InternetArchiveProvider, 'search' | 'source'>>;
  let gutenberg: jest.Mocked<Pick<GutenbergProvider, 'search' | 'source'>>;
  let arxiv: jest.Mocked<Pick<ArxivProvider, 'search' | 'source'>>;
  let pmc: jest.Mocked<Pick<PmcProvider, 'search' | 'source'>>;
  let zenodo: jest.Mocked<Pick<ZenodoProvider, 'search' | 'source'>>;
  let wikimedia: jest.Mocked<Pick<WikimediaProvider, 'search' | 'source'>>;

  beforeEach(() => {
    internetArchive = { source: 'internet_archive', search: jest.fn().mockResolvedValue([]) };
    gutenberg = { source: 'gutenberg', search: jest.fn().mockResolvedValue([]) };
    arxiv = { source: 'arxiv', search: jest.fn().mockResolvedValue([]) };
    pmc = { source: 'pmc', search: jest.fn().mockResolvedValue([]) };
    zenodo = { source: 'zenodo', search: jest.fn().mockResolvedValue([]) };
    wikimedia = { source: 'wikimedia', search: jest.fn().mockResolvedValue([]) };

    service = new PdfSearchService(
      internetArchive as unknown as InternetArchiveProvider,
      gutenberg as unknown as GutenbergProvider,
      arxiv as unknown as ArxivProvider,
      pmc as unknown as PmcProvider,
      zenodo as unknown as ZenodoProvider,
      wikimedia as unknown as WikimediaProvider,
    );
  });

  it('aggregates results from every provider', async () => {
    internetArchive.search.mockResolvedValue([makeResult('internet_archive', 'ia-1')]);
    gutenberg.search.mockResolvedValue([makeResult('gutenberg', 'gb-1')]);
    arxiv.search.mockResolvedValue([makeResult('arxiv', 'ax-1')]);
    pmc.search.mockResolvedValue([makeResult('pmc', 'pmc-1')]);
    zenodo.search.mockResolvedValue([makeResult('zenodo', 'zn-1')]);
    wikimedia.search.mockResolvedValue([makeResult('wikimedia', 'wm-1')]);

    const { results } = await service.search('query');

    expect(results.map((r) => r.id).sort()).toEqual(['ax-1', 'gb-1', 'ia-1', 'pmc-1', 'wm-1', 'zn-1']);
  });

  it('slices the combined results down to the requested limit', async () => {
    internetArchive.search.mockResolvedValue([makeResult('internet_archive', 'a'), makeResult('internet_archive', 'b')]);
    gutenberg.search.mockResolvedValue([makeResult('gutenberg', 'c'), makeResult('gutenberg', 'd')]);

    const { results } = await service.search('query', 3);

    expect(results).toHaveLength(3);
  });

  it('over-fetches per provider beyond an even split of the limit, to absorb per-item attrition', async () => {
    await service.search('query', 20);

    // 6 providers, limit 20 → an even split would be ~4 each; the service adds
    // headroom (+6) so restricted/failed items don't visibly shrink the total.
    const perProviderArg = internetArchive.search.mock.calls[0][1];
    expect(perProviderArg).toBeGreaterThan(4);
  });

  it('keeps returning the other providers’ results when one provider rejects', async () => {
    internetArchive.search.mockRejectedValue(new Error('Internet Archive timed out'));
    gutenberg.search.mockResolvedValue([makeResult('gutenberg', 'gb-1')]);

    const { results } = await service.search('query');

    expect(results).toEqual([makeResult('gutenberg', 'gb-1')]);
  });

  it('returns an empty array when every provider rejects', async () => {
    internetArchive.search.mockRejectedValue(new Error('down'));
    gutenberg.search.mockRejectedValue(new Error('down'));
    arxiv.search.mockRejectedValue(new Error('down'));
    pmc.search.mockRejectedValue(new Error('down'));
    zenodo.search.mockRejectedValue(new Error('down'));
    wikimedia.search.mockRejectedValue(new Error('down'));

    const { results } = await service.search('query');

    expect(results).toEqual([]);
  });

  it('interleaves sources so late providers are not cut off by a small limit', async () => {
    const many = (source: PdfSearchResult['source'], prefix: string) =>
      Array.from({ length: 10 }, (_, i) => makeResult(source, `${prefix}-${i}`));
    internetArchive.search.mockResolvedValue(many('internet_archive', 'ia'));
    gutenberg.search.mockResolvedValue(many('gutenberg', 'gb'));
    arxiv.search.mockResolvedValue(many('arxiv', 'ax'));
    zenodo.search.mockResolvedValue(many('zenodo', 'zn'));

    const { results } = await service.search('query', 8);

    // Con una semplice concatenazione arXiv e Zenodo non comparirebbero affatto.
    expect(results.map((r) => r.source)).toEqual([
      'internet_archive', 'gutenberg', 'arxiv', 'zenodo',
      'internet_archive', 'gutenberg', 'arxiv', 'zenodo',
    ]);
  });

  describe('qualità, fonti mancanti e cache', () => {
    it('segna come incerti Wikimedia e le scansioni a bassa risoluzione, non gli altri', async () => {
      internetArchive.search.mockResolvedValue([
        { ...makeResult('internet_archive', 'ia-low'), scanPpi: 100 },
        { ...makeResult('internet_archive', 'ia-hd'), scanPpi: 400 },
      ]);
      wikimedia.search.mockResolvedValue([makeResult('wikimedia', 'wm-1')]);

      const { results } = await service.search('query');
      const byId = Object.fromEntries(results.map((r) => [r.id, r.reliability]));

      expect(byId['ia-low']).toBe('uncertain');
      expect(byId['wm-1']).toBe('uncertain');
      expect(byId['ia-hd']).toBeUndefined();
    });

    it('i risultati incerti scendono di posto ma restano nell\'elenco', async () => {
      wikimedia.search.mockResolvedValue([makeResult('wikimedia', 'wm-0')]);
      internetArchive.search.mockResolvedValue(Array.from({ length: 6 }, (_, i) => makeResult('internet_archive', `ia-${i}`)));

      const { results } = await service.search('query', 30);
      const ids = results.map((r) => r.id);

      expect(ids.indexOf('wm-0')).toBeGreaterThan(ids.indexOf('ia-2'));
      expect(ids).toContain('wm-0');
    });

    it('elenca le fonti che hanno dichiarato un errore o sono andate in errore', async () => {
      arxiv.search.mockImplementation(async (_q, _l, ctx) => { ctx?.onFailure(); return []; });
      pmc.search.mockRejectedValue(new Error('down'));
      gutenberg.search.mockResolvedValue([makeResult('gutenberg', 'gb-1')]);

      const out = await service.search('query');

      expect(out.failedSources).toEqual(['arxiv', 'pmc']);
      expect(out.results.map((r) => r.id)).toEqual(['gb-1']);
    });

    it('non aspetta oltre il tempo massimo: la fonte lenta risulta mancante, le altre rispondono', async () => {
      zenodo.search.mockReturnValue(new Promise(() => { /* non risponde mai */ }));
      gutenberg.search.mockResolvedValue([makeResult('gutenberg', 'gb-1')]);

      const started = Date.now();
      const out = await service.search('query', 30, 50);

      expect(Date.now() - started).toBeLessThan(1000);
      expect(out.failedSources).toEqual(['zenodo']);
      expect(out.results.map((r) => r.id)).toEqual(['gb-1']);
    });

    it('riusa i risultati completi per la stessa ricerca, anche con maiuscole diverse', async () => {
      gutenberg.search.mockResolvedValue([makeResult('gutenberg', 'gb-1')]);

      await service.search('Piccolo Principe');
      await service.search('  piccolo principe ');

      expect(gutenberg.search).toHaveBeenCalledTimes(1);
    });

    it('non salva in cache una risposta con fonti mancanti né una vuota', async () => {
      arxiv.search.mockImplementation(async (_q, _l, ctx) => { ctx?.onFailure(); return []; });
      gutenberg.search.mockResolvedValue([makeResult('gutenberg', 'gb-1')]);
      await service.search('uno');
      await service.search('uno');
      expect(gutenberg.search).toHaveBeenCalledTimes(2);

      gutenberg.search.mockResolvedValue([]);
      arxiv.search.mockResolvedValue([]);
      await service.search('due');
      await service.search('due');
      expect(gutenberg.search).toHaveBeenCalledTimes(4);
    });
  });
});
