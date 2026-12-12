import "server-only";

type RateLimitBucket = { count: number; resetAt: number };
const rateLimitWindowMs = 15 * 60 * 1000;
const rateLimitMaxSubmissions = 5;
const rateLimitState = globalThis as typeof globalThis & {
  publicEnquiryRateLimit?: Map<string, RateLimitBucket>;
};

export function isPublicEnquiryRateLimited(requestHeaders: Headers) {
  const forwardedIp = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = requestHeaders.get("x-real-ip")?.trim() || forwardedIp;
  if (!clientIp || clientIp.length > 128) return false;

  const now = Date.now();
  const buckets =
    rateLimitState.publicEnquiryRateLimit ??
    (rateLimitState.publicEnquiryRateLimit = new Map());
  if (buckets.size > 5000) {
    for (const [ip, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(ip);
    }
  }

  const bucket = buckets.get(clientIp);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(clientIp, { count: 1, resetAt: now + rateLimitWindowMs });
    return false;
  }
  if (bucket.count >= rateLimitMaxSubmissions) return true;
  bucket.count += 1;
  return false;
}

const guestFormState = globalThis as typeof globalThis & {
  guestFormRateLimit?: Map<string, RateLimitBucket>;
};

/**
 * Looser limit for guest sign-up and reward forms: many guests can share one
 * address on the venue Wi-Fi, so allow 40 submissions per address per 15 minutes.
 */
export function isGuestFormRateLimited(requestHeaders: Headers) {
  const forwardedIp = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = requestHeaders.get("x-real-ip")?.trim() || forwardedIp;
  if (!clientIp || clientIp.length > 128) return false;

  const now = Date.now();
  const buckets = guestFormState.guestFormRateLimit ?? (guestFormState.guestFormRateLimit = new Map());
  if (buckets.size > 5000) {
    for (const [ip, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(ip);
    }
  }
  const bucket = buckets.get(clientIp);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(clientIp, { count: 1, resetAt: now + rateLimitWindowMs });
    return false;
  }
  if (bucket.count >= 40) return true;
  bucket.count += 1;
  return false;
}
