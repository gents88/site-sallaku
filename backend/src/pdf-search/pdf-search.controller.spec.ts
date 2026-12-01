import { FeatureUnavailableException } from '../common/settings/feature-flags';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { PdfSearchController } from './pdf-search.controller';
import { PdfSearchService } from './pdf-search.service';
import { GutenbergProvider } from './providers/gutenberg.provider';
import { PdfSearchResult } from './interfaces/pdf-search-result.interface';

function makeResult(overrides: Partial<PdfSearchResult> = {}): PdfSearchResult {
  return {
    id: 'r-1', title: 'Title', author: '', year: '', source: 'internet_archive', sourceLabel: 'Internet Archive',
    pdfUrl: 'https://archive.org/download/x/x.pdf', coverUrl: null, detailsUrl: 'https://archive.org/details/x',
    previewable: true, scanPpi: null,
    ...overrides,
  };
}

function mockResponse(): jest.Mocked<Pick<Response, 'setHeader' | 'removeHeader' | 'send'>> {
  return { setHeader: jest.fn(), removeHeader: jest.fn(), send: jest.fn() };
}

function jsonUpstream(body: unknown, ok = true, status = 200, contentType = 'application/pdf') {
  return {
    ok, status,
    headers: { get: (name: string) => (name === 'content-type' ? contentType : null) },
    arrayBuffer: () => Promise.resolve(body as ArrayBuffer),
  } as unknown as Response;
}

function redirectUpstream(location: string, status = 302) {
  return {
    ok: false, status,
    headers: { get: (name: string) => (name === 'location' ? location : null) },
  } as unknown as Response;
}

/** Upstream con body in streaming e content-length assente/falso. */
function streamingUpstream(chunks: number[], contentLength: string | null = null) {
  let i = 0;
  const cancel = jest.fn().mockResolvedValue(undefined);
  return {
    upstream: {
      ok: true, status: 200,
      headers: { get: (name: string) => (name === 'content-type' ? 'application/pdf' : name === 'content-length' ? contentLength : null) },
      body: {
        getReader: () => ({
          read: () => Promise.resolve(i < chunks.length ? { done: false, value: new Uint8Array(chunks[i++]) } : { done: true, value: undefined }),
          cancel,
        }),
      },
    } as unknown as Response,
    cancel,
  };
}

