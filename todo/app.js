// Cat Todo List — drawings by mish mash tan
(() => {
const SPRITE_W = 240;
const INK = '#860a0e', PAPER = '#fffdfa';
// All cat art is the artist's own: walk cycle GIF + storyboard poses (sizes in cat-box widths).
const P = {
 "sleep": {
  "src": "images/sleep.png",
  "L": 0.0495,
  "B": -0.1073,
  "W": 1.1385,
  "hideBall": true
 },
 "stretch": {
  "src": "images/stretch.png",
  "L": 0.0495,
  "B": -0.1609,
  "W": 1.155,
  "hideBall": true
 },
 "sleepR": {
  "src": "images/sleepR.png",
  "L": 0.0442,
  "B": -0.033,
  "W": 0.9158,
  "hideBall": false
 },
 "ball": {
  "src": "images/ball.png",
  "D": 0.3135
 },
 "ballHome": 1.0189,
 "ballR": 0.1196,
 "stretchR": {
  "src": "images/stretchR.png",
  "L": 0.0442,
  "B": -0.0784,
  "W": 1.1468,
  "hideBall": false
 }
};
const IMG = {sleep: P.sleep, stretch: P.stretch, sleepR: P.sleepR, stretchR: P.stretchR};
const BALL = `<img alt="" src="${P.ball.src}">`;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const KEY = 'catTodo.v1';
const SPEED = 72, FRAME = 0.095;

const d = new Date(), pad = n => String(n).padStart(2, '0');
document.getElementById('title').textContent = `Todo (${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)})`;

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    // Only accept the shape this app writes: whole-number id, plain-text task, true/false done.
    if (Array.isArray(v)) return v
      .filter(i => i && Number.isSafeInteger(i.id) && typeof i.text === 'string')
      .map(i => ({id: i.id, text: i.text.slice(0, 200), done: i.done === true}));
  } catch (e) {}
  return [
    {id: 1, text: 'Buy more yarn', done: false},
    {id: 2, text: 'Reply to speaker emails', done: false},
    {id: 3, text: 'Water the plants', done: true}
  ];
}
let items = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} }

