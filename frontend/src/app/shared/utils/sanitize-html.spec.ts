import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from './sanitize-html';

describe('sanitizeHtml', () => {
  it('lascia l\'HTML innocuo del convertitore Markdown', () => {
    const html = '<h2>Titolo</h2><p><strong>a</strong> <em>b</em> <code>c</code></p><ul><li>uno</li></ul><table><tbody><tr><td>x</td></tr></tbody></table>';
    expect(sanitizeHtml(html)).toBe(html);
  });
  it('toglie script e gestori di eventi', () => {
    const out = sanitizeHtml('<p onclick="x()">ciao</p><script>alert(1)</script><img src=x onerror="alert(1)">');
    expect(out).not.toContain('<script');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('onerror');
    expect(out).toContain('ciao');
  });
  it('toglie i collegamenti javascript: e i frame', () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">x</a><iframe src="https://example.com"></iframe>');
    expect(out).not.toContain('javascript:');
    expect(out).not.toContain('iframe');
  });
});
