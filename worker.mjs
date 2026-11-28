import { createRecovery } from './index.mjs';
import destinations from './destinations.mjs';

const recover = createRecovery(destinations);

export default {
  async fetch(request, env) {
    return recover(request, await env.ASSETS.fetch(request));
  },
};
