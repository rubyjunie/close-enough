# Close Enough

For humans who are still typing URL’s and tired of getting 404 pages. Save yourself the embarrassment and get it right every time. You’ll almost miss your 404 page.

Close Enough sends visitors to the closest page when they mistype a URL on any site where you can handle missing page requests. Use it for a shop, a blog, documentation, a community site, or any other site with public pages. For example, `/hlep` can redirect to `/help/`.

Made by [Ruby June](https://heyrubyjune.com/). It began as a way to help people recover from mistyped links on her own website.

[Download Close Enough](https://github.com/rubyjunie/close-enough/archive/refs/tags/v1.0.0.zip)

## Try the downloadable starter

1. Unzip the download. With Node.js installed, open a terminal in the extracted folder and run `npx wrangler dev`.
2. Open the local URL shown in the terminal. Click the mistyped help link to try the redirect.
3. Replace the demo files in `public/` with your static site's published files. Edit `destinations.mjs` to list your site's actual page paths and aliases.
4. To go live on Cloudflare Workers, run `npx wrangler login`, then `npx wrangler deploy`. To use an existing Worker, use the integration below instead.

## Add to an existing Cloudflare site

1. Download this repository and copy `index.mjs` and `LICENSE` into your Worker project.
2. List your public destinations and any alternate names in your Worker.
3. Pass the original request and site response through Close Enough.

```js
import { createRecovery } from './index.mjs';

const recover = createRecovery([
  { path: '/help/', title: 'Help', aliases: ['support', 'support-center'] },
  { path: '/contact/', title: 'Contact', aliases: ['contact-me'] },
]);

export default {
  async fetch(request, env) {
    return recover(request, await env.ASSETS.fetch(request));
  },
};
```

On Cloudflare Pages, add the wrapper to your advanced-mode Worker. On Workers with Static Assets, bind your assets as `ASSETS` and set `run_worker_first = true` under `[assets]`. The asset handler must return HTTP 404 for missing pages. See the [Cloudflare asset binding documentation](https://developers.cloudflare.com/workers/static-assets/binding/).

## Add to an existing JavaScript site

Copy `index.mjs` and `LICENSE` into your project. The matcher has no runtime dependencies. Create it once at startup and call it after your normal router runs:

```js
import { createRecovery } from './index.mjs';

const recover = createRecovery([
  { path: '/documentation/', aliases: ['docs'] },
  { path: '/account/help/', title: 'Account help', aliases: ['support'] },
]);

export async function handleRequest(request, route) {
  const response = await route(request);
  return recover(request, response);
}
```

In this example, `/doc` finds the documentation and `/sup` finds the nested help page. Your router must use Fetch API requests and responses and return HTTP 404 for missing pages. Keep your existing redirects and route handling ahead of this step.

## Matching rules

- Close Enough checks missing HTML pages requested with GET or HEAD. It matches one path segment at the root of your site, such as `/hlep`. Destinations can be nested.
- A shortcut can be as short as three letters. For example, `/doc` finds `/documentation/` if it is the only matching prefix. Exact page names or aliases take priority, and shared prefixes show suggestions.
- The final segment of each destination and its optional aliases are matched case-insensitively. Spaces, hyphens and underscores are ignored. Swapping two adjacent characters counts as one typo.
- A single best match returns a temporary 302 and keeps the query string. A tie returns a 404 with links to the tied pages. If nothing is close enough, visitors get your existing 404.
- Only list public pages that exist. Use the canonical path for each destination, including its usual trailing slash.

Run the tests with `node --test`.

## License

[MIT](LICENSE)
