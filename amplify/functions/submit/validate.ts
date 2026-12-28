/**
 * Security validation for the public submit endpoint.
 * Pure functions, no AWS imports — unit-testable and reusable.
 *
 * Principles:
 * - Never trust input: size limits, field allow-list, type checks.
 * - Honeypot field (`_gotcha`) that humans never fill; bots do.
 * - Never log raw submission content (PII) — log ids and scores only.
 */

export const LIMITS = {
  maxBodyBytes: 32_768, // 32 KB — a contact form is tiny
  maxFields: 25,
  maxFieldChars: 5_000,
  maxMessageChars: 5_000,
  rateLimitPerMinutePerIp: 10,
  rateLimitPerMinutePerForm: 60,
} as const;

// Fields we accept. Anything else is dropped, not stored.
export const ALLOWED_FIELDS = new Set([
  'name', 'email', 'phone', 'company', 'message', 'subject',
  'budget', 'service', 'preferredDate', 'source',
]);

export interface CleanSubmission {
  name: string;
  email: string;
  message: string;
  payload: Record<string, string>;
  honeypotTripped: boolean;
}

export type ValidationResult =
  | { ok: true; value: CleanSubmission }
  | { ok: false; status: number; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSubmission(rawBody: string, contentType = ''): ValidationResult {
  if (new TextEncoder().encode(rawBody).length > LIMITS.maxBodyBytes) {
    return { ok: false, status: 413, error: 'Payload too large' };
  }

  let fields: Record<string, unknown>;
  try {
    if (contentType.includes('application/json')) {
      fields = JSON.parse(rawBody) as Record<string, unknown>;
    } else {
      // application/x-www-form-urlencoded (plain HTML forms)
      fields = Object.fromEntries(new URLSearchParams(rawBody));
    }
  } catch {
    return { ok: false, status: 400, error: 'Invalid body' };
  }

  const honeypotTripped = typeof fields._gotcha === 'string' && fields._gotcha.length > 0;

  const entries = Object.entries(fields).filter(([k]) => ALLOWED_FIELDS.has(k));
  if (entries.length > LIMITS.maxFields) {
    return { ok: false, status: 400, error: 'Too many fields' };
  }

  const payload: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (typeof value !== 'string') continue; // drop non-strings, never store objects/arrays
    payload[key] = value.trim().slice(0, LIMITS.maxFieldChars);
  }

  const email = payload.email ?? '';
  if (email && !EMAIL_RE.test(email)) {
    return { ok: false, status: 400, error: 'Invalid email' };
  }

  return {
    ok: true,
    value: {
      name: payload.name ?? '',
      email,
      message: (payload.message ?? '').slice(0, LIMITS.maxMessageChars),
      payload,
      honeypotTripped,
    },
  };
}

/** Simple in-memory rate limiter (per Lambda container). For production,
 *  back this with DynamoDB TTL counters or API Gateway throttling + WAF. */
const buckets = new Map<string, { count: number; windowStart: number }>();

export function rateLimited(key: string, limit: number, now = Date.now()): boolean {
  const windowMs = 60_000;
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: now });
    return false;
  }
  bucket.count += 1;
  return bucket.count > limit;
}

/** Retention (PRD): held spam 30 days, genuine leads 365 days.
 *  Reads must also hide rows past deleteAfter; DynamoDB TTL can run late. */
export function deleteAfterDays(heldSpam: boolean): number {
  return heldSpam ? 30 : 365;
}
