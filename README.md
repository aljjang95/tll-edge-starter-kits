# TLL Edge Starter Kits — Production Cloudflare Workers, Dual-PG & R2 Lazy-Chunk Primitives

[![Live Catalog](https://img.shields.io/badge/Live_Catalog-GitHub_Pages-2ea44f)](https://aljjang95.github.io/tll-edge-starter-kits/)
[![Production Hub](https://img.shields.io/badge/Production-outwork.tllhouse.com-0a7ea4)](https://outwork.tllhouse.com/micro/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

Battle-tested, zero-dependency **Cloudflare Workers + D1 + R2** primitives extracted from TLL HOUSE's production micro-SaaS fleet (`outwork.tllhouse.com`, `rig.tllhouse.com`, `whitelabel.tllhouse.com`). Designed to keep Worker script bundles well below Cloudflare's Gzip startup budget (`1 ms` cold start) while enforcing constant-time webhook security and Dual-PG (Korea KRW + Global MoR USD) checkout idempotency.

## Included Modules (`src/edge-kit.mjs`)

1. **Constant-Time Webhook HMAC-SHA256 Verifier (`verifyWebhookHmacSha256`)**:
   - Protects payment and messaging webhooks against timing attacks using `crypto.timingSafeEqual`.
2. **Deterministic Dual-PG Router (`routeDualPgCheckout`)**:
   - Routes Korean buyers (`KR`) to **PortOne V2 KRW** (KakaoPay / TossPay / NaverPay / domestic cards) and global buyers to **Xsolla Merchant-of-Record USD** with deterministic 32-char SHA-256 idempotency keys.
3. **R2 Lazy-Chunk Asset Header Builder (`buildR2ChunkHeaders`)**:
   - Offloads heavy client interactive engines (`.mjs`, `.wasm`, `.mp4`) to zero-egress Cloudflare R2 with `Cache-Control: public, max-age=31536000, immutable`.
4. **Sliding-Window Edge Rate Limiter (`evaluateSlidingWindowRateLimit`)**:
   - Pure functional sliding-window evaluator returning exact `remaining` quota and `retryAfterSeconds`.

## Architecture

```
Incoming Request ---> [Sliding-Window Rate Guard] ---> [SSR HTML Worker (<740KB Gzip, 1ms Startup)]
                                                            |
                       +------------------------------------+------------------------------------+
                       | /assets/*.mjs                                                           | /api/pay/*
                       v                                                                         v
          [Cloudflare R2 Zero-Egress Bucket]                                       [Dual-PG Router + HMAC Guard]
          (Immutable 1-yr Cache + ETag)                                            (KR -> PortOne V2 / Global -> Xsolla)
```

## Quickstart & Verification

```bash
git clone https://github.com/aljjang95/tll-edge-starter-kits.git
cd tll-edge-starter-kits
npm test
```

## Live Production Deployments Using This Kit

- **Micro-Tool Hard Paywall Store**: https://outwork.tllhouse.com/micro/
- **48-Hour Turnkey Fast-Sprint Showroom**: https://outwork.tllhouse.com/fast-sprint/
- **2.5D PNGTuber Auto-Rig Engine**: https://rig.tllhouse.com/?shop=1

## License

MIT © TLL HOUSE (Gyeongryeol Yang)


## Production Configuration & D1 Reconciliation Reference

| Primitive | Module | Purpose | Production Guarantee |
| :--- | :--- | :--- | :--- |
| verifyWebhookHmacSha256 | src/edge-kit.mjs | Constant-time HMAC-SHA256 webhook verification | Eliminates timing side-channels via crypto.timingSafeEqual |
| routeDualPgCheckout | src/edge-kit.mjs | Geo-aware PortOne V2 KRW vs Xsolla USD routing | Deterministic 32-char SHA-256 idempotency key preventing double charge |
| buildR2ChunkHeaders | src/edge-kit.mjs | Zero-egress Cloudflare R2 client engine offloading | Keeps Worker Gzip < 740 KB (1 ms cold start) with 1-year immutable ETag |
| evaluateSlidingWindowRateLimit | src/edge-kit.mjs | Per-IP / per-key sliding-window rate guard | Exact remaining count & RFC-compliant retryAfterSeconds |
| reconcileDualPgLedger | src/d1-ledger-guard.mjs | Cross-checks D1 orders against verified PG webhooks | Flags MISSING_VERIFIED_WEBHOOK and AMOUNT_OR_CURRENCY_MISMATCH with zero drift |
| createCircuitBreaker | src/d1-ledger-guard.mjs | Upstream LLM / PG fault isolation (CLOSED / OPEN / HALF_OPEN) | Automatic half-open probe recovery after configurable cooldownMs |