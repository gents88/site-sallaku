import { expect, test } from '@playwright/test';

/**
 * A 320 px nessun elemento deve uscire dal bordo destro dello schermo: il body ha overflow-x nascosto, quindi non
 * compare lo scroll orizzontale ma il contenuto (card «Chi sono», pulsante «Iscriviti», griglie degli strumenti)
 * resta tagliato. Regressione trovata nel giro QA di dicembre 2026 (colonne grid «1fr» senza minmax(0, …)).
 */
const ROUTES = ['/', '/about', '/blog', '/testimonials', '/lab', '/lab/pdf-translate', '/lab/qr-code', '/contact'];

test.describe('niente contenuto tagliato a 320 px', () => {
  test.use({ viewport: { width: 320, height: 800 }, isMobile: true, hasTouch: true });

  for (const route of ROUTES) {
    test(`${route}`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('hasSeenOnboarding', 'true'));
      await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"data":[],"items":[],"total":0}' }));
      await page.goto(route, { waitUntil: 'networkidle' });
      const outside = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const bad: string[] = [];
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.right <= width + 1) continue;
          if (getComputedStyle(el).position === 'fixed' || el.closest('[aria-hidden="true"]')) continue;
          let clipped = false;
          for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
            if (/(hidden|auto|scroll|clip)/.test(getComputedStyle(a).overflowX)) { clipped = true; break; }
          }
          if (!clipped) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)} (${Math.round(r.right)}px)`);
        }
        return bad.slice(0, 5);
      });
      expect(outside, `elementi oltre i 320 px su ${route}`).toEqual([]);
    });
  }
});

test('con il banner cookie aperto il pulsante «torna su» non copre i bottoni del banner', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect(page.locator('.consent-banner')).toBeVisible();
  await expect(page.locator('.back-to-top')).toBeHidden();
});
