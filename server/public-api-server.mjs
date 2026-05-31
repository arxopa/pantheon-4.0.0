import { createPublicApiServer } from './api/public-api.mjs';

const publicApi = createPublicApiServer();

await publicApi.listen();

console.log(
  `[public-api] listening on http://127.0.0.1:${publicApi.port} -> ${publicApi.runtimeBaseUrl}`
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await publicApi.close();
    process.exit(0);
  });
}
