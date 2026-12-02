/**
 * Prova le regole di frontend/public/.htaccess tra "@alias-urls:begin" e "@alias-urls:end"
 * (301 di /homepage e di ?lang=xx) con un piccolo interprete di RewriteCond/RewriteRule.
 * Apache non c'è in CI: questo copre gli schemi (regex, ordine, query string), non il server vero.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ht = fs.readFileSync(path.join(__dirname, '../frontend/public/.htaccess'), 'utf8');
const block = ht.split('# @alias-urls:begin')[1].split('# @alias-urls:end')[0];

function parse(text) {
  const rules = [];
  let conds = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const c = /^RewriteCond\s+%\{(\w+)\}\s+(\S+)/.exec(line);
    if (c) { conds.push({ variable: c[1], re: new RegExp(c[2]) }); continue; }
    const r = /^RewriteRule\s+(\S+)\s+(\S+)\s+\[([^\]]*)\]/.exec(line);
    if (r) { rules.push({ re: new RegExp(r[1]), to: r[2], flags: r[3], conds }); conds = []; }
  }
  return rules;
}
const RULES = parse(block);

/** Una richiesta: restituisce { status, location } della prima regola che scatta, o null (nessun redirect). */
function hit(urlPath, query = '', theRequest) {
  const request = theRequest ?? `GET /${urlPath}${query ? '?' + query : ''} HTTP/1.1`.replace('GET //', 'GET /');
  const vars = { THE_REQUEST: request, QUERY_STRING: query };
  for (const rule of RULES) {
    let last = [];
    const ok = rule.conds.every((c) => { const m = c.re.exec(vars[c.variable]); if (m) last = m; return !!m; });
    if (!ok) continue;
    const m = rule.re.exec(urlPath);
    if (!m) continue;
    const to = rule.to.replace(/\$(\d)/g, (_, i) => m[i] ?? '').replace(/%(\d)/g, (_, i) => last[i] ?? '');
    const [loc, q] = to.split('?');
    return { status: 301, location: loc, keepsQuery: q === undefined };
  }
  return null;
}
/** Segue la catena dei redirect fino alla pagina finale. */
function finalUrl(urlPath, query = '') {
  let p = urlPath, q = query, hops = 0;
  for (;;) {
    const r = hit(p, q);
    if (!r) return { path: '/' + p, query: q, hops };
    p = r.location.replace(/^\//, ''); if (!r.keepsQuery) q = '';
    if (++hops > 5) throw new Error('catena troppo lunga');
  }
}

test('le regole del blocco sono state lette', () => assert.ok(RULES.length >= 6));

test('/homepage e /<lingua>/homepage portano alla home', () => {
  assert.deepStrictEqual(hit('homepage'), { status: 301, location: '/', keepsQuery: true });
  assert.strictEqual(hit('en/homepage').location, '/en');
  assert.strictEqual(hit('sq/homepage/').location, '/sq');
});

test('la riscrittura interna verso homepage/index.html non rimanda in giro', () => {
  assert.strictEqual(hit('', '', 'GET / HTTP/1.1'), null);
  assert.strictEqual(hit('homepage/index.html', '', 'GET / HTTP/1.1'), null);
  assert.strictEqual(hit('homepage', '', 'GET / HTTP/1.1'), null);
  assert.strictEqual(hit('en/homepage', '', 'GET /en HTTP/1.1'), null);
});

test('?lang=it toglie solo la query', () => {
  assert.strictEqual(finalUrl('blog', 'lang=it').path, '/blog');
  assert.strictEqual(finalUrl('', 'lang=it').path, '/');
});

test('?lang=en aggiunge il prefisso di lingua', () => {
  assert.deepStrictEqual(finalUrl('blog', 'lang=en'), { path: '/en/blog', query: '', hops: 1 });
  assert.strictEqual(finalUrl('contact', 'lang=de').path, '/de/contact');
  assert.strictEqual(finalUrl('', 'lang=es').path, '/es');
});

test('?lang=xx su /homepage finisce sulla home della lingua', () => {
  assert.strictEqual(finalUrl('homepage', 'lang=en').path, '/en');
  assert.strictEqual(finalUrl('homepage', 'lang=it').path, '/');
});

test('già con prefisso di lingua toglie solo la query', () => {
  assert.strictEqual(finalUrl('en/blog', 'lang=en').path, '/en/blog');
  assert.strictEqual(finalUrl('es/blog/un-articolo', 'lang=es').path, '/es/blog/un-articolo');
  assert.strictEqual(finalUrl('en', 'lang=en').path, '/en');
});

test('la pagina articolo con ?lang= va al prefisso (poi lo slug lo sistemano le regole degli alias)', () => {
  assert.strictEqual(finalUrl('blog/angular-architecture', 'lang=en').path, '/en/blog/angular-architecture');
});

test('non tocca API, altri parametri, lingue sconosciute o pagine normali', () => {
  assert.strictEqual(hit('api/v1/blog/posts/x/og.png', 'lang=en'), null);
  assert.strictEqual(hit('blog', 'lang=en&page=2'), null);
  assert.strictEqual(hit('blog', 'lang=xx'), null);
  assert.strictEqual(hit('blog', ''), null);
  assert.strictEqual(hit('projects', 'q=lang=en'), null);
  assert.strictEqual(hit('english-guide', 'lang=en').location, '/en/english-guide');
});

test('i vecchi strumenti sotto /<lingua>/dashboard portano a /<lingua>/lab', () => {
  assert.strictEqual(hit('de/dashboard/ai-formatter').location, '/de/lab/ai-formatter');
  assert.strictEqual(hit('sq/dashboard/convert/x').location, '/sq/lab/convert/x');
  assert.strictEqual(hit('es/dashboard/tools').location, '/es/lab');
});

test('non tocca la dashboard vera né le altre pagine con prefisso', () => {
  assert.strictEqual(hit('de/dashboard/users'), null);
  assert.strictEqual(hit('de/dashboard'), null);
  assert.strictEqual(hit('de/lab/ai-formatter'), null);
});
