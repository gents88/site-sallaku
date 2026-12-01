import { Controller, Get, Query, Param, Req, Res, BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PdfSearchService } from './pdf-search.service';
import { GutenbergProvider } from './providers/gutenberg.provider';
import { FeatureUnavailableException } from '../common/settings/feature-flags';
import { isProductionEnv } from '../common/utils/runtime-env';

// Hosts the /proxy endpoint will fetch on the client's behalf — an allow-list,
// not a generic proxy, to keep this from becoming an SSRF vector.
const PROXY_ALLOWED_HOSTS = ['archive.org', 'arxiv.org', 'europepmc.org', 'zenodo.org', 'wikimedia.org'];
const PROXY_MAX_BYTES = 100 * 1024 * 1024;
// archive.org/download/... risponde 302 verso dnNNN.ca.archive.org: pochi hop
// bastano, e ognuno viene rivalidato contro l'allow-list (vedi fetchAllowListed).
const PROXY_MAX_REDIRECTS = 5;

/** https + host in allow-list (o suo sottodominio). */
export function isProxyAllowed(url: URL): boolean {
  return url.protocol === 'https:'
    && PROXY_ALLOWED_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
}

// Un'origine lenta non è un errore nostro. Due attese diverse: il collegamento (intestazioni della risposta) e
// l'invio del file. Prima un solo timeout di 20 s copriva anche lo scaricamento: se Internet Archive rispondeva e poi
// mandava il PDF lentamente, il timeout scattava mentre lo si leggeva, fuori dal controllo, e finiva come errore
// grezzo (500) nel registro della dashboard.
const PROXY_CONNECT_TIMEOUT_MS = 20_000;
const PROXY_DOWNLOAD_TIMEOUT_MS = 60_000;

/** Errori di rete o di tempo dell'origine (non della nostra richiesta): vanno in 503. */
function isUpstreamFailure(err: unknown): boolean {
  if (err instanceof HttpException) return false; // 400 troppo grande, 404… sono nostri e si propagano
  return true;
}

/**
 * Un'origine lenta o irraggiungibile non è un errore nostro: si risponde 503 (come per le funzioni spente),
 * che il registro errori della dashboard ignora, invece di un 500.
 */
