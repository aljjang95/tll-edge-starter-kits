/**
 * TLL HOUSE Cloudflare Edge Starter Kit — Zero-Dependency Worker Primitives
 * 1) Constant-time HMAC-SHA256 webhook signature guard
 * 2) Deterministic Dual-PG idempotency key & currency router (KRW PortOne / Global MoR USD)
 * 3) Worker Gzip budget R2 lazy-chunk router with immutable ETag & CORS headers
 * 4) Sliding-window memory/KV rate-limit evaluator
 */
import crypto from 'node:crypto';

export function verifyWebhookHmacSha256(rawBody, secret, providedHexSignature) {
  if (!rawBody || !secret || !providedHexSignature) return false;
  const expected = crypto.createHmac('sha256', String(secret)).update(String(rawBody), 'utf8').digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(providedHexSignature).trim().replace(/^sha256=/i, ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function routeDualPgCheckout({ countryCode = 'US', skuId, amountKrw, amountUsd, customerId = 'guest' }) {
  if (!skuId) throw new Error('skuId is required');
  const isDomesticKr = String(countryCode).toUpperCase() === 'KR';
  const provider = isDomesticKr ? 'PORTONE_V2_KRW' : 'XSOLLA_PAYSTATION_USD';
  const currency = isDomesticKr ? 'KRW' : 'USD';
  const amount = isDomesticKr ? Number(amountKrw) : Number(amountUsd);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Positive amount required');
  const idempotencyKey = crypto
    .createHash('sha256')
    .update(`${provider}:${skuId}:${customerId}:${currency}:${amount}`)
    .digest('hex')
    .slice(0, 32);
  return { provider, currency, amount, skuId, idempotencyKey };
}

export function buildR2ChunkHeaders({ key, sizeBytes, etag = 'v1' }) {
  const ext = String(key).split('.').pop()?.toLowerCase();
  const mimeMap = {
    mjs: 'application/javascript; charset=utf-8',
    js: 'application/javascript; charset=utf-8',
    css: 'text/css; charset=utf-8',
    json: 'application/json; charset=utf-8',
    wasm: 'application/wasm',
    png: 'image/png',
    mp4: 'video/mp4'
  };
  return {
    'content-type': mimeMap[ext] || 'application/octet-stream',
    'content-length': String(sizeBytes),
    'cache-control': 'public, max-age=31536000, immutable',
    'etag': `"${etag}"`,
    'access-control-allow-origin': '*',
    'x-tll-chunk-source': 'cloudflare-r2'
  };
}

export function evaluateSlidingWindowRateLimit(timestampsMs = [], nowMs = Date.now(), windowMs = 60_000, maxRequests = 30) {
  const cutoff = nowMs - windowMs;
  const active = timestampsMs.filter(ts => ts > cutoff && ts <= nowMs);
  const allowed = active.length < maxRequests;
  if (allowed) active.push(nowMs);
  return {
    allowed,
    remaining: Math.max(0, maxRequests - active.length),
    retryAfterSeconds: allowed ? 0 : Math.ceil(((active[0] + windowMs) - nowMs) / 1000),
    activeTimestamps: active
  };
}
