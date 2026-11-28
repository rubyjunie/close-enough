import assert from 'node:assert/strict';
import test from 'node:test';
import { createRecovery } from './index.mjs';

const recover = createRecovery([
  { path: '/help/', aliases: ['support-center'] },
  { path: '/catalog/', title: 'Catalog <2026>' },
  { path: '/category/' },
]);
const missing = new Response('Existing 404', { status: 404 });

function request(path, method = 'GET', accept = 'text/html') {
  return new Request('https://example.test' + path, { method, headers: { accept } });
}

test('redirects adjacent swaps and aliases, preserving the query', () => {
  for (const typo of ['hlep', 'Support_Center']) {
    const result = recover(request('/' + typo + '?from=email'), missing);
    assert.equal(result.status, 302);
    assert.equal(result.headers.get('location'), '/help/?from=email');
    assert.equal(result.headers.get('cache-control'), 'no-store');
  }
});

test('keeps ties at 404, escapes titles, and omits the HEAD body', async () => {
  const pages = createRecovery([{ path: '/cat/', title: '<Cat>' }, { path: '/car/' }]);
  const result = pages(request('/cap'), missing);
  assert.equal(result.status, 404);
  assert.match(await result.text(), /href="\/cat\/">&lt;Cat&gt;.*href="\/car\/"/);
  assert.equal(await pages(request('/cap', 'HEAD'), missing).text(), '');
});

test('passes through unrelated, malformed, nested, and non-page requests', () => {
  for (const path of ['/unrelated', '/x/hlep', '/hlep.jpg', '/%FF', '/help/']) {
    assert.equal(recover(request(path), missing), missing);
  }
  assert.equal(recover(request('/hlep', 'POST'), missing), missing);
  assert.equal(recover(request('/hlep', 'GET', 'image/png'), missing), missing);
  const existing = new Response('OK');
  assert.equal(recover(request('/hlep'), existing), existing);
});

test('rejects external and ambiguous destination paths', () => {
  for (const path of ['//example.org', 'https://example.org', '/x/../y', '/foo?bar']) {
    assert.throws(() => createRecovery([{ path }]), TypeError);
  }
});

test('resolves three-letter prefixes and shows ties without guessing', async () => {
  const pages = createRecovery([
    { path: '/documentation/' },
    { path: '/help-center/' },
    { path: '/help-desk/' },
  ]);
  assert.equal(pages(request('/doc'), missing).headers.get('location'), '/documentation/');
  assert.equal(pages(request('/do'), missing), missing);
  const tied = pages(request('/hel'), missing);
  assert.equal(tied.status, 404);
  assert.match(await tied.text(), /help-center.*help-desk/);
  const exact = createRecovery([{ path: '/docs/', aliases: ['doc'] }, { path: '/documentation/' }]);
  assert.equal(exact(request('/doc'), missing).headers.get('location'), '/docs/');
});