async function fetchUpstream(url: URL, ctrl: AbortController): Promise<globalThis.Response> {
  const timer = setTimeout(() => ctrl.abort(), PROXY_CONNECT_TIMEOUT_MS);
  try {
    return await fetch(url.toString(), { redirect: 'manual', signal: ctrl.signal });
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') throw new FeatureUnavailableException('The source took too long to respond');
    throw new FeatureUnavailableException('Could not reach the source');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * fetch() con redirect gestiti a mano: quello automatico seguirebbe un 302
 * verso qualsiasi host, scavalcando l'allow-list controllata solo sul primo URL.
 */
async function fetchAllowListed(start: URL, ctrl: AbortController): Promise<globalThis.Response> {
  let current = start;
  for (let hop = 0; hop <= PROXY_MAX_REDIRECTS; hop++) {
    const res = await fetchUpstream(current, ctrl);
    if (res.status < 300 || res.status >= 400) return res;

    const location = res.headers.get('location');
    if (!location) throw new NotFoundException('Could not fetch the requested file');
    const next = new URL(location, current);
    if (!isProxyAllowed(next)) throw new BadRequestException('Redirect target is not allow-listed');
    current = next;
  }
  throw new BadRequestException('Too many redirects');
}

/**
 * Legge il corpo fermandosi appena supera `maxBytes`: content-length può
 * mancare o mentire, e arrayBuffer() caricherebbe tutto in memoria prima
 * di qualsiasi controllo.
 */
async function readCapped(res: globalThis.Response, maxBytes: number): Promise<Buffer> {
  const reader = res.body?.getReader();
  if (!reader) {
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength > maxBytes) throw new BadRequestException('File is too large to proxy');
    return buffer;
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new BadRequestException('File is too large to proxy');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, total);
}

@ApiTags('PDF Search')
@Controller('pdf-search')
export class PdfSearchController {
  constructor(
    private readonly pdfSearchService: PdfSearchService,
    private readonly gutenbergProvider: GutenbergProvider,
    private readonly config: ConfigService,
  ) {}

  // ── GET /pdf-search?q=... ────────────────────────────────────────────
  @Get()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Search public-domain / open-access PDFs (Internet Archive, Project Gutenberg, arXiv)' })
  async search(@Query('q') q: string | undefined, @Req() req: Request) {
    const query = (q ?? '').trim();
    if (query.length < 2) throw new BadRequestException('q must be at least 2 characters');
    if (query.length > 200) throw new BadRequestException('q must be at most 200 characters');
    const { results, failedSources } = await this.pdfSearchService.search(query);

    // Providers that serve their own PDF (Gutenberg) return a relative pdfUrl.
    // In sviluppo si risolve contro l'host della richiesta; in produzione
    // l'header Host lo sceglie il client (un Host falso farebbe puntare i link
    // della risposta a un altro dominio), quindi si usa l'origine configurata.
    const base = isProductionEnv()
      ? new URL(this.config.get<string>('PUBLIC_API_URL', 'https://gentsallaku.it/api/v1')).origin
      : `${req.protocol}://${req.get('host')}`;
    const resolved = results.map((r) => (r.pdfUrl.startsWith('/') ? { ...r, pdfUrl: `${base}${r.pdfUrl}` } : r));

    return { results: resolved, failedSources };
  }

  // ── GET /pdf-search/gutenberg/:id ─────────────────────────────────────
  // Project Gutenberg never publishes a PDF itself — this fetches the book's
  // plain-text edition and renders it to PDF on the fly (cached in-process).
  @Get('gutenberg/:id')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Render a Project Gutenberg book to PDF from its plain-text edition' })
  async gutenbergPdf(@Param('id') id: string, @Res() res: Response) {
    if (!/^\d+$/.test(id)) throw new BadRequestException('id must be numeric');
    const pdf = await this.gutenbergProvider.fetchAsPdf(id);

    // Helmet's global defaults (X-Frame-Options: SAMEORIGIN, CSP frame-ancestors
    // 'self') protect the API's normal JSON endpoints from clickjacking, but
    // they also block the frontend — a different origin — from embedding this
    // one legitimately-public PDF in its preview <iframe>. Override just here,
    // scoped to the same origins CORS already trusts, rather than loosening
    // framing globally.
    const frontendOrigins = (this.config.get<string>('CORS_ORIGIN') ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    res.removeHeader('X-Frame-Options');
    res.setHeader('Content-Security-Policy', `frame-ancestors 'self' ${frontendOrigins.join(' ')}`);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(pdf);
  }

  // ── GET /pdf-search/proxy?url=... ────────────────────────────────────
  // Internet Archive doesn't send Access-Control-Allow-Origin on its PDF
  // files (verified live), so the frontend can't fetch() the bytes directly
  // to hand them to the Workspace tool — only <iframe>/<a> navigation works
  // cross-origin without it. This relays the bytes through our own origin,
  // which the frontend already has CORS access to.
  @Get('proxy')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Proxy-fetch a PDF from an allow-listed source for cross-origin client-side use' })
  async proxyPdf(@Query('url') url: string | undefined, @Res() res: Response) {
    if (!url) throw new BadRequestException('url is required');

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException('url is not a valid URL');
    }
    if (parsed.protocol !== 'https:') throw new BadRequestException('url must use https');
    if (!isProxyAllowed(parsed)) throw new BadRequestException('url host is not allow-listed');

    const ctrl = new AbortController();
    const upstream = await fetchAllowListed(parsed, ctrl);
    if (!upstream.ok) throw new NotFoundException('Could not fetch the requested file');

    const contentType = upstream.headers.get('content-type') ?? '';
    if (!contentType.includes('application/pdf')) throw new NotFoundException('The source has no PDF available for this item');

    const contentLength = Number(upstream.headers.get('content-length') ?? '0');
    if (contentLength > PROXY_MAX_BYTES) throw new BadRequestException('File is too large to proxy');

    // Il file arriva a pezzi: anche qui un'origine lenta o che chiude la connessione a metà è un 503, non un 500.
    const downloadTimer = setTimeout(() => ctrl.abort(), PROXY_DOWNLOAD_TIMEOUT_MS);
    let buffer: Buffer;
    try {
      buffer = await readCapped(upstream, PROXY_MAX_BYTES);
    } catch (err) {
      if (!isUpstreamFailure(err)) throw err;
      const name = (err as Error)?.name;
      throw new FeatureUnavailableException(name === 'TimeoutError' || name === 'AbortError'
        ? 'The source was too slow to send the file'
        : 'The source interrupted the download');
    } finally {
      clearTimeout(downloadTimer);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buffer);
  }
}