describe('PdfSearchController', () => {
  let controller: PdfSearchController;
  let service: jest.Mocked<Pick<PdfSearchService, 'search'>>;
  let gutenbergProvider: jest.Mocked<Pick<GutenbergProvider, 'fetchAsPdf'>>;
  let config: jest.Mocked<Pick<ConfigService, 'get'>>;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    service = { search: jest.fn().mockResolvedValue([]) };
    gutenbergProvider = { fetchAsPdf: jest.fn().mockResolvedValue(Buffer.from('pdf-bytes')) };
    config = { get: jest.fn().mockReturnValue('https://gentsallaku.it') };
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    controller = new PdfSearchController(
      service as unknown as PdfSearchService,
      gutenbergProvider as unknown as GutenbergProvider,
      config as unknown as ConfigService,
    );
  });

  afterEach(() => jest.resetAllMocks());

  describe('search', () => {
    const req = { protocol: 'https', get: () => 'api.gentsallaku.it' } as unknown as Request;

    it('rejects a query shorter than 2 characters', async () => {
      await expect(controller.search('a', req)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a query longer than 200 characters', async () => {
      await expect(controller.search('a'.repeat(201), req)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an undefined query', async () => {
      await expect(controller.search(undefined, req)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('resolves a relative pdfUrl (Gutenberg) to an absolute URL using the request host', async () => {
      service.search.mockResolvedValue({ results: [makeResult({ source: 'gutenberg', pdfUrl: '/api/v1/pdf-search/gutenberg/42' })], failedSources: [] });

      const { results } = await controller.search('piccolo principe', req);

      expect(results[0].pdfUrl).toBe('https://api.gentsallaku.it/api/v1/pdf-search/gutenberg/42');
    });

    it('in produzione ignora l\'header Host del client e usa l\'origine configurata', async () => {
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        config.get.mockReturnValue('https://gentsallaku.it/api/v1');
        service.search.mockResolvedValue({ results: [makeResult({ source: 'gutenberg', pdfUrl: '/api/v1/pdf-search/gutenberg/42' })], failedSources: [] });
        const forged = { protocol: 'https', get: () => 'evil.example' } as unknown as Request;

        const { results } = await controller.search('piccolo principe', forged);

        expect(results[0].pdfUrl).toBe('https://gentsallaku.it/api/v1/pdf-search/gutenberg/42');
      } finally {
        process.env.NODE_ENV = previous;
      }
    });

    it('passa al client le fonti che non hanno risposto', async () => {
      service.search.mockResolvedValue({ results: [makeResult({})], failedSources: ['wikimedia', 'arxiv'] });

      const body = await controller.search('piccolo principe', req);

      expect(body.failedSources).toEqual(['wikimedia', 'arxiv']);
    });

    it('leaves an already-absolute pdfUrl (Internet Archive) untouched', async () => {
      service.search.mockResolvedValue({ results: [makeResult({ pdfUrl: 'https://archive.org/download/x/x.pdf' })], failedSources: [] });

      const { results } = await controller.search('piccolo principe', req);

      expect(results[0].pdfUrl).toBe('https://archive.org/download/x/x.pdf');
    });
  });

  describe('gutenbergPdf', () => {
    it('rejects a non-numeric id', async () => {
      await expect(controller.gutenbergPdf('not-a-number', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('serves the PDF and overrides the framing headers Helmet sets by default', async () => {
      const res = mockResponse();

      await controller.gutenbergPdf('42', res as unknown as Response);

      expect(gutenbergProvider.fetchAsPdf).toHaveBeenCalledWith('42');
      expect(res.removeHeader).toHaveBeenCalledWith('X-Frame-Options');
      expect(res.setHeader).toHaveBeenCalledWith('Content-Security-Policy', expect.stringContaining('gentsallaku.it'));
      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(res.send).toHaveBeenCalledWith(Buffer.from('pdf-bytes'));
    });
  });

  describe('proxyPdf', () => {
    it('rejects a missing url', async () => {
      await expect(controller.proxyPdf(undefined, mockResponse() as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a non-https url', async () => {
      await expect(controller.proxyPdf('http://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a host that is not allow-listed (SSRF guard)', async () => {
      await expect(controller.proxyPdf('https://evil.example.com/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('accepts an allow-listed subdomain', async () => {
      fetchMock.mockResolvedValue(jsonUpstream(new ArrayBuffer(8)));
      const res = mockResponse();

      await controller.proxyPdf('https://dn710203.ca.archive.org/x.pdf', res as unknown as Response);

      expect(fetchMock).toHaveBeenCalled();
      expect(res.send).toHaveBeenCalled();
    });

    it('answers 404 when the upstream does not return a PDF (e.g. Europe PMC "Failed to retrieve PDF")', async () => {
      fetchMock.mockResolvedValue(jsonUpstream(new ArrayBuffer(8), true, 200, 'text/html'));

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('propagates an upstream fetch failure as NotFoundException', async () => {
      fetchMock.mockResolvedValue(jsonUpstream(new ArrayBuffer(8), false, 404));

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('un\'origine che va in timeout dà 503 (ignorato dal registro errori), non un 500', async () => {
      fetchMock.mockRejectedValue(Object.assign(new Error('aborted'), { name: 'TimeoutError' }));

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(FeatureUnavailableException);
    });

    // Il PDF arriva a pezzi: il timeout può scattare mentre lo si legge, dopo che l'origine ha già risposto.
    // Era un TimeoutError grezzo (500 nel registro errori della dashboard), ora è un 503 come gli altri.
    it('un\'origine che risponde ma manda il file troppo lentamente dà 503, non un 500', async () => {
      fetchMock.mockResolvedValue({
        ok: true, status: 200,
        headers: { get: (name: string) => (name === 'content-type' ? 'application/pdf' : null) },
        body: { getReader: () => ({ read: () => Promise.reject(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })), cancel: jest.fn() }) },
      } as unknown as Response);

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(FeatureUnavailableException);
    });

    it('una connessione chiusa a metà download dà 503', async () => {
      fetchMock.mockResolvedValue({
        ok: true, status: 200,
        headers: { get: (name: string) => (name === 'content-type' ? 'application/pdf' : null) },
        body: { getReader: () => ({ read: () => Promise.reject(new TypeError('terminated')), cancel: jest.fn() }) },
      } as unknown as Response);

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(FeatureUnavailableException);
    });

    it('un file troppo grande resta un 400 (errore della richiesta, non dell\'origine)', async () => {
      const { upstream } = streamingUpstream([60 * 1024 * 1024, 60 * 1024 * 1024]);
      fetchMock.mockResolvedValue(upstream);

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('un\'origine irraggiungibile dà 503', async () => {
      fetchMock.mockRejectedValue(new TypeError('fetch failed'));

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(FeatureUnavailableException);
    });

    it('streams the PDF bytes back for a valid allow-listed request', async () => {
      fetchMock.mockResolvedValue(jsonUpstream(new ArrayBuffer(8)));
      const res = mockResponse();

      await controller.proxyPdf('https://arxiv.org/pdf/1234', res as unknown as Response);

      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(res.send).toHaveBeenCalled();
    });

    it('disables automatic redirects so every hop goes through the allow-list', async () => {
      fetchMock.mockResolvedValue(jsonUpstream(new ArrayBuffer(8)));

      await controller.proxyPdf('https://arxiv.org/pdf/1234', mockResponse() as unknown as Response);

      expect(fetchMock).toHaveBeenCalledWith('https://arxiv.org/pdf/1234', expect.objectContaining({ redirect: 'manual' }));
    });

    it('follows a redirect to an allow-listed subdomain (archive.org → dnNNN.ca.archive.org)', async () => {
      fetchMock
        .mockResolvedValueOnce(redirectUpstream('https://dn710305.ca.archive.org/0/items/x/x.pdf'))
        .mockResolvedValueOnce(jsonUpstream(new ArrayBuffer(8)));
      const res = mockResponse();

      await controller.proxyPdf('https://archive.org/download/x/x.pdf', res as unknown as Response);

      expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://dn710305.ca.archive.org/0/items/x/x.pdf', expect.anything());
      expect(res.send).toHaveBeenCalled();
    });

    it('resolves a relative Location header against the current URL', async () => {
      fetchMock
        .mockResolvedValueOnce(redirectUpstream('/pdf/1234v2'))
        .mockResolvedValueOnce(jsonUpstream(new ArrayBuffer(8)));

      await controller.proxyPdf('https://arxiv.org/pdf/1234', mockResponse() as unknown as Response);

      expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://arxiv.org/pdf/1234v2', expect.anything());
    });

    it('refuses a redirect that leaves the allow-list (SSRF via 302)', async () => {
      fetchMock.mockResolvedValueOnce(redirectUpstream('http://169.254.169.254/latest/meta-data'));

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('gives up after too many redirects', async () => {
      fetchMock.mockResolvedValue(redirectUpstream('https://archive.org/loop.pdf'));

      await expect(controller.proxyPdf('https://archive.org/x.pdf', mockResponse() as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
      expect(fetchMock).toHaveBeenCalledTimes(6);
    });

    it('stops reading and cancels the stream once the size cap is exceeded, even without content-length', async () => {
      const { upstream, cancel } = streamingUpstream([60 * 1024 * 1024, 60 * 1024 * 1024, 1]);
      fetchMock.mockResolvedValue(upstream);
      const res = mockResponse();

      await expect(controller.proxyPdf('https://archive.org/x.pdf', res as unknown as Response)).rejects.toBeInstanceOf(BadRequestException);
      expect(cancel).toHaveBeenCalled();
      expect(res.send).not.toHaveBeenCalled();
    });

    it('concatenates streamed chunks under the cap', async () => {
      const { upstream } = streamingUpstream([3, 5]);
      fetchMock.mockResolvedValue(upstream);
      const res = mockResponse();

      await controller.proxyPdf('https://archive.org/x.pdf', res as unknown as Response);

      expect((res.send.mock.calls[0][0] as Buffer).byteLength).toBe(8);
    });
  });
});
