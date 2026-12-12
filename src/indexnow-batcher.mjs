/**
 * Cloudflare Worker IndexNow Batch Submitter & Canonical Pure-HTTPS URL Hygiene Validator
 */
export function sanitizeCanonicalUrls(urls = [], expectedHost = "outwork.tllhouse.com") {
  const clean = [];
  const rejected = [];
  for (const raw of urls) {
    const u = String(raw || "").trim();
    if (!u.startsWith("https://")) { rejected.push({ url: u, reason: "HTTPS_REQUIRED" }); continue; }
    }
    try {
      const parsed = new URL(u);
      if (expectedHost && parsed.hostname !== expectedHost) {
        rejected.push({ url: u, reason: "HOST_MISMATCH" });
        continue;
      }
      clean.push(parsed.toString());
    } catch {
      rejected.push({ url: u, reason: "MALFORMED_URL" });
    }
  }
  return { clean: [...new Set(clean)], rejected };
}

export function buildIndexNowPayload({ host, key, keyLocation, urlList = [] }) {
  const { clean, rejected } = sanitizeCanonicalUrls(urlList, host);
  if (!key || clean.length === 0) throw new Error("Valid IndexNow key and at least 1 canonical URL required");
  return {
    endpoint: "https://api.indexnow.org/IndexNow",
    body: { host, key, keyLocation: keyLocation || ("https://" + host + "/" + key + ".txt"), urlList: clean.slice(0, 10000) },
    acceptedCount: clean.length,
    rejectedCount: rejected.length
  };
}
