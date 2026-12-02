import { expect, test } from '@playwright/test';

/**
 * Su schermi touch i controlli del chrome condiviso (barra, footer, briciole, banner cookie) devono avere
 * un'area di tocco di almeno 44×44 px. I collegamenti di testo la ottengono con un pseudo-elemento ::after.
 */
const ROUTES = ['/', '/blog', '/contact', '/lab', '/projects'];
const CHROME = [
  '.nav-logo', '.navbar .mat-mdc-icon-button', '.lang-current', '.tt', '.footer-logo', '.social-link',
  '.footer-nav a', '.footer-legal a', '.footer-legal__cookie-btn', '.breadcrumb__link', '.cbtn', '.consent-link',
];

for (const width of [320, 390]) {
  test.describe(`touch ${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });

    for (const route of ROUTES) {
      test(`${route}: il chrome ha aree di tocco da 44 px`, async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem('hasSeenOnboarding', 'true'));
        await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
        await page.goto(route, { waitUntil: 'networkidle' });
        const small = await page.evaluate((selectors) => {
          const bad: string[] = [];
          for (const el of Array.from(document.querySelectorAll<HTMLElement>(selectors.join(',')))) {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || cs.display === 'none') continue;
            const after = getComputedStyle(el, '::after');
            const extra = after.content !== 'none' ? parseFloat(after.height) || 0 : 0;
            const h = Math.max(r.height, extra);
            if (r.width < 24 || h < 44 || (r.width < 44 && extra < 44)) {
              bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.width)}x${Math.round(h)}`);
            }
          }
          return bad;
        }, CHROME);
        expect(small, small.join('\n')).toEqual([]);
      });
    }
  });
}

/**
 * Pagine degli strumenti e dei moduli: nessun controllo interattivo sotto 44 px su touch (360 px).
 * Restano esclusi i collegamenti dentro un paragrafo o una lista di testo (come previsto dalle linee guida)
 * e i campi nascosti dei file.
 */
const PAGES = [
  '/lab/pdf-summary', '/lab/qr-code', '/lab/ocr', '/lab/scanner', '/lab/pdf-search', '/lab/library', '/lab/ai-formatter',
  '/lab/pdf-translate', '/lab/ai-ppt', '/lab/i-miei-file', '/lab/editor', '/lab/convert', '/testimonials', '/blog',
];

test.describe('touch 360px: pagine degli strumenti', () => {
  test.use({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });

  for (const route of PAGES) {
    test(`${route}: controlli da 44 px`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('hasSeenOnboarding', 'true'));
      await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], items: [], total: 0 }) }));
      await page.goto(route, { waitUntil: 'networkidle' });
      const small = await page.evaluate(() => {
        const bad: string[] = [];
        const sel = 'button, a[href], input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea, summary';
        for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden') continue;
          if (el.tagName === 'A' && el.closest('p, li')) continue; // link dentro un testo
          const after = getComputedStyle(el, '::after');
          const extra = after.content !== 'none' ? parseFloat(after.height) || 0 : 0;
          if ((r.width < 43.5 || r.height < 43.5) && !(extra >= 44 && r.width >= 20)) {
            bad.push(`${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/)[0]} ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
        }
        return bad;
      });
      expect(small, small.join('\n')).toEqual([]);
    });
  }
});
