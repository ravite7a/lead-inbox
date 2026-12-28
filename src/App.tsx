import { useEffect, useMemo, useState } from 'react';
import { triageSubmission, type Triage } from './triage';

interface FormEndpoint { id: string; name: string; notifyEmail: string; createdAt: string }
interface Submission {
  id: string; formId: string; name: string; email: string; message: string;
  triage: Triage; spamScore: number; summary: string; status: 'new' | 'read' | 'archived';
  createdAt: string;
}

const load = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? '') as T; } catch { return fallback; }
};

const seedForms: FormEndpoint[] = [
  { id: 'demo-form', name: 'My website contact form', notifyEmail: 'you@example.com', createdAt: new Date().toISOString() },
];

export default function App() {
  const [forms, setForms] = useState<FormEndpoint[]>(() => load('li-forms', seedForms));
  const [subs, setSubs] = useState<Submission[]>(() => load('li-subs', []));
  const [filter, setFilter] = useState<'all' | Triage>('all');
  const [formName, setFormName] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [test, setTest] = useState({ name: '', email: '', message: '' });

  useEffect(() => localStorage.setItem('li-forms', JSON.stringify(forms)), [forms]);
  useEffect(() => localStorage.setItem('li-subs', JSON.stringify(subs)), [subs]);

  const visible = useMemo(
    () => subs.filter((s) => filter === 'all' || s.triage === filter),
    [subs, filter],
  );
  const counts = useMemo(() => ({
    hot: subs.filter((s) => s.triage === 'hot').length,
    spam: subs.filter((s) => s.triage === 'spam').length,
    total: subs.length,
  }), [subs]);

  const activeForm = forms[0];
  const embed = activeForm
    ? `<form action="https://YOUR-API-URL/submit/${activeForm.id}" method="POST">\n  <input name="name" placeholder="Your name" />\n  <input name="email" type="email" placeholder="Email" />\n  <textarea name="message"></textarea>\n  <!-- honeypot: hidden from humans, bots fill it and get quarantined -->\n  <input name="_gotcha" style="display:none" tabindex="-1" autocomplete="off" />\n  <button type="submit">Send</button>\n</form>`
    : '';

  function addForm(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    setForms([{ id: crypto.randomUUID().slice(0, 8), name: formName, notifyEmail, createdAt: new Date().toISOString() }, ...forms]);
    setFormName(''); setNotifyEmail('');
  }

  function exportCsv() {
    const rows = [['createdAt','triage','spamScore','name','email','message'],
      ...subs.map((s) => [s.createdAt, s.triage, String(s.spamScore), s.name, s.email, s.message])];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'leadinbox-export.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  function deleteAllData() {
    if (!confirm('Delete all forms and submissions? This cannot be undone.')) return;
    setForms([]); setSubs([]);
    localStorage.removeItem('li-forms'); localStorage.removeItem('li-subs');
  }

  function sendTest(e: React.FormEvent) {
    e.preventDefault();
    if (!activeForm) return;
    const result = triageSubmission(test);
    setSubs([{
      id: crypto.randomUUID(), formId: activeForm.id, ...test, ...result,
      status: 'new', createdAt: new Date().toISOString(),
    }, ...subs]);
    setTest({ name: '', email: '', message: '' });
  }

  return (
    <main>
      <header>
        <h1>LeadInbox</h1>
        <p>Form backend for agencies &amp; freelancers — every submission triaged as hot lead, support, or spam, with instant alerts. No backend to maintain.</p>
        <p className="badge">Demo mode: data is saved in your browser until you deploy the Amplify backend. See README.</p>
      </header>

      <section className="stats">
        <div><strong>{counts.total}</strong><span>submissions</span></div>
        <div><strong>{counts.hot}</strong><span>hot leads</span></div>
        <div><strong>{counts.spam}</strong><span>spam caught</span></div>
        <div><strong>$19–49</strong><span>/ month pricing</span></div>
      </section>

      <section>
        <h2>1. Your forms</h2>
        <form onSubmit={addForm} className="row">
          <input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Form name, e.g. Client site contact" />
          <input value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} placeholder="Alert email" type="email" />
          <button>Create form</button>
        </form>
        <ul>{forms.map((f) => <li key={f.id}><strong>{f.name}</strong> <code>{f.id}</code> {f.notifyEmail && <>→ {f.notifyEmail}</>}</li>)}</ul>
        {activeForm && <><h3>Embed snippet for “{activeForm.name}”</h3><pre>{embed}</pre></>}
      </section>

      <section>
        <h2>2. Try a submission</h2>
        <form onSubmit={sendTest} className="stack">
          <input value={test.name} onChange={(e) => setTest({ ...test, name: e.target.value })} placeholder="Name" />
          <input value={test.email} onChange={(e) => setTest({ ...test, email: e.target.value })} placeholder="Email" />
          <textarea value={test.message} onChange={(e) => setTest({ ...test, message: e.target.value })} placeholder="Message — try: 'Hi, can I get a quote? Budget is ready, urgent'" />
          <button>Submit test lead</button>
        </form>
      </section>

      <section>
        <h2>3. Inbox</h2>
        <div className="row">
          {(['all', 'hot', 'normal', 'support', 'spam'] as const).map((f) => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
        {visible.length === 0 && <p>No submissions yet. Send a test lead above.</p>}
        {visible.map((s) => (
          <article key={s.id} className={`card ${s.triage}`}>
            <strong>{s.summary}</strong>
            <p>{s.name} · {s.email} · spam score {s.spamScore}/100 · {new Date(s.createdAt).toLocaleString()}</p>
            <p>{s.message}</p>
            <button onClick={() => setSubs(subs.map((x) => x.id === s.id ? { ...x, status: 'archived' } : x))}>
              {s.status === 'archived' ? 'Archived' : 'Archive'}
            </button>
          </article>
        ))}
      </section>

      <section>
        <h2>4. Your data</h2>
        <p>Your leads are yours. Export everything or delete it all, anytime. We never sell submission data.</p>
        <div className="row">
          <button onClick={exportCsv}>Export CSV</button>
          <button onClick={deleteAllData}>Delete all my data</button>
        </div>
      </section>

      <footer>Pricing idea: Starter $19/mo (3 forms, 500 submissions) · Agency $49/mo (unlimited forms, Slack alerts, client workspaces).</footer>
    </main>
  );
}
