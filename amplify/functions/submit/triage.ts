export type Triage = 'hot' | 'normal' | 'support' | 'spam';

export interface TriageResult {
  triage: Triage;
  spamScore: number; // 0-100
  summary: string;
}

const SPAM_WORDS = ['casino', 'crypto giveaway', 'seo service', 'backlinks', 'viagra', 'free money', 'click here', 'whatsapp me'];
const HOT_WORDS = ['quote', 'pricing', 'price', 'budget', 'book', 'schedule', 'call', 'demo', 'hire', 'project', 'urgent', 'asap', 'buy'];
const SUPPORT_WORDS = ['refund', 'broken', 'error', 'not working', 'help', 'issue', 'bug', 'cancel'];

/**
 * Cheap, explainable triage. No AI API key needed for v1.
 * Swap this for a Bedrock/OpenAI call in a Lambda later — same interface.
 */
export function triageSubmission(input: { name?: string; email?: string; message?: string }): TriageResult {
  const text = `${input.name ?? ''} ${input.email ?? ''} ${input.message ?? ''}`.toLowerCase();
  let spamScore = 0;

  for (const w of SPAM_WORDS) if (text.includes(w)) spamScore += 35;
  const links = (text.match(/https?:\/\//g) ?? []).length;
  spamScore += Math.min(links * 20, 60);
  if (!input.email || !input.email.includes('@')) spamScore += 25;
  if ((input.message ?? '').length < 10) spamScore += 15;
  spamScore = Math.min(spamScore, 100);

  const has = (words: string[]) => words.some((w) => text.includes(w));
  let triage: Triage = 'normal';
  if (spamScore >= 50) triage = 'spam';
  else if (has(SUPPORT_WORDS)) triage = 'support';
  else if (has(HOT_WORDS)) triage = 'hot';

  const firstSentence = (input.message ?? '').trim().split(/[.!?\n]/)[0]?.slice(0, 120) ?? '';
  const label = { hot: 'Hot lead', normal: 'New enquiry', support: 'Support request', spam: 'Likely spam' }[triage];
  return { triage, spamScore, summary: `${label}: ${firstSentence || 'no message'}` };
}
