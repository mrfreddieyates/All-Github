// French quizzes: saves completion times and notes from the website into this Google Sheet.
// The web app address works like a password: anyone who has it can read and change these two tabs.
const TABS = {
  Completions: ['Set', 'Quiz', 'Title', 'Status', 'Completed (Eastern time)', 'Score', 'Completed (UTC)'],
  Notes: ['Set', 'Quiz', 'French', 'Note', 'Saved (Eastern time)', 'Saved (UTC)', 'Key'],
};
const SETS = { routine: 'French sentences', questions: 'French questions', commands: 'French commands', expressions: 'French expressions' };
const SHEET = 'PASTE_YOUR_SHEET_ID';
const NODATE = 'Date not recorded'; // finished before the page kept dates
const SITE = 'https://mrfreddieyates.github.io/All-Github/routine/';

// Run once from the editor: gives Google's permission and prepares the two tabs.
function setup() {
  Object.keys(TABS).forEach(tab);
}

// Opening the web app address shows a link that connects the browser you are using.
function doGet() {
  const id = (ScriptApp.getService().getUrl().match(/\/s\/([\w-]+)\//) || [])[1] || '';
  return HtmlService.createHtmlOutput(
    '<div style="font:20px/1.5 system-ui;max-width:520px;margin:40px auto;padding:0 16px">' +
    '<h1>French quizzes</h1><p>Open this link on each phone or computer you practice on, then tap Connect.</p>' +
    '<p><a target="_top" href="' + SITE + '#sheet=' + id + '">Connect my quizzes</a></p>' +
    '<p>Or paste this code into the quiz page:</p><p style="word-break:break-all"><b>' + id + '</b></p></div>')
    .setTitle('French quizzes').addMetaTag('viewport', 'width=device-width,initial-scale=1');
}

// The quiz page sends what changed for one set, and gets back everything saved for that set.
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const req = JSON.parse(e.postData.contents);
    if (!SETS[req.set]) throw new Error('Unknown quiz set');
    lock.waitLock(20000);
    return json(sync(req));
  } catch (err) {
    return json({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function sync(req) {
  const name = SETS[req.set], quizzes = (req.quizzes || []).slice(0, 200), done = {}, notes = {};

  const cs = tab('Completions'), c = rows(cs), at = {};
  c.forEach((r, i) => { if (r[0] === name) at[r[1]] = i; });
  const cPut = (i, r) => { c[i] = r; write(cs, i, r); };
  quizzes.forEach(q => {
    if (at[q.n] === undefined) { at[q.n] = c.length; cPut(c.length, [name, String(+q.n), text(q.title, 120), 'Incomplete', '', '', '']); }
  });
  (req.done || []).slice(0, 200).forEach(d => {
    const when = iso(d.at);
    if (!when || !(+d.n > 0)) return;
    if (at[d.n] === undefined) { at[d.n] = c.length; c[at[d.n]] = [name, String(+d.n), '', '', '', '', '']; } // since removed from the page
    const i = at[d.n];
    if (c[i][6] && (d.undated || (c[i][4] !== NODATE && c[i][6] >= when))) return; // a real date always replaces a missing one
    cPut(i, [name, c[i][1], c[i][2], 'Completed', d.undated ? NODATE : eastern(when), d.of ? (+d.score || 0) + ' of ' + (+d.of) : '', when]);
  });
  c.forEach(r => {
    if (r[0] !== name || !r[6]) return;
    const s = r[5].match(/(\d+) of (\d+)/) || [];
    done[r[1]] = { at: r[6], score: +s[1] || 0, of: +s[2] || 0, undated: r[4] === NODATE };
  });

  const ns = tab('Notes'), n = rows(ns), row = {};
  n.forEach((r, i) => { if (r[0] === name) row[r[6]] = i; });
  (req.notes || []).slice(0, 500).forEach(x => {
    const k = text(x.k, 300), when = iso(x.at), i = row[k] === undefined ? n.length : row[k];
    if (!k || !when || (n[i] && n[i][5] >= when)) return;
    n[i] = [name, String(+x.n), text(x.q, 300), text(x.note, 100), eastern(when), when, k];
    row[k] = i;
    write(ns, i, n[i]);
  });
  n.forEach(r => { if (r[0] === name && r[5]) notes[r[6]] = { n: +r[1], q: r[2], note: r[3], at: r[5] }; });
  return { ok: true, done: done, notes: notes };
}

function tab(title) {
  const ss = SpreadsheetApp.openById(SHEET), head = TABS[title];
  const sh = ss.getSheetByName(title) || ss.insertSheet(title);
  if (sh.getRange(1, 1).getValue() !== head[0]) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function rows(sh) {
  const last = sh.getLastRow(), w = TABS[sh.getName()].length;
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, w).getDisplayValues();
}
// Plain text cells, with a leading apostrophe so nothing typed in a note can run as a formula
function write(sh, i, r) {
  sh.getRange(i + 2, 1, 1, r.length).setNumberFormat('@').setValues([r.map(v => /^[=+\-@']/.test(v) ? "'" + v : v)]);
}
function text(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
function iso(v) { const d = new Date(v); return isNaN(d) || d > Date.now() + 864e5 ? '' : d.toISOString(); }
function eastern(v) { return Utilities.formatDate(new Date(v), 'America/New_York', "EEE, MMM d, yyyy 'at' h:mm a"); }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
