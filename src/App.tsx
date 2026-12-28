import { useEffect, useMemo, useState } from 'react';
import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import { INDUSTRIES, csvCell, escalationStage, isExcluded, reportTotals, spamCheck, type Client, type Lead, type LeadStatus } from './domain';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_KEY = 'li-demo-session';
const load = <T,>(k: string, f: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return f; } };
const uid = () => crypto.randomUUID();
const token = () => crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
const path = () => location.hash.replace(/^#/, '') || '/';
const go = (p: string) => { location.hash = `#${p}`; };
type Store = { clients: Client[]; setClients: React.Dispatch<React.SetStateAction<Client[]>>; leads: Lead[]; setLeads: React.Dispatch<React.SetStateAction<Lead[]>> };
const seedClients: Client[] = [{ id: 'ace-plumbing', name: 'Ace Plumbing', industry: 'plumbing', ownerName: 'Sam Owner', ownerEmail: 'sam@aceplumbing.example', ownerPhone: '+1 555 010 2030', backupEmail: '', timezone: 'America/New_York', openHour: 8, closeHour: 18, logoText: 'Ace Plumbing', smsConsent: true, testPassed: true, createdAt: new Date().toISOString() }];

export default function App({ hasBackend }: { hasBackend: boolean }) {
  const [route, setRoute] = useState(path);
  const [clients, setClients] = useState<Client[]>(() => load('li2-clients', seedClients));
  const [leads, setLeads] = useState<Lead[]>(() => load('li2-leads', []));
  useEffect(() => { const f = () => { setRoute(path()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => localStorage.setItem('li2-clients', JSON.stringify(clients)), [clients]);
  useEffect(() => localStorage.setItem('li2-leads', JSON.stringify(leads)), [leads]);
  const store: Store = { clients, setClients, leads, setLeads };
  if (route.startsWith('/lead/')) return <LeadPage store={store} tok={route.slice(6)} />;
  if (route.startsWith('/alerts/')) return <AlertPrefs store={store} clientId={route.slice(8)} />;
  if (route.startsWith('/report/')) return <ClientReport store={store} clientId={route.slice(8)} />;
  if (route === '/signup' || route === '/login') return <AuthPage hasBackend={hasBackend} signup={route === '/signup'} />;
  if (route === '/setup') return <Setup store={store} />;
  if (route === '/app' || route.startsWith('/app/')) return hasBackend
    ? <main><Authenticator>{({ signOut, user }) => <Dashboard store={store} userLabel={user?.signInDetails?.loginId ?? 'agency'} onSignOut={() => { signOut?.(); go('/'); }} />}</Authenticator></main>
    : <DemoGate store={store} />;
  return <Public route={route} />;
}

function Header({ route }: { route: string }) {
  const [open, setOpen] = useState(false);
  const links: [string, string][] = [['/how-it-works', 'How it works'], ['/sample-report', 'Sample report'], ['/pricing', 'Pricing'], ['/help', 'Help']];
  return <header className="site-header"><a className="skip" href="#content">Skip to content</a>
    <a className="brand" href="#/">LeadInbox</a>
    <nav className={open ? 'main-nav open' : 'main-nav'} aria-label="Main">
      {links.map(([p, l]) => <a key={p} href={`#${p}`} className={route === p ? 'current' : ''} onClick={() => setOpen(false)}>{l}</a>)}
      <a href="#/login" onClick={() => setOpen(false)}>Log in</a>
      <button className="btn-primary" onClick={() => go('/signup')}>Start free trial</button>
    </nav>
    <button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
  </header>;
}
function Closing() {
  return <section className="closing"><h2>Your next client report could write itself.</h2>
    <p>Try LeadInbox with one client for 14 days. No card needed.</p>
    <div className="row center"><button className="btn-primary" onClick={() => go('/signup')}>Start free trial</button>
    <button className="btn-secondary light" onClick={() => go('/sample-report')}>See a sample report</button></div></section>;
}
function Footer() {
  const col = (title: string, items: [string, string][]) => <div><h3>{title}</h3>{items.map(([p, l]) => <a key={p} href={`#${p}`}>{l}</a>)}</div>;
  return <footer className="site-footer"><div className="footer-grid">
    {col('Product', [['/how-it-works', 'How it works'], ['/sample-report', 'Sample report'], ['/pricing', 'Pricing'], ['/security', 'Security']])}
    {col('Support', [['/help', 'Help'], ['/contact', 'Contact'], ['/status', 'Service status'], ['/login', 'Log in']])}
    {col('Company', [['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/data-processing', 'Data terms'], ['/service-providers', 'Service providers']])}
  </div><p>[Legal business name] · [Mailing address] · © {new Date().getFullYear()} LeadInbox</p>
  <p>Not for health, legal, financial, payment or children's data.</p></footer>;
}
function Shell({ route, children, closing = true }: { route: string; children: React.ReactNode; closing?: boolean }) {
  return <div className="public"><Header route={route} /><main id="content">{children}</main>{closing && <Closing />}<Footer /></div>;
}

const SAMPLE = { month: 'November 2026', genuine: 24, prev: 19, median: 11, won: 9, lost: 6, open: 6, unanswered: 3, spam: 41,
  note: 'November was busier than October. Three leads are still waiting for a response, so let’s look at who covers Friday afternoons.' };
function SampleReportCard({ compact = false }: { compact?: boolean }) {
  const bar = (label: string, n: number, cls: string) => <div className="bar-row"><span>{label}</span><div className="bar"><div className={cls} style={{ width: `${(n / SAMPLE.genuine) * 100}%` }} /></div><strong>{n}</strong></div>;
  return <article className="report-card" aria-label="Sample report">
    <p className="sample-label">Sample data</p>
    <h3>Ace Plumbing: {SAMPLE.month} website report</h3>
    <p className="report-main">Your website brought in <strong>{SAMPLE.genuine} leads</strong>, five more than in October.</p>
    {!compact && <p className="agency-note">“{SAMPLE.note}”</p>}
    {bar('Won', SAMPLE.won, 'fill-won')}{bar('Lost', SAMPLE.lost, 'fill-lost')}{bar('Still open', SAMPLE.open, 'fill-open')}{bar('Unanswered', SAMPLE.unanswered, 'fill-unanswered')}
    <p>Your team's median time to first action was <strong>{SAMPLE.median} minutes</strong> during business hours.</p>
    {!compact && <><p>We held {SAMPLE.spam} suspicious messages.</p>
    <p className="muted">How we count: outcomes are marked by your team. First action means a call tap or status change, not a confirmed conversation.</p></>}
  </article>;
}

function Public({ route }: { route: string }) {
  if (route === '/') return <Shell route={route}><Home /></Shell>;
  if (route === '/how-it-works') return <Shell route={route}><HowItWorks /></Shell>;
  if (route === '/sample-report') return <Shell route={route}><section className="page narrow">
    <h1>See what your client sees.</h1><p className="sample-label">Sample report. Ace Plumbing and all figures are invented.</p>
    <SampleReportCard />
    <div className="row"><button className="btn-primary" onClick={() => go('/signup')}>Start free trial</button>
    <button className="btn-secondary" onClick={() => window.print()}>Download sample PDF</button></div></section></Shell>;
  if (route === '/pricing') return <Shell route={route}><Pricing /></Shell>;
  if (route === '/security') return <Shell route={route}><Security /></Shell>;
  if (route === '/help' || route.startsWith('/help/')) return <Shell route="/help"><Help route={route} /></Shell>;
  if (route === '/contact') return <Shell route={route} closing={false}><Contact /></Shell>;
  if (route === '/status') return <Shell route={route} closing={false}><section className="page narrow"><h1>Service status</h1>
    {['Forms', 'Email', 'Texts', 'App'].map(s => <p key={s}><span className="status-dot" /> {s}: operational (demo)</p>)}
    <p className="muted">In production this page runs separately from the main system.</p></section></Shell>;
  const legal: Record<string, [string, string[]]> = {
    '/privacy': ['Privacy policy', ['Data collected: agency account details, client contacts, form fields, delivery records and outcomes.', 'Purpose: deliver leads, send reminders, prepare reports, bill plans.', 'Sharing: only the service providers listed on the Service providers page. Lead data is never sold or used for advertising.', 'Retention: leads 365 days, held spam 30 days, backups up to 35 days.', 'Your rights: export or delete your data from Settings, or contact us.', 'Changes: we will post the new version here with its effective date.']],
    '/terms': ['Terms of service', ['Eligibility: agencies managing client websites.', 'Excluded data: health, legal, financial, payment, government ID and children’s data must not be sent through LeadInbox.', 'Acceptable use: only alert people who agreed to be contacted.', 'Trial: 14 days, one client, no card. Billing: monthly in US dollars; cancel anytime and the plan stays active until the end of the paid month.', 'Service limits and liability: to be finalized with legal review before launch.', 'Business details: [legal name, address, tax ID — to confirm].']],
    '/data-processing': ['Data terms', ['Roles: the agency decides why client data is processed; LeadInbox processes it on the agency’s instructions.', 'Security: encryption in transit and at rest, agency separation, two-step login, limited private links.', 'Incidents: we notify affected agencies without undue delay and follow a written incident plan.', 'Deletion: export or delete a lead, a client, or the whole account from Settings.', 'Approved service providers are listed on the Service providers page.']],
    '/service-providers': ['Service providers', ['Amazon Web Services — hosting, database, email sending (SES). Data handled: all service data. Location: United States.', 'Twilio — text alerts. Data handled: owner phone numbers and alert text with a private link. Location: United States.', 'Stripe — payments. Data handled: billing details; LeadInbox never handles card details. Location: United States.', 'Each provider’s date added will be shown here at launch.']],
  };
  if (legal[route]) { const [title, paras] = legal[route]; return <Shell route={route} closing={false}><section className="page narrow">
    <h1>{title}</h1><p className="muted">Effective date: [to confirm] · Draft — a US lawyer must review before launch.</p>
    <h2>Summary</h2><p>{paras[0]}</p>{paras.map((p, i) => <p key={i}>{p}</p>)}</section></Shell>; }
  return <Shell route={route} closing={false}><section className="page narrow"><h1>We can't find that page.</h1>
    <div className="row"><button className="btn-primary" onClick={() => go('/')}>Home</button>
    <button className="btn-secondary" onClick={() => go('/help')}>Help</button></div></section></Shell>;
}

function Home() {
  const faqs: [string, string][] = [
    ['Will it change how my form looks?', 'No. Your form keeps its own design. LeadInbox handles what happens after someone presses Send.'],
    ['Does it work with WordPress?', 'It works with custom HTML forms in WordPress. Some form plugins use their own sending method, so check our WordPress guide first.'],
    ['Do my clients need an account?', 'No. Each alert opens a private page where they can call the lead and record the result.'],
    ['Will you text the people who fill in the form?', 'No. We text only business owners and backup contacts who have agreed to it.'],
    ['Can I use it for a dental or medical site?', 'No. LeadInbox isn’t for health, legal, financial, payment or children’s data.'],
    ['What happens if I cancel?', 'You can export your data first. Your forms will need a new address before the service ends.'],
  ];
  const story: [string, string][] = [
    ['2:14 PM', 'Maria asks Ace Plumbing about a leaking water heater.'],
    ['2:14 PM', 'The owner gets an email and a text.'],
    ['2:29 PM', 'No response yet, so LeadInbox sends a reminder.'],
    ['2:31 PM', 'The owner taps Call.'],
    ['4:05 PM', 'The owner marks the job won.'],
    ['Next month', 'The result appears in the report.'],
  ];
  const rows: [string, string][] = [
    ['Keep the form you designed.', 'Connect an existing form. Your layout and styling stay as they are.'],
    ['Reach the person who can call back.', 'Alerts go to the business owner, not only to you.'],
    ['Know when a lead is waiting.', 'Reminders go to the owner, then a backup, then you.'],
    ['Send a report with your name on it.', 'Add your logo, color and a short note before it goes out.'],
  ];
  return <>
    <section className="hero-grid"><div>
      <h1 className="home-headline">Show every client what their website brought in.</h1>
      <p className="lede">LeadInbox alerts business owners the moment a website lead arrives, follows up if nobody responds, and gives you a branded report to send each month.</p>
      <div className="row"><button className="btn-primary" onClick={() => go('/signup')}>Start free trial</button>
      <button className="btn-secondary" onClick={() => go('/sample-report')}>See a sample report</button></div>
      <p className="muted">14 days free with one client. No card needed.</p></div>
      <SampleReportCard compact /></section>
    <section className="band-gray"><h2>“What am I paying you for each month?”</h2>
      <p className="lede">Updates and backups are easy to overlook. Leads aren't. LeadInbox turns the inquiries your sites already receive into something every client understands.</p></section>
    <section className="page"><h2>Follow one lead.</h2>
      <ol className="timeline">{story.map(([t, s]) => <li key={t + s}><strong>{t}</strong><span>{s}</span></li>)}</ol></section>
    <section className="page"><h2>Less chasing. More proof.</h2>
      {rows.map(([h, p]) => <div className="feature-row" key={h}><h3>{h}</h3><p>{p}</p></div>)}</section>
    <section className="page"><h2>Set up a client in three steps.</h2>
      <ol className="steps-num"><li>Add the client and who should receive leads.</li>
      <li>Paste one address or snippet into the form.</li><li>Send a test lead and go live.</li></ol>
      <a href="#/help">See setup guides</a></section>
    <section className="band-gray"><h2>Plans from $39 a month.</h2>
      <p>Every plan includes alerts, reminders and branded reports. Pay for the number of clients you manage.</p>
      <a href="#/pricing">Compare plans</a></section>
    <section className="page"><h2>Your clients' leads aren't our product.</h2>
      <ul className="checklist"><li>We don't sell lead data or use it for advertising.</li>
      <li>Each agency's data is kept separate.</li><li>You can export or delete it whenever you need to.</li>
      <li>We don't have a SOC 2 report yet, and we'll say so when that changes.</li></ul>
      <a href="#/security">Read about security</a></section>
    <section className="page narrow"><h2>Common questions</h2>
      {faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
  </>;
}

function HowItWorks() {
  const steps: [string, string][] = [
    ['1. Connect the form.', 'Works with HTML and Webflow forms, and custom WordPress forms. Paste the form address or snippet; your design stays.'],
    ['2. Check for spam.', 'Suspicious messages are held for you to review for 30 days. We don’t silently delete them.'],
    ['3. Alert the owner.', 'Email at once, plus a text if the owner consented themselves. The text carries the business name, the visitor’s first name and a private link — never the message.'],
    ['4. Follow up.', 'Owner at once, owner again after 15 minutes, backup after 30, you after 60. Only business hours count, and you can change the timing.'],
    ['5. Record the result.', 'The private lead page has Call, Email, Contacted, Won, Lost and Junk. No account needed.'],
    ['6. Send the report.', 'Review the branded monthly report, add your note, and send it. Figures can’t be edited.'],
  ];
  return <section className="page narrow"><h1>From website form to client report.</h1>
    <p className="lede">You set up each client once. LeadInbox handles the follow-up and prepares the monthly report.</p>
    {steps.map(([h, p]) => <div className="feature-row" key={h}><h2>{h}</h2><p>{p}</p></div>)}
    <h2>What LeadInbox doesn't do</h2>
    <p>No call tracking, no CRM, no website chat, and no automatic texts to visitors.</p></section>;
}

function Pricing() {
  const plans = [
    { name: 'Solo', price: 39, clients: 5, texts: '500', team: 1 },
    { name: 'Studio', price: 79, clients: 15, texts: '1,500', team: 3 },
    { name: 'Agency', price: 149, clients: 40, texts: '4,000', team: 10 },
  ];
  const faqs: [string, string][] = [
    ['What is a text segment?', 'A short text usually uses one segment. Longer texts use more. Email alerts don’t count.'],
    ['What if we run out?', 'Alerts continue by email. We don’t add surprise charges. Texts resume next month or when you upgrade.'],
    ['What counts as a client?', 'One business with its own report. It can have several forms.'],
    ['What happens after the trial?', 'Choose a plan to keep going. We’ll store new leads and email alerts for 14 more days, so your client isn’t cut off without warning.'],
    ['Do you offer annual plans?', 'Not yet.'],
  ];
  return <section className="page"><h1>Priced by client, not by feature.</h1>
    <p className="lede">Every plan includes everything. Choose the number of clients you manage.</p>
    <div className="plans">{plans.map(p => <article key={p.name} className={p.name === 'Studio' ? 'plan highlight' : 'plan'}>
      <h2>{p.name}</h2><p className="price">${p.price}<span> / month</span></p>
      <ul><li>{p.clients} clients</li><li>{p.texts} text segments a month</li><li>{p.team} team member{p.team > 1 ? 's' : ''}</li>
      <li>Email alerts and reminders</li><li>Branded reports</li><li>Spam review</li><li>Export</li></ul>
      <button className="btn-primary" onClick={() => go('/signup')}>Start free trial</button></article>)}</div>
    <p>Prices are in US dollars. Taxes may apply. Cancel anytime, and your plan stays active until the end of the paid month.</p>
    <p>More than 40 clients? <a href="#/contact">Contact us</a>.</p>
    <h2>Questions</h2>{faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>;
}

function Security() {
  const rows: [string, string][] = [
    ['What we store', 'Form fields, delivery records, actions and outcomes.'],
    ['What we don’t accept', 'Health, legal, financial, payment, government ID or children’s data.'],
    ['Who can see it', 'Your agency’s team, and anyone holding a private lead link. Support access happens only when needed and is recorded.'],
    ['How long we keep it', 'Leads for 365 days, held spam for 30 days, and backups for up to 35 days.'],
    ['How it is protected', 'Encryption in transit and at rest, agency separation, two-step login and limited private links.'],
    ['What we don’t have', 'We don’t currently have a SOC 2 report.'],
    ['Report a problem', 'Email [security@example.com — replace before launch] with what you found and how to reproduce it.'],
  ];
  return <section className="page narrow"><h1>How we protect your clients' leads.</h1>
    {rows.map(([h, p]) => <div className="feature-row" key={h}><h2>{h}</h2><p>{p}</p></div>)}
    <p className="muted">Last reviewed: December 28, 2026. Statements are published only after testing in the live system.</p></section>;
}

const HELP: Record<string, string[]> = {
  'Connect a form': ['HTML', 'Webflow', 'WordPress', 'Test a form', 'Fix a form that won’t send'],
  'Alerts': ['Add an owner', 'Text consent', 'Change reminder timing', 'Missing alerts'],
  'Leads and reports': ['Lead statuses', 'Release held spam', 'Review and send a report', 'How figures are calculated'],
  'Account': ['Add a teammate', 'Two-step login', 'Change plan', 'Export, delete or cancel'],
};
function Help({ route }: { route: string }) {
  const [q, setQ] = useState('');
  const article = decodeURIComponent(route.replace('/help/', ''));
  if (route.startsWith('/help/') && article) return <section className="page narrow">
    <a href="#/help">← Help</a><h1>{article}</h1><p className="muted">Last checked: December 28, 2026</p>
    <h2>What you need</h2><p>Your client added in LeadInbox and access to edit their website form.</p>
    <h2>Steps</h2><ol className="steps-num"><li>Open the client’s Form tab and copy the address or snippet.</li>
    <li>Paste it into the form without changing its design.</li><li>Send a test lead and confirm the owner alert arrives.</li></ol>
    <h2>Common errors</h2><p>If no test lead arrives after two minutes, check the form address, then see “Fix a form that won’t send.”</p>
    <p>Did this solve it? <a href="#/contact">Contact us</a> if not.</p></section>;
  return <section className="page"><h1>Help and setup guides</h1>
    <label>Search help<input value={q} onChange={e => setQ(e.target.value)} placeholder="Search articles" /></label>
    {Object.entries(HELP).map(([group, items]) => <div key={group}><h2>{group}</h2>
      {items.filter(i => i.toLowerCase().includes(q.toLowerCase())).map(i =>
        <p key={i}><a href={`#/help/${encodeURIComponent(i)}`}>{i}</a></p>)}</div>)}
    <p>Still stuck? <a href="#/contact">Contact us</a>.</p></section>;
}

function Contact() {
  const [sent, setSent] = useState(''); const [form, setForm] = useState({ name: '', email: '', topic: 'Sales', message: '' });
  const submit = (e: React.FormEvent) => { e.preventDefault();
    if (!EMAIL_RE.test(form.email)) return setSent('That email doesn’t look right. Check it and send again — your message is kept.');
    setSent(`Thanks, ${form.name || 'there'}. We’ll reply to ${form.email} within one business day.`); };
  return <section className="page narrow"><h1>Talk to a person.</h1>
    <form onSubmit={submit} className="stack">
      <label>Name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
      <label>Email<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></label>
      <label>Topic<select value={form.topic} onChange={e => setForm({ ...form, topic: e.target.value })}>
        {['Sales', 'Setup help', 'Billing', 'Security', 'Something else'].map(t => <option key={t}>{t}</option>)}</select></label>
      <label>Message<textarea value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} required /></label>
      <p className="muted">Please don't include passwords or your clients' lead details.</p>
      {sent && <p role="status">{sent}</p>}
      <button className="btn-primary">Send message</button></form></section>;
}

function AuthPage({ hasBackend, signup }: { hasBackend: boolean; signup: boolean }) {
  const [step, setStep] = useState<'form' | 'verify' | 'mfa'>('form');
  const [form, setForm] = useState({ name: '', agency: '', email: '', password: '', agree: false, code: '', saved: false, show: false });
  const [error, setError] = useState('');
  if (hasBackend) return <div className="auth-page"><a className="brand" href="#/">LeadInbox</a>
    <Authenticator>{() => <section><h1>Welcome</h1><button className="btn-primary" onClick={() => go('/app')}>Open LeadInbox</button></section>}</Authenticator></div>;
  const submit = (e: React.FormEvent) => { e.preventDefault();
    if (!EMAIL_RE.test(form.email)) return setError('Enter a valid work email.');
    if (form.password.length < 12) return setError('Password must be at least 12 characters.');
    if (signup && !form.agree) return setError('Tick the box to agree to the Terms and Data terms.');
    setError(''); setStep(signup ? 'verify' : 'mfa'); };
  const finish = () => { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: form.email, expires: Date.now() + 12 * 3600000 })); go(signup ? '/setup' : '/app'); };
  return <div className="auth-page"><a className="brand" href="#/">LeadInbox</a>
    <p className="sample-label">Demo: format checks only, password never stored. Production: Cognito, leaked-password check, required two-step login.</p>
    {step === 'form' && <section className="auth-card"><h1>{signup ? 'Start your 14-day trial.' : 'Log in'}</h1>
      {signup && <p>Try one client. No card needed.</p>}
      <form onSubmit={submit} className="stack">
        {signup && <><label>Your name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
        <label>Agency name<input value={form.agency} onChange={e => setForm({ ...form, agency: e.target.value })} required /></label></>}
        <label>{signup ? 'Work email' : 'Email'}<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></label>
        <label>Password<span className="row"><input type={form.show ? 'text' : 'password'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
        <button type="button" className="btn-text" onClick={() => setForm({ ...form, show: !form.show })}>{form.show ? 'Hide' : 'Show'}</button></span></label>
        {signup && <label className="check"><input type="checkbox" checked={form.agree} onChange={e => setForm({ ...form, agree: e.target.checked })} />
          I agree to the <a href="#/terms">Terms</a> and <a href="#/data-processing">Data terms</a> and have read the <a href="#/privacy">Privacy policy</a>.</label>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn-primary">{signup ? 'Create account' : 'Log in'}</button></form>
      <p>{signup ? <a href="#/login">Already have an account? Log in</a> : <><a href="#/signup">Start free trial</a> · <a href="#/login" onClick={e => { e.preventDefault(); setError('If that account exists, we’ve sent a link.'); }}>Forgot password?</a></>}</p></section>}
    {step === 'verify' && <section className="auth-card"><h1>Check your email.</h1>
      <p>We sent a 6-digit code to {form.email}. It lasts 10 minutes. (Demo: any 6 digits.)</p>
      <form onSubmit={e => { e.preventDefault(); if (/^\d{6}$/.test(form.code)) setStep('mfa'); else setError('Enter the 6-digit code.'); }} className="stack">
        <label>Code<input inputMode="numeric" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} /></label>
        {error && <p className="error">{error}</p>}<button className="btn-primary">Verify email</button></form>
      <p><button className="btn-text" onClick={() => setError('A new code is on its way.')}>Send a new code</button> · <button className="btn-text" onClick={() => setStep('form')}>Use a different email</button></p></section>}
    {step === 'mfa' && <section className="auth-card"><h1>Set up two-step login</h1>
      <p>Scan the QR code with an authenticator app, or enter this key: <code>DEMO-KEY-XXXX</code></p>
      <div className="qr" aria-label="QR code placeholder">QR</div>
      <p>Recovery codes (save these):</p><pre>{Array.from({ length: 10 }, (_, i) => `demo-recovery-${i + 1}`).join('\n')}</pre>
      <label className="check"><input type="checkbox" checked={form.saved} onChange={e => setForm({ ...form, saved: e.target.checked })} /> I've saved these codes.</label>
      <button className="btn-primary" disabled={!form.saved} onClick={finish}>Continue</button></section>}
  </div>;
}

function Setup({ store }: { store: Store }) {
  const [step, setStep] = useState(1); const [error, setError] = useState('');
  const [brand, setBrand] = useState({ name: '', color: '#14213D', replyTo: '' });
  const [client, setClient] = useState({ name: '', industry: 'plumbing', timezone: 'America/New_York', phone: '', ownerName: '', ownerEmail: '', ownerPhone: '', backupEmail: '' });
  const steps = ['Your brand', 'Add a client', 'Choose who gets leads', 'Connect the form', 'Test it', 'Go live'];
  const next = () => {
    if (step === 1 && !EMAIL_RE.test(brand.replyTo)) return setError('Enter a reply-to email to verify.');
    if (step === 2) { if (isExcluded(client.industry)) return setError('LeadInbox isn’t built for this type of data, so this client can’t be added.');
      if (!client.name.trim()) return setError('Enter the business name.'); }
    if (step === 3 && !EMAIL_RE.test(client.ownerEmail)) return setError('Enter the owner’s email.');
    if (step === 3) { const c: Client = { id: uid(), name: client.name, industry: client.industry, ownerName: client.ownerName, ownerEmail: client.ownerEmail,
      ownerPhone: client.ownerPhone, backupEmail: client.backupEmail, timezone: client.timezone, openHour: 8, closeHour: 18,
      logoText: client.name, smsConsent: false, testPassed: false, createdAt: new Date().toISOString() };
      store.setClients(cs => [c, ...cs]); }
    setError(''); setStep(Math.min(6, step + 1)); };
  return <div className="auth-page"><a className="brand" href="#/">LeadInbox</a>
    <section className="auth-card wide"><h1>Let's connect your first client.</h1>
    <ol className="setup-steps">{steps.map((s, i) => <li key={s} className={step === i + 1 ? 'current' : step > i + 1 ? 'done' : ''}>{i + 1}. {s}</li>)}</ol>
    {error && <p className="error" role="alert">{error}</p>}
    {step === 1 && <div className="stack"><label>Agency name<input value={brand.name} onChange={e => setBrand({ ...brand, name: e.target.value })} /></label>
      <label>Brand color<input type="color" value={brand.color} onChange={e => setBrand({ ...brand, color: e.target.value })} /></label>
      <label>Reply-to email<input type="email" value={brand.replyTo} onChange={e => setBrand({ ...brand, replyTo: e.target.value })} /></label>
      <div className="report-card"><p className="sample-label">Report preview</p><h3 style={{ color: brand.color }}>{brand.name || 'Your agency'} — monthly report</h3></div></div>}
    {step === 2 && <div className="stack"><label>Business name<input value={client.name} onChange={e => setClient({ ...client, name: e.target.value })} /></label>
      <label>Industry<select value={client.industry} onChange={e => setClient({ ...client, industry: e.target.value })}>{INDUSTRIES.map(i => <option key={i}>{i}</option>)}</select></label>
      <label>Time zone<input value={client.timezone} onChange={e => setClient({ ...client, timezone: e.target.value })} /></label>
      <label>Business phone<input value={client.phone} onChange={e => setClient({ ...client, phone: e.target.value })} /></label></div>}
    {step === 3 && <div className="stack"><label>Owner name<input value={client.ownerName} onChange={e => setClient({ ...client, ownerName: e.target.value })} /></label>
      <label>Owner email<input type="email" value={client.ownerEmail} onChange={e => setClient({ ...client, ownerEmail: e.target.value })} /></label>
      <label>Owner phone (optional)<input value={client.ownerPhone} onChange={e => setClient({ ...client, ownerPhone: e.target.value })} /></label>
      <label>Backup email (optional)<input type="email" value={client.backupEmail} onChange={e => setClient({ ...client, backupEmail: e.target.value })} /></label></div>}
    {step === 4 && <div className="stack"><p>HTML, Webflow or WordPress: paste this address into the form.</p>
      <pre>{`https://YOUR-API-URL/submit/${store.clients[0]?.id ?? 'client-id'}`}</pre>
      <button className="btn-secondary" onClick={() => navigator.clipboard?.writeText('https://YOUR-API-URL/submit/client-id')}>Copy</button></div>}
    {step === 5 && <div className="stack"><p>Waiting for your test lead… Send one from the client’s form, or use the dashboard’s test lead.</p>
      <p className="muted">No test lead after two minutes? Check the form address — see <a href="#/help/Fix%20a%20form%20that%20won’t%20send">Fix a form that won’t send</a>.</p></div>}
    {step === 6 && <div className="stack"><p>Recipients: {client.ownerEmail}. Reminders: 15 / 30 / 60 minutes, business hours.</p>
      <button className="btn-primary" onClick={() => go('/app')}>Go live</button></div>}
    {step < 6 && <div className="row"><button className="btn-primary" onClick={next}>Continue</button>
      <button className="btn-text" onClick={() => go('/app')}>Close and finish later</button></div>}
    </section></div>;
}

function DemoGate({ store }: { store: Store }) {
  const session = (() => { try { const r = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? ''); return r.expires > Date.now() ? r : null; } catch { return null; } })();
  useEffect(() => { if (!session) go('/login'); }, [session]);
  if (!session) return <main className="page"><p>Redirecting to log in…</p></main>;
  return <Dashboard store={store} userLabel={session.email} onSignOut={() => { sessionStorage.removeItem(SESSION_KEY); go('/'); }} />;
}

function setLeadStatus(store: Store, lead: Lead, status: LeadStatus, by = 'owner') {
  store.setLeads(ls => ls.map(l => l.id === lead.id ? { ...l, status, firstActionAt: l.firstActionAt ?? new Date().toISOString(),
    events: [...l.events, { action: status, at: new Date().toISOString(), by }] } : l));
}
const statusLabel = (s: LeadStatus) => s === 'new' ? 'Unanswered' : s === 'call-tapped' ? 'Call tapped' : s === 'spam-held' ? 'Held spam' : s[0].toUpperCase() + s.slice(1);
const waiting = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} hr` : `${Math.round(m / 1440)} days`; };

function LeadPage({ store, tok }: { store: Store; tok: string }) {
  const [toast, setToast] = useState('');
  const lead = store.leads.find(l => l.token === tok);
  const client = lead && store.clients.find(c => c.id === lead.clientId);
  if (!lead || !client) return <main className="private-page"><h1>This private link has expired.</h1>
    <p>Ask your web designer for a new one.</p></main>;
  const act = (s: LeadStatus) => { setLeadStatus(store, lead, s); setToast(`Marked as ${statusLabel(s).toLowerCase()}.`); };
  return <main className="private-page">
    <p className="brand">{client.logoText || client.name}</p>
    <p className="unanswered-marker">● New lead · waiting {waiting(lead.createdAt)}</p>
    <h1>{lead.name || 'Website visitor'}</h1><p className="lede">{lead.message}</p>
    {lead.phone && <a className="call-btn" href={`tel:${lead.phone}`} onClick={() => act('call-tapped')}>Call {lead.name.split(' ')[0]} · {lead.phone}</a>}
    {lead.email && <a className="btn-secondary block" href={`mailto:${lead.email}`}>Email {lead.name.split(' ')[0]}</a>}
    <h2>What happened?</h2>
    <div className="outcome-grid">{(['contacted', 'won', 'lost', 'junk'] as LeadStatus[]).map(s =>
      <button key={s} className={lead.status === s ? 'outcome selected' : 'outcome'} onClick={() => act(s)}>{statusLabel(s)}</button>)}</div>
    {toast && <p role="status">{toast} <button className="btn-text" onClick={() => act('new')}>Undo</button></p>}
    <p className="muted">Received {new Date(lead.createdAt).toLocaleString()} · Status: {statusLabel(lead.status)}</p>
    <p><a href={`#/alerts/${client.id}`}>Change my alerts</a> · <a href="#/help">Get help</a></p>
    <footer className="powered">Powered by LeadInbox</footer></main>;
}

