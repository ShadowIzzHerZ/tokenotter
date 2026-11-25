(() => {
  const $ = (id) => document.getElementById(id);
  const date = (t) => new Date(t * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const box = $('result');

  async function post(path, key) {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Something went wrong (' + r.status + '). Please try again.');
    return j;
  }
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const show = (...nodes) => { box.replaceChildren(...nodes); box.hidden = false; };
  const fail = (msg) => show(el('p', msg, 'bad'));

  function render(s, key, justCancelled) {
    const kept = s.accessUntil ? 'Max keeps working until ' + date(s.accessUntil) + ', then returns to Free.' : '';
    const out = [];
    if (s.state === 'active') {
      out.push(el('h2', 'Max is active'));
      out.push(el('p', '₹349 a month. Next charge on ' + (s.nextChargeAt ? date(s.nextChargeAt) : 'your billing date') + '. Payments so far: ' + s.paidCount + '.'));
    } else if (s.state === 'unpaid') {
      out.push(el('h2', 'Never paid'));
      out.push(el('p', 'This subscription was started but the payment did not go through. Nothing has been charged.'));
    } else if (s.state === 'past_due') {
      out.push(el('h2', 'Payment problem'));
      out.push(el('p', 'The last payment did not go through. Cancel to stop further attempts.'));
    } else {
      out.push(el('h2', justCancelled ? 'Cancelled' : 'Already cancelled'));
      out.push(el('p', 'No further charges will be made.' + (kept ? ' ' + kept : '')));
      if (justCancelled && s.paidCount > 0) out.push(el('p', 'Asked within 7 days of a payment? You can still request a refund: see the refund policy.'));
    }
    if (s.canCancel) {
      const row = el('div', '', 'btnrow');
      const ask = el('button', 'Cancel subscription', 'btn');
      ask.type = 'button';
      ask.onclick = () => {
        row.replaceChildren(
          el('p', 'Cancel now? Charging stops straight away.' + (kept ? ' ' + kept : ''), 'confirm'),
          (() => { const y = el('button', 'Yes, cancel Max', 'btn red'); y.type = 'button'; y.onclick = () => doCancel(key, y); return y; })(),
          (() => { const n = el('button', 'Keep Max', 'btn ghost'); n.type = 'button'; n.onclick = () => render(s, key); return n; })()
        );
      };
      row.append(ask);
      out.push(row);
    }
    show(...out);
  }

  async function lookup(key) {
    const go = $('go'); go.disabled = true;
    try { show(el('p', 'Looking up…')); render(await post('/api/subscription-status', key), key); }
    catch (e) { fail(e.message); }
    finally { go.disabled = false; }
  }
  async function doCancel(key, btn) {
    btn.disabled = true; btn.textContent = 'Cancelling…';
    try { render(await post('/api/cancel-subscription', key), key, true); }
    catch (e) { fail(e.message); }
  }

  $('lookup').addEventListener('submit', (e) => {
    e.preventDefault();
    const key = $('key').value.trim();
    if (!key) return fail('Paste your license key first.');
    lookup(key);
  });

  // The key saved in this browser at purchase time, if any.
  try {
    const saved = localStorage.getItem('tokenotter-license');
    if (saved) { $('key').value = saved; $('saved').hidden = false; lookup(saved); }
  } catch {}
})();
