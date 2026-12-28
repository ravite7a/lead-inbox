/**
 * Spam separation only (PRD R3). There is NO hot-lead scoring in v1:
 * every genuine lead alerts the owner. A wrong "hot" label could hide a
 * real job, and local businesses get few enough leads to alert on all.
 *
 * Suspected spam is HELD (spamStatus=held_spam, 30-day retention), never
 * silently dropped. The agency gets a daily summary and can release a
 * held lead, which then sends the normal alert.
 */
export interface SpamResult {
  held: boolean;
  spamScore: number; // 0-100, spam likelihood only
  reason: string;
}

const SPAM_WORDS = ['casino', 'crypto giveaway', 'seo service', 'backlinks', 'viagra', 'free money', 'click here', 'whatsapp me'];

export function checkSpam(input: { name?: string; email?: string; message?: string }): SpamResult {
  const text = `${input.name ?? ''} ${input.email ?? ''} ${input.message ?? ''}`.toLowerCase();
  const reasons: string[] = [];
  let spamScore = 0;

  for (const w of SPAM_WORDS) if (text.includes(w)) { spamScore += 35; reasons.push(`keyword:${w}`); }
  const links = (text.match(/https?:\/\//g) ?? []).length;
  if (links > 0) { spamScore += Math.min(links * 20, 60); reasons.push(`links:${links}`); }
  if (!input.email || !input.email.includes('@')) { spamScore += 25; reasons.push('no-valid-email'); }
  if ((input.message ?? '').length < 10) { spamScore += 15; reasons.push('very-short-message'); }
  spamScore = Math.min(spamScore, 100);

  return { held: spamScore >= 50, spamScore, reason: reasons.join(',') || 'none' };
}
