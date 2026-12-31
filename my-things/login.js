// A test login: a name and a PIN. The progress is kept in a Google Sheet by the script in tools/login/Code.gs, whose address is in login.json.
// Without an address the login stays hidden, and everything is remembered in this browser only.
const Login = (() => {
  const KEY = 'my-things-login', $ = id => document.getElementById(id);
  let who = null, url = '', game = null, timer = 0, busy = null, again = false, state = '';
  try { who = JSON.parse(localStorage.getItem(KEY)) } catch (e) {}
  const keep = () => { try { who ? localStorage.setItem(KEY, JSON.stringify(who)) : localStorage.removeItem(KEY) } catch (e) {} };
  // No content type: a plain text message is the only kind that Google's script takes from another site
  const ask = (body, last) => fetch(url, { method: 'POST', body: JSON.stringify(body), keepalive: !!last, signal: AbortSignal.timeout(30000) }).then(r => r.json());
  const WHY = {
    name: 'Type a name first.', pin: 'The PIN needs 4 to 8 numbers.', taken: 'That name is already used. Pick another one, or log in.', wrong: 'That name and PIN don’t match.',
    locked: 'Too many wrong tries. Wait an hour and try again.', full: 'No new logins can be made right now. Try again later.',
  };

  // Every change is saved a few seconds later, so that many small ones become one message
  function changed() {
    if (!who) return;
    if (!who.dirty) { who.dirty = true; keep() }
    if (!url) return;
    clearTimeout(timer);
    timer = setTimeout(send, 8000);
  }
  async function send(last) {
    clearTimeout(timer);
    if (!who?.dirty || !url) return;
    if (busy) { again = true; return busy }
    const me = who;
    busy = (async () => {
      try {
        me.dirty = false;
        let r = await ask({ do: 'save', key: me.key, rev: me.rev, data: game.read() }, last === true);
        if (r.error === 'old' && who === me) { // another phone or computer saved in the meantime
          game.take(r.data, true);
          me.rev = r.rev;
          r = await ask({ do: 'save', key: me.key, rev: me.rev, data: game.read() });
        }
        if (who !== me) return;
        if (r.ok) { me.rev = r.rev; state = 'saved' }
        else if (r.error === 'key') { who = null; state = 'out' }
        else throw Error(r.error);
      } catch (e) {
        me.dirty = true;
        state = 'late';
      }
      if (who === me || !who) keep();
      draw();
    })();
    await busy;
    busy = null;
    if (again) { again = false; return send() }
  }
  async function enter(act) {
    const name = $('who').value.trim(), pin = $('pin').value.trim();
    if (!name || !/^\d{4,8}$/.test(pin)) { say(WHY[name ? 'pin' : 'name']); return }
    lock(true);
    say(act === 'join' ? 'Making your login…' : 'Logging in…');
    try {
      const r = await ask({ do: act, name, pin, data: act === 'join' ? game.read() : undefined });
      if (!r.ok) { say(WHY[r.error] || 'That didn’t work. Try again in a moment.'); return }
      who = { name: r.name, key: r.key, rev: r.rev, dirty: false };
      state = 'saved';
      keep();
      $('pin').value = '';
      say('');
      if (act === 'login') { game.take(r.data, true); who.dirty = true; keep(); send() } // what was played here before comes along
      draw();
    } catch (e) {
      say('Google didn’t answer. Check your internet and try again.');
    } finally { lock(false) }
  }
  async function leave() {
    lock(true);
    say('Saving first…');
    if (busy) await busy;
    await send();
    lock(false);
    if (who?.dirty) { say('Your last changes aren’t saved yet, so you’re still logged in. Check your internet and try again.'); return }
    if (who) ask({ do: 'logout', key: who.key }).catch(() => {});
    clearTimeout(timer);
    who = null;
    state = '';
    keep();
    game.take({}, false); // the next person starts fresh
    say('You’re logged out. Your progress is safe in your login.');
    draw();
  }

  const say = t => { $('told').textContent = t };
  const lock = on => { for (const b of $('login').querySelectorAll('button, input')) b.disabled = on };
  function draw() {
    for (const b of document.querySelectorAll('.login')) { b.hidden = !url; b.querySelector('span:last-child').textContent = who ? `Logged in as ${who.name}` : 'Log in to save progress' }
    $('kept').textContent = who && url ? 'Notes are saved in your login.' : 'Notes are saved in this browser only.';
    $('lt').textContent = who ? `Hello, ${who.name}` : 'Log in';
    $('form').hidden = !!who;
    $('inside').hidden = !who;
    $('state').textContent = state === 'late' ? 'Your last changes aren’t saved yet. The game keeps trying.' : 'Your progress saves by itself. Log in with the same name and PIN on any phone or computer to carry on.';
    if (state === 'out') { say('You were logged out here. Log in again to keep saving.'); state = '' }
  }
  async function start(g) {
    game = g;
    for (const b of document.querySelectorAll('.login')) b.addEventListener('click', () => { say(''); draw(); $('login').showModal() });
    $('form').addEventListener('submit', e => { e.preventDefault(); enter('login') });
    $('join').addEventListener('click', () => enter('join'));
    $('leave').addEventListener('click', leave);
    $('login').querySelector('.x').addEventListener('click', () => $('login').close());
    document.addEventListener('visibilitychange', () => { if (document.hidden) send(true) });
    addEventListener('online', () => send());
    try { url = (await fetch('login.json', { cache: 'no-cache' }).then(r => r.json())).url || '' } catch (e) {}
    draw();
    if (!url || !who) return;
    const me = who;
    try { // what other phones and computers saved since
      const r = await ask({ do: 'load', key: me.key });
      if (who !== me) return;
      if (r.ok) { if (r.rev !== me.rev) { game.take(r.data, true); me.rev = r.rev; keep() } state = 'saved' }
      else if (r.error === 'key') { who = null; state = 'out'; keep() }
    } catch (e) { state = 'late' }
    draw();
    send();
  }
  return { start, changed, send: () => send() };
})();
