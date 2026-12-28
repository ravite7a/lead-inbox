import { validateSubmission, rateLimited, LIMITS, deleteAfterDays, type ValidationResult } from './validate';
import { checkSpam } from './spam';

/**
 * Public submit endpoint: POST /submit/{publicKey}  (PRD R2/R3/R4)
 *
 * Security posture:
 * - Create-only: this handler can write a lead, never read/list.
 * - Validates size, fields, and email before anything is stored.
 * - Honeypot + rate limiting; suspected spam is HELD for agency review,
 *   never silently dropped and never alerted until released.
 * - No hot-lead scoring: every genuine lead alerts (PRD out-of-scope).
 * - Logs contain ids/scores only — never names, emails, messages, links.
 * - Held spam still returns success so bots can't learn the filter.
 *
 * TODO before production (not wired yet — do not claim otherwise):
 * - Look up publicKey -> Form/Client/Agency; reject unknown/paused forms
 *   and origins not in Form.allowedOrigins.
 * - Persist the Lead (tenantId/clientId stamped from the Form record,
 *   never from the request) BEFORE returning success (R2). On failure,
 *   return an error so the snippet keeps the visitor's text and shows
 *   the client's phone number.
 * - Idempotency: dedupe on idempotencyKey so retries don't duplicate
 *   leads or alerts (R4).
 * - Enqueue alert job on SQS (DLQ alerts founder); notify worker sends
 *   SES email + Twilio SMS (consent/STOP/business-hours rules) and
 *   schedules EventBridge escalation (+15/+30/+60 business minutes).
 * - Back rate limiting with DynamoDB/WAF (in-memory is per-container);
 *   add per-form daily cap + pause switch against bot cost spikes.
 */

interface HttpEvent {
  pathParameters?: { formId?: string; publicKey?: string } | null;
  headers?: Record<string, string | undefined>;
  body?: string | null;
  requestContext?: { http?: { sourceIp?: string } };
}

const json = (statusCode: number, body: unknown) => ({
  statusCode,
  headers: {
    'content-type': 'application/json',
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
  },
  body: JSON.stringify(body),
});

export const handler = async (event: HttpEvent) => {
  const publicKey = event.pathParameters?.publicKey ?? event.pathParameters?.formId ?? '';
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(publicKey)) {
    return json(404, { ok: false, error: 'Unknown form' });
  }

  const ip = event.requestContext?.http?.sourceIp ?? 'unknown';
  if (
    rateLimited(`ip:${ip}`, LIMITS.rateLimitPerMinutePerIp) ||
    rateLimited(`form:${publicKey}`, LIMITS.rateLimitPerMinutePerForm)
  ) {
    return json(429, { ok: false, error: 'Too many requests' });
  }

  const result: ValidationResult = validateSubmission(
    event.body ?? '',
    event.headers?.['content-type'] ?? event.headers?.['Content-Type'] ?? '',
  );
  if (!result.ok) return json(result.status, { ok: false, error: result.error });

  const { honeypotTripped, ...clean } = result.value;
  const spam = honeypotTripped
    ? { held: true, spamScore: 100, reason: 'honeypot' }
    : checkSpam(clean);

  // Safe log: no PII, no private links.
  console.log(JSON.stringify({
    event: 'lead_received', publicKey,
    spamStatus: spam.held ? 'held_spam' : 'genuine',
    spamScore: spam.spamScore, retentionDays: deleteAfterDays(spam.held),
  }));

  // TODO: persist Lead + LeadEvent(received), then enqueue alert/escalation
  // for genuine leads only. Held spam waits for agency release.
  return json(200, { ok: true });
};
