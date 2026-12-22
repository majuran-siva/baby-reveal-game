// Baby reveal party game: one host screen (TV) + guests on phones.
// No dependencies: run with `node server.js`.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST_PIN = String(process.env.HOST_PIN || crypto.randomInt(1000, 9999));
const FILES = { '/': 'play.html', '/play': 'play.html', '/host': 'host.html', '/qrcode.js': 'qrcode.js' };

function lanIp() {
  const all = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) all.push(a.address);
  }
  return all.find(a => a.startsWith('192.168.')) || all.find(a => a.startsWith('10.')) ||
    all.find(a => a.startsWith('172.')) || all[0] || 'localhost';
}
const JOIN_URL = process.env.JOIN_URL ||
  (process.env.RENDER_EXTERNAL_URL ? process.env.RENDER_EXTERNAL_URL.replace(/\/$/, '') + '/' : `http://${lanIp()}:${PORT}/`);

// ---------- game state ----------
let S;
function fresh() {
  S = {
    phase: 'setup',          // setup lobby question results board final tally countdown reveal
    title: 'Baby MD', sub: 'Arriving May 2027',
    answer: null,            // 'boy' | 'girl' (secret until reveal)
    questions: [],           // [{q, a:[A,B]}]
    qi: -1,
    players: {},             // pid -> {name, joined}
    votes: {},               // qi -> {pid: 0|1}
    correct: {},             // qi -> 0|1
    final: {},               // pid -> 'boy'|'girl'
    count: 10,
  };
}
fresh();
let timer = null;

function score(pid) {
  let s = 0;
  for (const [qi, c] of Object.entries(S.correct)) if (S.votes[qi] && S.votes[qi][pid] === c) s++;
  if (S.phase === 'reveal' && S.final[pid] === S.answer) s += 3;
  return s;
}
function names(ids) { return ids.filter(id => S.players[id]).map(id => S.players[id].name); }

function pub() {
  const pids = Object.keys(S.players);
  const p = {
    phase: S.phase, title: S.title, sub: S.sub, joinUrl: JOIN_URL,
    total: S.questions.length, qi: S.qi,
    players: pids.map(id => ({ id: S.players[id].pub, name: S.players[id].name, score: score(id) }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)),
    count: S.count,
  };
  const Q = S.questions[S.qi];
  if (Q && ['question', 'results'].includes(S.phase)) {
    p.question = Q;
    const v = S.votes[S.qi] || {};
    p.answered = names(Object.keys(v));
    if (S.phase === 'results') {
      p.results = [0, 1].map(o => names(Object.keys(v).filter(id => v[id] === o)));
      p.correct = S.correct[S.qi] ?? null;
    }
  }
  if (S.phase === 'final') p.answered = names(Object.keys(S.final));
  if (['tally', 'countdown', 'reveal'].includes(S.phase)) {
    p.tally = {
      girl: names(Object.keys(S.final).filter(id => S.final[id] === 'girl')),
      boy: names(Object.keys(S.final).filter(id => S.final[id] === 'boy')),
    };
  }
  if (S.phase === 'reveal') {
    p.answer = S.answer;
    p.right = names(Object.keys(S.final).filter(id => S.final[id] === S.answer));
  }
  return p;
}

// ---------- live updates (Server-Sent Events) ----------
const clients = new Set();
function broadcast() {
  const msg = `data: ${JSON.stringify(pub())}\n\n`;
  for (const res of clients) res.write(msg);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 20000);

