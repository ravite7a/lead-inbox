import { validateSubmission, rateLimited, LIMITS, deleteAfterDays } from './validate';
import { triageSubmission } from './triage';

/**
 * Public submit endpoint: POST /submit/{formId}
 *
 * Security posture:
 * - Create-only: this handler can write a submission, never read/list.
 * - Validates size, fields, and email before anything is stored.
 * - Honeypot + rate limiting + spam quarantine.
 * - Logs contain ids/scores only — never names, emails, or messages.
 * - Spam gets a fake success response (don't teach bots what failed).
 *
 * TODO before production:
 * - Look up formId -> owner/plan in DynamoDB; reject unknown forms.
 * - Persist via Amplify Data / DynamoDB with owner set from the form.
 * - Send Slack/SES alert only for hot/normal, never for spam.
 * - Back rate limiting with DynamoDB/WAF (in-memory is per-container).
 */

interface HttpEvent {
  pathParameters?: { formId?: string } | null;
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
  const formId = event.pathParameters?.formId ?? '';
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(formId)) {
    return json(404, { ok: false, error: 'Unknown form' });
  }

  const ip = event.requestContext?.http?.sourceIp ?? 'unknown';
  if (
    rateLimited(`ip:${ip}`, LIMITS.rateLimitPerMinutePerIp) ||
    rateLimited(`form:${formId}`, LIMITS.rateLimitPerMinutePerForm)
  ) {
    return json(429, { ok: false, error: 'Too many requests' });
  }

  const result = validateSubmission(
    event.body ?? '',
    event.headers?.['content-type'] ?? event.headers?.['Content-Type'] ?? '',
  );
  if (!result.ok) return json(result.status, { ok: false, error: result.error });

  const { honeypotTripped, ...clean } = result.value;
  const triage = honeypotTripped
    ? { triage: 'spam' as const, spamScore: 100, summary: 'Likely spam: honeypot' }
    : triageSubmission(clean);

  // Safe log: no PII.
  console.log(JSON.stringify({
    event: 'submission', formId, triage: triage.triage,
    spamScore: triage.spamScore, retentionDays: deleteAfterDays(triage.triage),
  }));

  // TODO: persist { formId, ...clean, ...triage, status: 'new' } and alert.
  // Spam still returns ok:true so bots can't learn the filter.
  return json(200, { ok: true });
};