function AlertPrefs({ store, clientId }: { store: Store; clientId: string }) {
  const client = store.clients.find(c => c.id === clientId);
  const [consent, setConsent] = useState(false); const [phone, setPhone] = useState(''); const [msg, setMsg] = useState('');
  if (!client) return <main className="private-page"><h1>This private link has expired.</h1></main>;
  return <main className="private-page"><h1>How should we reach you?</h1>
    <p>Email alerts are on for {client.ownerEmail}.</p>
    <div className="stack"><label>Mobile number<input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1 555 010 2030" /></label>
    <label className="check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
      Send me text alerts about new leads for {client.name}. Message frequency varies. Message and data rates may apply. Reply STOP to end or HELP for help.</label>
    <p><a href="#/terms">Terms</a> · <a href="#/privacy">Privacy</a> · Texts are never required to use LeadInbox.</p>
    <button className="btn-primary" disabled={!consent || !phone} onClick={() => { store.setClients(cs => cs.map(c => c.id === client.id ? { ...c, smsConsent: true, ownerPhone: phone } : c)); setMsg('Text alerts are on. We sent a verification code.'); }}>Turn on text alerts</button>
    <button className="btn-secondary" onClick={() => { store.setClients(cs => cs.map(c => c.id === client.id ? { ...c, smsConsent: false } : c)); setMsg('Text alerts are off. You’ll still get leads by email.'); }}>Turn off text alerts</button>
    {msg && <p role="status">{msg}</p>}</div>
    <footer className="powered">Powered by LeadInbox</footer></main>;
}

