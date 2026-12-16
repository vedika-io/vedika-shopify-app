#!/usr/bin/env node
/**
 * Minimal node:http host for the Vedika Shopify app proxy. No dependencies.
 *
 *   SHOPIFY_API_SECRET=... VEDIKA_MODE=live VEDIKA_API_KEY=... PORT=8787 node app-proxy/server.mjs
 *
 * Put it behind HTTPS and set `[app_proxy] url` in shopify.app.toml to
 * `https://<your-host>/vedika-proxy`. Add a per-client rate limit at your load
 * balancer or WAF: every live call is billed to the Vedika account.
 */
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { handleAppProxyRequest, MAX_BODY_BYTES } from './vedika-app-proxy.mjs';

const port = Number(process.env.PORT || 8787);

// Keeps at most one chunk past the limit, enough for the handler to answer 413.
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
    size += chunk.length;
  }
  return Buffer.concat(chunks);
}

createServer(async (req, res) => {
  try {
    const body = req.method === 'POST' ? await readBody(req) : undefined;
    const request = new Request(new URL(req.url, `http://${req.headers.host || 'localhost'}`), { method: req.method, body });
    const response = await handleAppProxyRequest(request, process.env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(res);
    else res.end();
  } catch {
    res.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end('{"error":"upstream unavailable"}');
  }
}).listen(port, function () {
  console.log(`vedika app proxy listening on :${this.address().port} (mode ${process.env.VEDIKA_MODE === 'live' ? 'live' : 'sandbox'})`);
});
