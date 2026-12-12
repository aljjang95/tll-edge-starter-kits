import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  verifyWebhookHmacSha256,
  routeDualPgCheckout,
  buildR2ChunkHeaders,
  evaluateSlidingWindowRateLimit
} from '../src/edge-kit.mjs';

test('verifyWebhookHmacSha256 validates authentic signatures and rejects tampering', () => {
  const body = '{"orderId":"ord_1","paid":true}';
  const sig = crypto.createHmac('sha256', 'top_secret').update(body).digest('hex');
  assert.equal(verifyWebhookHmacSha256(body, 'top_secret', 'sha256=' + sig), true);
  assert.equal(verifyWebhookHmacSha256(body + ' ', 'top_secret', sig), false);
});

test('routeDualPgCheckout routes KR to PortOne KRW and global countries to Xsolla USD', () => {
  const kr = routeDualPgCheckout({ countryCode: 'KR', skuId: 'shorts_safezone_pro', amountKrw: 1900, amountUsd: 1.99, customerId: 'u1' });
  const us = routeDualPgCheckout({ countryCode: 'US', skuId: 'shorts_safezone_pro', amountKrw: 1900, amountUsd: 1.99, customerId: 'u1' });
  assert.equal(kr.provider, 'PORTONE_V2_KRW');
  assert.equal(kr.currency, 'KRW');
  assert.equal(us.provider, 'XSOLLA_PAYSTATION_USD');
  assert.equal(us.amount, 1.99);
  assert.notEqual(kr.idempotencyKey, us.idempotencyKey);
});

test('buildR2ChunkHeaders sets immutable JS MIME headers for offloaded R2 bundles', () => {
  const h = buildR2ChunkHeaders({ key: 'outwork-assets/tools-pack-p3.mjs', sizeBytes: 44364, etag: '8953a13' });
  assert.equal(h['content-type'], 'application/javascript; charset=utf-8');
  assert.ok(h['cache-control'].includes('immutable'));
});

test('evaluateSlidingWindowRateLimit enforces cap and computes retryAfterSeconds', () => {
  const now = 100_000;
  const resBlocked = evaluateSlidingWindowRateLimit([70_000, 80_000, 90_000], now, 60_000, 3);
  assert.equal(resBlocked.allowed, false);
  assert.equal(resBlocked.retryAfterSeconds, 30);
});