// ---------- helpers ----------
function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function body(req) {
  return new Promise((ok, bad) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 100000) { bad(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch (e) { bad(e); } });
  });
}
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
function file(res, name) {
  const fp = path.join(__dirname, name);
  fs.readFile(fp, (err, data) => {
    if (err) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

function startCountdown() {
  clearInterval(timer);
  S.phase = 'countdown'; S.count = 10; broadcast();
  timer = setInterval(() => {
    S.count--;
    if (S.count <= 0) { clearInterval(timer); S.phase = 'reveal'; }
    broadcast();
  }, 1000);
}

function hostAction(b) {
  const a = b.action;
  if (a === 'setup') {
    if (!['boy', 'girl'].includes(b.answer)) return 'Pick boy or girl';
    const qs = (Array.isArray(b.questions) ? b.questions : [])
      .map(q => ({ q: clean(q.q, 140), a: [clean(q.a?.[0], 40), clean(q.a?.[1], 40)] }))
      .filter(q => q.q && q.a[0] && q.a[1]).slice(0, 40);
    const keepPlayers = S.players;
    fresh();
    S.players = keepPlayers;
    S.answer = b.answer; S.questions = qs;
    S.title = clean(b.title, 40) || 'Our baby'; S.sub = clean(b.sub, 60);
    S.phase = 'lobby';
  } else if (a === 'start' || a === 'next') {
    if (S.qi + 1 < S.questions.length) { S.qi++; S.phase = 'question'; }
    else S.phase = S.questions.length ? 'board' : 'final';
  } else if (a === 'results') {
    if (S.phase === 'question') S.phase = 'results';
  } else if (a === 'correct') {
    if (S.phase === 'results' && [0, 1].includes(b.opt)) {
      if (S.correct[S.qi] === b.opt) delete S.correct[S.qi]; else S.correct[S.qi] = b.opt;
    }
  } else if (a === 'final') {
    S.phase = 'final';
  } else if (a === 'tally') {
    if (S.phase === 'final') S.phase = 'tally';
  } else if (a === 'countdown') {
    if (S.phase === 'tally') startCountdown();
  } else if (a === 'reset') {
    clearInterval(timer); fresh();
  } else return 'Unknown action';
  broadcast();
  return null;
}

// ---------- routes ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (req.method === 'GET') {
      if (FILES[p]) return file(res, FILES[p]);
      if (p === '/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
        res.write(`data: ${JSON.stringify(pub())}\n\n`);
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }
      if (p === '/api/ping') return send(res, 200, { ok: true });
      if (p === '/api/me') {
        const pid = url.searchParams.get('pid');
        const pl = S.players[pid];
        if (!pl) return send(res, 404, { error: 'unknown player' });
        return send(res, 200, { id: pl.pub, name: pl.name, vote: S.votes[S.qi]?.[pid] ?? null, final: S.final[pid] ?? null });
      }
      return send(res, 404, { error: 'not found' });
    }
    if (req.method === 'POST') {
      const b = await body(req);
      if (p === '/api/join') {
        if (S.phase === 'setup') return send(res, 409, { error: "The game hasn't opened yet. Try again in a minute." });
        const name = clean(b.name, 24);
        if (!name) return send(res, 400, { error: 'Type your name' });
        if (Object.keys(S.players).length >= 200) return send(res, 409, { error: 'Game is full' });
        let pid = clean(b.pid, 40);
        if (!pid || !S.players[pid]) pid = crypto.randomBytes(8).toString('hex');
        const pubId = S.players[pid]?.pub || crypto.randomBytes(4).toString('hex');
        S.players[pid] = { name, joined: Date.now(), pub: pubId };
        broadcast();
        return send(res, 200, { pid, id: pubId, name });
      }
      if (p === '/api/answer') {
        if (!S.players[b.pid]) return send(res, 404, { error: 'unknown player' });
        if (S.phase !== 'question' || b.qi !== S.qi || ![0, 1].includes(b.opt)) return send(res, 409, { error: 'Too late for that one' });
        (S.votes[S.qi] ||= {})[b.pid] = b.opt;
        broadcast();
        return send(res, 200, { ok: true });
      }
      if (p === '/api/final') {
        if (!S.players[b.pid]) return send(res, 404, { error: 'unknown player' });
        if (S.phase !== 'final' || !['boy', 'girl'].includes(b.pick)) return send(res, 409, { error: 'Voting is closed' });
        S.final[b.pid] = b.pick;
        broadcast();
        return send(res, 200, { ok: true });
      }
      if (p === '/api/host') {
        if (String(b.key) !== HOST_PIN) return send(res, 403, { error: 'Wrong host PIN' });
        if (b.action === 'check') return send(res, 200, { ok: true, phase: S.phase });
        const err = hostAction(b);
        return err ? send(res, 400, { error: err }) : send(res, 200, { ok: true });
      }
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 400, { error: 'Bad request' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  Baby reveal game is running!\n');
  console.log(`  HOST screen: ${JOIN_URL}host   (host PIN: ${HOST_PIN})\n`);
  console.log(`  GUESTS join here (the QR code on the TV points to this):`);
  console.log(`    ${JOIN_URL}\n`);
  console.log('  Press Ctrl+C to stop.\n');
});