function ClientReport({ store, clientId }: { store: Store; clientId: string }) {
  const client = store.clients.find(c => c.id === clientId);
  const [brand] = useState(() => load('li2-brand', 'Your Studio'));
  if (!client) return <main className="private-page"><h1>This private link has expired.</h1></main>;
  const month = new Date().toISOString().slice(0, 7);
  const t = reportTotals(store.leads, client.id, month);
  const bar = (label: string, n: number, cls: string) => <div className="bar-row"><span>{label}</span>
    <div className="bar"><div className={cls} style={{ width: t.genuine ? `${(n / t.genuine) * 100}%` : '0%' }} /></div><strong>{n}</strong></div>;
  return <main className="private-page wide"><p className="brand">{brand}</p>
    <h1>{client.name}: {month} website report</h1>
    <p className="report-main">Your website brought in {t.genuine} lead{t.genuine === 1 ? '' : 's'}.</p>
    {bar('Won', t.won, 'fill-won')}{bar('Lost', t.lost, 'fill-lost')}{bar('Still open', t.open, 'fill-open')}{bar('Unanswered', t.unanswered, 'fill-unanswered')}
    <p>{t.medianFirstActionMins === null ? 'Too few answered leads to show a median response time yet.'
      : `Your team’s median time to first action was ${Math.round(t.medianFirstActionMins)} minutes during business hours.`}</p>
    <p>We held {t.spamBlocked} suspicious messages.</p>
    <p className="muted">How we count: outcomes are marked by your team. First action means a call tap or status change, not a confirmed conversation.</p>
    <button className="btn-secondary" onClick={() => window.print()}>Download PDF</button>
    <footer className="powered">Powered by LeadInbox</footer></main>;
}

