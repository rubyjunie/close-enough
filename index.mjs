function pathDistance(first, second) {
  const rows = [Array.from({ length: second.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= first.length; i++) {
    const row = [i];
    rows.push(row);
    for (let j = 1; j <= second.length; j++) {
      const previous = rows[i - 1];
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1,
        previous[j - 1] + Number(first[i - 1] !== second[j - 1]));
      if (i > 1 && j > 1 && first[i - 1] === second[j - 2] && first[i - 2] === second[j - 1]) {
        row[j] = Math.min(row[j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[first.length][second.length];
}

function normalize(slug) {
  return slug.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function createRecovery(destinations) {
  const paths = new Set();
  const pages = destinations.map(({ path, title = path, aliases = [] }) => {
    if (typeof path !== 'string' || !/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\/?$/i.test(path) || paths.has(path)) {
      throw new TypeError('Each destination needs a unique, same-site page path.');
    }
    paths.add(path);
    const names = [path.split('/').filter(Boolean).at(-1), ...aliases].map(normalize);
    if (names.some(name => !name || name.length > 36)) {
      throw new TypeError('Destination slugs and aliases must normalize to 1–36 letters or digits.');
    }
    return { path, title, names };
  });

  return function recover(request, response) {
    if (response.status !== 404 || !['GET', 'HEAD'].includes(request.method) ||
        !request.headers.get('accept')?.includes('text/html')) return response;

    const url = new URL(request.url);
    let slug;
    try {
      slug = decodeURIComponent(url.pathname);
    } catch {
      return response;
    }
    if (!/^\/[a-z0-9 _-]{3,36}\/?$/i.test(slug) || paths.has(url.pathname)) return response;
    slug = normalize(slug);
    if (slug.length < 3) return response;
    let bestScore = slug.length >= 5 ? 2 : 1;
    let matches = [];
    for (const page of pages) {
      const score = Math.min(...page.names.map(name => {
        if (name === slug) return -2;
        if (name.startsWith(slug)) return -1;
        return pathDistance(slug, name);
      }));
      if (score > bestScore) continue;
      if (score < bestScore) matches = [];
      bestScore = score;
      matches.push(page);
    }
    if (!matches.length) return response;

    const headers = new Headers({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    if (matches.length === 1) {
      headers.set('Location', matches[0].path + url.search);
      return new Response(null, { status: 302, headers });
    }

    headers.set('Content-Type', 'text/html; charset=utf-8');
    const links = matches.map(({ path, title }) =>
      `<li><a href="${escapeHtml(path + url.search)}">${escapeHtml(title)}</a></li>`).join('');
    const body = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Did you mean?</title><main><h1>Did you mean?</h1><ul>${links}</ul></main></html>`;
    return new Response(request.method === 'HEAD' ? null : body, { status: 404, headers });
  };
}