const list = document.getElementById('list'), empty = document.getElementById('empty');
const rows = new Map();
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function frames(fn) {
  return new Promise(res => {
    let last = performance.now(); const t0 = last;
    function f(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (fn(dt, (now - t0) / 1000)) res(); else requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  });
}

function makeRow(item) {
  const li = document.createElement('li');
  li.className = 'row';
  const id = 'task-' + item.id;
  li.innerHTML = `<div class="content"><span class="txt"></span><input type="checkbox" class="box" id="${id}"></div>
    <div class="trail"><svg><path/></svg></div>
    <div class="ball" aria-hidden="true">${BALL}</div>
    <div class="cat" aria-hidden="true" data-pose="sleep"><div class="spr"></div><div class="pose"></div><div class="zz"><i>z</i><i>z</i><i>Z</i></div></div>
    <button class="del" type="button" aria-label="Delete task"><svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M2.5 2.8 L11.3 11.4 M11.5 2.5 L2.7 11.2"/></svg></button>`;
  const q = s => li.querySelector(s);
  const c = {item, li, content: q('.content'), txt: q('.txt'), box: q('.box'), trail: q('.trail'), tsvg: q('.trail svg'), path: q('.trail path'),
    ball: q('.ball'), cat: q('.cat'), spr: q('.spr'), pose: q('.pose'), visual: item.done, busy: false, x: 0, flip: false, bx: 0, bs: 1, tx: 0};
  c.txt.textContent = item.text; c.txt.title = item.text;
  c.box.checked = item.done;
  c.box.setAttribute('aria-label', item.text);
  c.box.addEventListener('change', () => { item.done = c.box.checked; save(); drive(c); });
  const toggle = () => { c.box.checked = !c.box.checked; c.box.dispatchEvent(new Event('change')); };
  c.cat.addEventListener('click', toggle);   // the cat and the yarn work like the tick box
  c.ball.addEventListener('click', toggle);
  q('.del').addEventListener('click', () => {
    items = items.filter(i => i !== item); save();
    rows.delete(item.id); li.remove(); updateEmpty();
  });
  return c;
}

function G(c) {
  const W = c.li.clientWidth, H = c.li.clientHeight, CW = c.cat.offsetWidth, R = CW * P.ballR;
  const cy = H - 2 - R, home = CW * P.ballHome;
  const end = c.content.offsetLeft + c.box.offsetLeft + c.box.offsetWidth + 8;
  const sleepX = W - CW - 30;   // fixed right-hand column so the cats line up
  const tl = c.content.offsetLeft + c.txt.offsetLeft, tw = Math.max(1, c.txt.offsetWidth);
  return {W, H, CW, R, cy, home, end, sleepX, tl, tw};
}

function drawTrail(c, g) {
  c.tsvg.setAttribute('width', g.W); c.tsvg.setAttribute('height', g.H);
  let p = `M${g.home.toFixed(1)} ${g.cy.toFixed(1)}`;
  for (let x = g.home + 4; x <= g.end + 0.1; x += 4) {
    const k = x - g.home;
    p += ` L${x.toFixed(1)} ${(g.cy + Math.sin(k / 11) * 2.8 + Math.sin(k / 4.3 + 1) * 0.9).toFixed(1)}`;
  }
  c.path.setAttribute('d', p);
}

function render(c, g) {
  c.cat.style.transform = `translateX(${c.x.toFixed(1)}px)` + (c.flip ? ' scaleX(-1)' : '');
  c.cat.classList.toggle('flip', c.flip);
  const h = c.ball.offsetWidth / 2;
  c.ball.style.transform = `translate(${(c.bx - h).toFixed(1)}px,${(g.cy - h).toFixed(1)}px) rotate(${(c.bx / g.R).toFixed(3)}rad) scale(${c.bs.toFixed(3)})`;
  const shown = c.bs > 0.04 && !c.hideBall;
  c.ball.style.opacity = shown ? 1 : 0; c.ball.style.pointerEvents = shown ? 'auto' : 'none';
  c.trail.style.width = Math.max(0, c.tx) + 'px';
  c.txt.style.setProperty('--p', (clamp((c.tx - g.tl) / g.tw, 0, 1) * 100).toFixed(1) + '%');
  c.li.classList.toggle('crossed', c.tx >= g.end - 1);
}

function setPose(c, n) {
  c.hideBall = false;
  if (n === 'walk') { c.cat.dataset.pose = 'walk'; return; }
  const p = IMG[n];
  if (p) {
    c.cat.dataset.pose = n; c.hideBall = p.hideBall;
    c.pose.innerHTML = `<img alt="" src="${p.src}" style="left:calc(var(--cw)*${p.L});bottom:calc(var(--cw)*${p.B});width:calc(var(--cw)*${p.W})">`;
    return;
  }
  c.cat.dataset.pose = 'still'; c.spr.style.backgroundPositionX = '0px';
}
function walkFrame(c, t) {
  c.spr.style.backgroundPositionX = -(Math.floor(t / FRAME) % 9) * c.cat.offsetWidth + 'px';
}

function rest(c) {
  const g = G(c); drawTrail(c, g);
  if (c.visual) { c.x = g.sleepX; c.flip = true; c.bs = 0; c.bx = g.end; c.tx = g.end; }
  else { c.x = 0; c.flip = false; c.bs = 1; c.bx = g.home; c.tx = 0; }
  setPose(c, c.visual ? 'sleepR' : 'sleep'); render(c, g);
}

async function wakeUp(c, g, left) {
  await wait(250);
  if (left) { setPose(c, 'stretch'); await wait(1400); }   // storyboard panel 2: yawn + stretch onto the yarn
  else {
    setPose(c, 'stretchR'); await wait(1400);              // yawn + stretch (panel 2, facing left), then walk
  }
}

async function doCheck(c) {
  const g = G(c); drawTrail(c, g);
  c.flip = false; c.x = 0; c.bx = g.home; c.bs = 1; c.tx = g.home; setPose(c, 'sleep'); render(c, g);
  await wakeUp(c, g, true);
  setPose(c, 'walk');
  let v = 0, gone = false;
  await frames((dt, t) => {
    c.x = Math.min(g.sleepX, c.x + SPEED * dt); walkFrame(c, t);
    if (!gone) {
      const front = c.x + g.CW * 0.86;
      if (c.bx - g.R < front) { c.bx = front + g.R; v = SPEED * 2.3; }   // bat!
      c.bx += v * dt; v *= Math.exp(-3.2 * dt);
      if (c.bx >= g.end) { c.bx = g.end; gone = true; }
      const p = (c.bx - g.home) / (g.end - g.home);
      c.bs = gone ? 0 : 1 - 0.82 * p; c.tx = c.bx;
    }
    render(c, g);
    return c.x >= g.sleepX;
  });
  c.flip = true; setPose(c, 'sleepR'); render(c, g);
  await wait(300);
}

async function doUncheck(c) {
  const g = G(c); drawTrail(c, g);
  c.flip = true; c.x = g.sleepX; c.bx = g.end; c.bs = 0; c.tx = g.end; setPose(c, 'sleepR'); render(c, g);
  await wakeUp(c, g, false);
  setPose(c, 'walk');
  let v = 0, wound = false, reached = false;
  await frames((dt, t) => {
    c.x = Math.max(0, c.x - SPEED * dt); walkFrame(c, t);
    if (!wound) {
      const front = c.x + g.CW * 0.16;
      if (!reached) {                       // walk over to the end of the yarn first
        if (front - g.R * 2 > g.end) { render(c, g); return false; }
        reached = true; c.bs = 0.18;
      }
      if (c.bx + g.R > front) { c.bx = front - g.R; v = -SPEED * 2.3; }  // bat back
      c.bx += v * dt; v *= Math.exp(-3.2 * dt);
      if (c.bx <= g.home) { c.bx = g.home; wound = true; }
      const p = (c.bx - g.home) / (g.end - g.home);
      c.bs = 1 - 0.82 * p; c.tx = wound ? 0 : c.bx;
    }
    render(c, g);
    return wound && c.x <= 0;
  });
  c.flip = false; setPose(c, 'sleep'); render(c, g);
  await wait(300);
}

async function drive(c) {
  if (c.busy) return;
  c.busy = true;
  try {
    while (c.visual !== c.item.done && rows.has(c.item.id)) {
      if (reduce.matches) { c.visual = c.item.done; break; }
      if (c.item.done) await doCheck(c); else await doUncheck(c);
      c.visual = !c.visual;
    }
  } finally { c.busy = false; rest(c); }
}

function addRow(item) {
  const c = makeRow(item);
  rows.set(item.id, c); list.appendChild(c.li); rest(c);
}
function updateEmpty() { empty.hidden = items.length > 0; }

items.forEach(addRow); updateEmpty();

const inp = document.getElementById('new');
function addTask() {
  const text = inp.value.trim();
  if (!text) { inp.focus(); return; }
  const item = {id: Date.now(), text, done: false};
  items.push(item); save(); addRow(item); updateEmpty();
  inp.value = ''; inp.focus();
}
document.getElementById('addBtn').addEventListener('click', addTask);
inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addTask(); } });

const ro = new ResizeObserver(() => rows.forEach(c => { if (!c.busy) rest(c); }));
ro.observe(list);
if (document.fonts) document.fonts.ready.then(() => rows.forEach(c => { if (!c.busy) rest(c); }));
})();