type Tab = 'clients' | 'leads' | 'spam' | 'reports' | 'settings';
function Dashboard({ store, userLabel, onSignOut }: { store: Store; userLabel: string; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>('clients');
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [search, setSearch] = useState(''); const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all');
  const [brand, setBrand] = useState(() => load('li2-brand', 'Your Studio'));
  const [reportNote, setReportNote] = useState('');
  const [selectedClient, setSelectedClient] = useState<string>('');
  const [form, setForm] = useState({ name: '', industry: 'plumbing', ownerName: '', ownerEmail: '', ownerPhone: '', backupEmail: '', timezone: 'America/New_York', openHour: 8, closeHour: 18, logoText: '', smsConsent: false });
  const [test, setTest] = useState({ clientId: '', name: '', email: '', phone: '', message: '' });
  useEffect(() => localStorage.setItem('li2-brand', JSON.stringify(brand)), [brand]);
  const unanswered = (cid: string) => store.leads.filter(l => l.clientId === cid && l.status === 'new').length;
  const held = store.leads.filter(l => l.status === 'spam-held');
  const sortedClients = useMemo(() => [...store.clients].sort((a, b) => unanswered(b.id) - unanswered(a.id)), [store.clients, store.leads]);
  const visibleLeads = store.leads.filter(l => l.status !== 'spam-held' && (statusFilter === 'all' || l.status === statusFilter)
    && (!selectedClient || l.clientId === selectedClient) && (l.name + l.email + l.message).toLowerCase().includes(search.toLowerCase()));
  const month = new Date().toISOString().slice(0, 7);
  const clientName = (id: string) => store.clients.find(c => c.id === id)?.name ?? '';

  function addClient(e: React.FormEvent) { e.preventDefault();
    if (isExcluded(form.industry)) return setError('LeadInbox isn’t built for this type of data, so this client can’t be added.');
    if (!form.name.trim() || !EMAIL_RE.test(form.ownerEmail)) return setError('Client name and a valid owner email are required.');
    const c: Client = { id: uid(), ...form, name: form.name.trim().slice(0, 80), testPassed: false, createdAt: new Date().toISOString() };
    store.setClients(cs => [c, ...cs]); setNotice(`Client added. No live alerts until a test lead succeeds for ${c.name}.`); setError(''); }
  function submitTest(e: React.FormEvent) { e.preventDefault();
    const client = store.clients.find(c => c.id === (test.clientId || store.clients[0]?.id));
    if (!client) return setError('Add a client first.');
    if (test.email && !EMAIL_RE.test(test.email)) return setError('Visitor email is not valid.');
    const reason = spamCheck(test);
    const lead: Lead = { id: uid(), clientId: client.id, token: token(), name: test.name.slice(0, 100), email: test.email.slice(0, 254),
      phone: test.phone.slice(0, 30), message: test.message.slice(0, 5000), status: reason ? 'spam-held' : 'new',
      spamReason: reason ?? undefined, createdAt: new Date().toISOString(),
      events: [{ action: reason ? 'spam-held' : 'received', at: new Date().toISOString(), by: 'system' }] };
    store.setLeads(ls => [lead, ...ls]);
    if (!reason) store.setClients(cs => cs.map(c => c.id === client.id ? { ...c, testPassed: true } : c));
    setNotice(reason ? `Held as suspected spam (${reason}). Release it from Held spam to alert the owner.`
      : `Lead stored, then owner alerted. Private lead link: #/lead/${lead.token}`);
    setError(''); setTab(reason ? 'spam' : 'leads'); }
  function exportCsv(rows = store.leads) {
    const data = [['Received', 'Client', 'Status', 'Name', 'Email', 'Phone', 'Message'],
      ...rows.map(l => [l.createdAt, clientName(l.clientId), statusLabel(l.status), l.name, l.email, l.phone, l.message])];
    const url = URL.createObjectURL(new Blob([data.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'leadinbox-leads.csv'; a.click(); URL.revokeObjectURL(url); }
  const snippet = (c: Client) => `<form action="https://YOUR-API-URL/submit/${c.id}" method="POST">\n  <input name="name" required />\n  <input name="email" type="email" />\n  <input name="phone" />\n  <textarea name="message"></textarea>\n  <input name="_gotcha" style="display:none" tabindex="-1" autocomplete="off" />\n  <button type="submit">Send</button>\n</form>`;

  const nav: [Tab, string, number][] = [['clients', 'Clients', 0], ['leads', 'Leads', store.leads.filter(l => l.status === 'new').length],
    ['spam', 'Held spam', held.length], ['reports', 'Reports', 0], ['settings', 'Settings', 0]];
  return <div className="app-frame">
    <aside className="app-side"><a className="brand" href="#/">LeadInbox</a>
      <nav>{nav.map(([t, l, n]) => <button key={t} className={tab === t ? 'side-link current' : 'side-link'} onClick={() => setTab(t)}>
        {l}{n > 0 && <span className="count">{n}</span>}</button>)}</nav>
      <div className="side-bottom"><p>{brand}</p><p className="muted">{userLabel}</p>
        <a href="#/help">Help</a><button className="btn-text" onClick={onSignOut}>Log out</button></div></aside>
    <main className="app-main">
      <p className="sample-label">Demo mode: data stays in your browser. Production: Amplify + Cognito + DynamoDB + SQS + SES/Twilio.</p>
      {error && <p className="error" role="alert">{error}</p>}{notice && <p className="notice" role="status">{notice}</p>}

      {tab === 'clients' && <><div className="page-head"><h1>Clients</h1></div>
        <section className="panel"><h2>Add client</h2>
          <form onSubmit={addClient} className="stack">
            <div className="row"><label>Business name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
            <label>Industry<select value={form.industry} onChange={e => setForm({ ...form, industry: e.target.value })}>{INDUSTRIES.map(i => <option key={i}>{i}</option>)}</select></label></div>
            <div className="row"><label>Owner name<input value={form.ownerName} onChange={e => setForm({ ...form, ownerName: e.target.value })} /></label>
            <label>Owner email<input type="email" value={form.ownerEmail} onChange={e => setForm({ ...form, ownerEmail: e.target.value })} required /></label>
            <label>Owner phone (optional)<input value={form.ownerPhone} onChange={e => setForm({ ...form, ownerPhone: e.target.value })} /></label></div>
            <div className="row"><label>Backup email (optional)<input type="email" value={form.backupEmail} onChange={e => setForm({ ...form, backupEmail: e.target.value })} /></label>
            <label>Time zone<input value={form.timezone} onChange={e => setForm({ ...form, timezone: e.target.value })} /></label>
            <label>Logo text<input value={form.logoText} onChange={e => setForm({ ...form, logoText: e.target.value })} /></label></div>
            <div className="row"><label>Opens<input type="number" min={0} max={23} value={form.openHour} onChange={e => setForm({ ...form, openHour: Number(e.target.value) })} /></label>
            <label>Closes<input type="number" min={0} max={23} value={form.closeHour} onChange={e => setForm({ ...form, closeHour: Number(e.target.value) })} /></label>
            <label className="check"><input type="checkbox" checked={form.smsConsent} onChange={e => setForm({ ...form, smsConsent: e.target.checked })} /> Owner consented to texts themselves</label></div>
            <button className="btn-primary">Add client</button></form></section>
        {sortedClients.length === 0 && <p>No clients yet. Add your first client to start receiving leads.</p>}
        <table className="table"><thead><tr><th>Client</th><th>Unanswered</th><th>Oldest waiting</th><th>Leads this month</th><th>Status</th><th /></tr></thead>
          <tbody>{sortedClients.map(c => { const oldest = store.leads.filter(l => l.clientId === c.id && l.status === 'new').sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
            return <tr key={c.id}><td><strong>{c.name}</strong><br /><span className="muted">{c.industry} · {c.ownerEmail}</span>
              <details><summary>Form snippet</summary><pre>{snippet(c)}</pre></details></td>
              <td>{unanswered(c.id) > 0 ? <span className="unanswered-marker">● {unanswered(c.id)}</span> : 0}</td>
              <td>{oldest ? waiting(oldest.createdAt) : '—'}</td>
              <td>{store.leads.filter(l => l.clientId === c.id && l.createdAt.startsWith(month) && l.status !== 'spam-held').length}</td>
              <td><span className="pill">{c.testPassed ? 'Live' : 'Setup unfinished'}</span></td>
              <td><button className="btn-text danger-text" onClick={() => { if (confirm(`Archive ${c.name}? Confirm their website form has been changed first.`)) {
                store.setClients(cs => cs.filter(x => x.id !== c.id)); store.setLeads(ls => ls.filter(l => l.clientId !== c.id)); } }}>Archive</button></td></tr>; })}</tbody></table></>}

      {tab === 'leads' && <><div className="page-head"><h1>Leads</h1><button className="btn-secondary" onClick={() => exportCsv(visibleLeads)}>Export current list</button></div>
        <section className="panel"><h2>Send a test lead</h2>
          <form onSubmit={submitTest} className="stack">
            <label>Client<select value={test.clientId} onChange={e => setTest({ ...test, clientId: e.target.value })}>
              <option value="">First client</option>{store.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <div className="row"><label>Visitor name<input value={test.name} onChange={e => setTest({ ...test, name: e.target.value })} /></label>
            <label>Visitor email<input type="email" value={test.email} onChange={e => setTest({ ...test, email: e.target.value })} /></label>
            <label>Visitor phone<input value={test.phone} onChange={e => setTest({ ...test, phone: e.target.value })} /></label></div>
            <label>Message<textarea value={test.message} onChange={e => setTest({ ...test, message: e.target.value })} /></label>
            <button className="btn-primary">Send test lead</button></form></section>
        <div className="row"><label>Search<input value={search} onChange={e => setSearch(e.target.value)} /></label>
          <label>Client<select value={selectedClient} onChange={e => setSelectedClient(e.target.value)}>
            <option value="">All clients</option>{store.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          {(['all', 'new', 'call-tapped', 'contacted', 'won', 'lost', 'junk'] as const).map(s =>
            <button key={s} className={statusFilter === s ? 'btn-secondary selected' : 'btn-secondary'} onClick={() => setStatusFilter(s)}>{s === 'all' ? 'All' : statusLabel(s)}</button>)}</div>
        {visibleLeads.length === 0 && <p>No leads match these filters. <button className="btn-text" onClick={() => { setSearch(''); setStatusFilter('all'); setSelectedClient(''); }}>Clear filters</button></p>}
        <table className="table"><thead><tr><th>Received</th><th>Client</th><th>Name</th><th>Message</th><th>Status</th><th>Escalation</th><th /></tr></thead>
          <tbody>{visibleLeads.slice(0, 50).map(l => <tr key={l.id}>
            <td>{new Date(l.createdAt).toLocaleString()}</td><td>{clientName(l.clientId)}</td><td>{l.name}</td>
            <td>{l.message.slice(0, 80)}</td><td><span className="pill">{statusLabel(l.status)}</span></td><td>{escalationStage(l)}</td>
            <td><a href={`#/lead/${l.token}`}>Open</a>{' '}
              {(['contacted', 'won', 'lost', 'junk'] as LeadStatus[]).map(s =>
                <button key={s} className="btn-text" onClick={() => setLeadStatus(store, l, s, 'agency')}>{statusLabel(s)}</button>)}
              <button className="btn-text danger-text" onClick={() => { if (confirm('Delete this lead? You can’t undo this.')) store.setLeads(ls => ls.filter(x => x.id !== l.id)); }}>Delete</button></td></tr>)}</tbody></table></>}

      {tab === 'spam' && <><div className="page-head"><h1>Held spam</h1></div>
        <p>These look suspicious, so no one was alerted. We delete them after 30 days.</p>
        {held.length === 0 && <p>Nothing held right now.</p>}
        <table className="table"><thead><tr><th>Received</th><th>Client</th><th>Preview</th><th>Why held</th><th /></tr></thead>
          <tbody>{held.map(l => <tr key={l.id}><td>{new Date(l.createdAt).toLocaleString()}</td><td>{clientName(l.clientId)}</td>
            <td>{l.message.slice(0, 80)}</td><td>{l.spamReason}</td>
            <td><button className="btn-secondary" onClick={() => { setLeadStatus(store, l, 'new', 'agency'); setNotice('Released. Owner alerted.'); }}>Not spam: alert owner</button>{' '}
            <button className="btn-text danger-text" onClick={() => store.setLeads(ls => ls.filter(x => x.id !== l.id))}>Delete</button></td></tr>)}</tbody></table></>}

      {tab === 'reports' && <><div className="page-head"><h1>Reports</h1></div>
        <div className="row"><label>Agency brand<input value={brand} onChange={e => setBrand(e.target.value)} /></label>
        <label>Agency note (500 characters)<input maxLength={500} value={reportNote} onChange={e => setReportNote(e.target.value)} /></label></div>
        <table className="table"><thead><tr><th>Client</th><th>Month</th><th>Leads</th><th>Won</th><th>Status</th><th /></tr></thead>
          <tbody>{store.clients.map(c => { const t = reportTotals(store.leads, c.id, month); return <tr key={c.id}>
            <td>{c.name}</td><td>{month}</td><td>{t.genuine}</td><td>{t.won}</td><td><span className="pill">Ready to review</span></td>
            <td><a href={`#/report/${c.id}`}>Review report</a></td></tr>; })}</tbody></table>
        {store.clients.map(c => { const t = reportTotals(store.leads, c.id, month); return <article key={c.id} className="report-card">
          <p className="brand">{brand}</p><h3>{c.name}: {month} website report</h3>
          <p className="report-main">Your website brought in {t.genuine} leads.</p>
          {reportNote && <p className="agency-note">“{reportNote}”</p>}
          <p>{t.won} marked as won by your team · {t.lost} lost · {t.open} still open · {t.unanswered} unanswered · {t.spamBlocked} spam held</p>
          <div className="row"><button className="btn-primary" onClick={() => setNotice(`Report sent to ${c.ownerEmail}. (Demo)`)}>Send report</button>
          <button className="btn-secondary" onClick={() => window.print()}>Download PDF</button>
          <button className="btn-secondary" onClick={() => setNotice('Draft saved.')}>Save draft</button></div></article>; })}</>}

      {tab === 'settings' && <><div className="page-head"><h1>Settings</h1></div>
        {[['Brand', 'Agency name, logo, color and reply-to email, with live preview.'],
          ['Team', 'Owner can do everything. Members manage clients, leads and reports, but not billing, team or account deletion.'],
          ['Security', 'Password, two-step login, recovery codes, signed-in devices, sign out everywhere.'],
          ['Notifications', 'Unanswered-lead emails, daily spam summary, reports ready, billing.'],
          ['Billing', 'Solo $39 (5 clients) · Studio $79 (15) · Agency $149 (40), through hosted Stripe checkout. LeadInbox never handles card details.'],
          ['Data', 'Leads kept 365 days, held spam 30 days. Export everything, delete a client’s data, or delete the account.']]
          .map(([h, p]) => <section key={h} className="panel"><h2>{h}</h2><p>{p}</p></section>)}
        <div className="row"><button className="btn-secondary" onClick={() => exportCsv()}>Export everything</button>
        <button className="btn-danger" onClick={() => { if (confirm('Delete ALL clients and leads?')) { store.setClients([]); store.setLeads([]); } }}>Delete all my data</button></div></>}
    </main>
    <nav className="app-bottom">{nav.slice(0, 4).map(([t, l]) =>
      <button key={t} className={tab === t ? 'current' : ''} onClick={() => setTab(t)}>{l}</button>)}
      <button className={tab === 'settings' ? 'current' : ''} onClick={() => setTab('settings')}>More</button></nav>
  </div>;
}
