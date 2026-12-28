// PRD domain logic (pure, testable). No hot-lead scoring: every genuine
// lead is alerted; only likely spam is held.
export const EXCLUDED_INDUSTRIES = ['healthcare', 'legal', 'finance', "children's services"] as const;
export const INDUSTRIES = ['plumbing', 'hvac', 'roofing', 'electrical', 'landscaping', 'cleaning', 'other home services', ...EXCLUDED_INDUSTRIES] as const;
export type LeadStatus = 'new' | 'call-tapped' | 'contacted' | 'won' | 'lost' | 'junk' | 'spam-held';
export interface Client { id: string; name: string; industry: string; ownerName: string; ownerEmail: string; ownerPhone: string; backupEmail: string; timezone: string; openHour: number; closeHour: number; logoText: string; smsConsent: boolean; testPassed: boolean; createdAt: string }
export interface Lead { id: string; clientId: string; token: string; name: string; email: string; phone: string; message: string; status: LeadStatus; spamReason?: string; createdAt: string; firstActionAt?: string; events: { action: string; at: string; by: string }[] }
export const isExcluded = (industry: string) => (EXCLUDED_INDUSTRIES as readonly string[]).includes(industry.toLowerCase());
export function spamCheck(input: { name: string; email: string; message: string; honeypot?: string }): string | null {
  if (input.honeypot) return 'honeypot filled';
  const links = (input.message.match(/https?:\/\//gi) || []).length;
  if (links >= 2) return 'multiple links';
  if (/\b(crypto|casino|viagra|seo services|buy followers)\b/i.test(input.message)) return 'spam keyword';
  if (input.message.length > 20 && input.message === input.message.toUpperCase()) return 'all caps';
  return null;
}
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function escalationStage(lead: Lead, now = Date.now()): string {
  if (lead.status !== 'new') return 'stopped';
  const mins = (now - new Date(lead.createdAt).getTime()) / 60000;
  if (mins >= 60) return 'agency emailed (60m)';
  if (mins >= 30) return 'backup alerted (30m)';
  if (mins >= 15) return 'owner reminded (15m)';
  return 'owner alerted (0m)';
}
export function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function reportTotals(leads: Lead[], clientId: string, month: string) {
  const inMonth = leads.filter(l => l.clientId === clientId && l.createdAt.startsWith(month));
  const genuine = inMonth.filter(l => l.status !== 'spam-held');
  const actions = genuine.filter(l => l.firstActionAt).map(l => (new Date(l.firstActionAt!).getTime() - new Date(l.createdAt).getTime()) / 60000);
  return {
    genuine: genuine.length,
    won: genuine.filter(l => l.status === 'won').length,
    lost: genuine.filter(l => l.status === 'lost').length,
    open: genuine.filter(l => l.status === 'call-tapped' || l.status === 'contacted').length,
    unanswered: genuine.filter(l => l.status === 'new').length,
    spamBlocked: inMonth.filter(l => l.status === 'spam-held').length,
    medianFirstActionMins: median(actions),
  };
}
