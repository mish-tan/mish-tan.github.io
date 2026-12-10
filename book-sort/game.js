{
// ---------- Books ----------
// Each group is a set of related titles. Shelve each group side by side on one shelf.
// Every book belongs to its own group only: the three Arthurs are different books,
// and each one only counts in its own group.
const GROUPS = [
  ["Volleyball", "Maverick", "Ice", "Planes", "Navy"],
  ["Arthur", "Eames", "Darling", "Dream", "Train"],
  ["Dragon", "Arthur", "Merlin", "Magic", "Clotpole"],
  ["Hiro", "Mochi", "Cap", "Death", "Nanobots"],
  ["Kakashi", "Ninja", "Iruka", "Icha Icha"],
  ["Hannibal", "Will", "Murder", "Vegetarian", "Dogs"],
  ["Arthur", "Alfred", "WWI", "Pasta"],
  ["Dinosaurs", "Cactus", "Zero-Shiki", "3 Counters"],
  ["Guide", "Sentinel", "Dungeon", "Monsters"],
  ["Alchemy", "Fire", "Massacre", "Transmute", "Roy"],
  ["Icyhot", "Explosion", "Quirk", "Hawks"],
  ["Lex Luthor", "Superboy", "Robin", "Titans", "Hawaii"],
  ["Dick", "Richard", "Rick", "Rich", "Wayne"],
  ["Swimming", "Basketball", "Baseball", "Soccer", "Tennis"],
  ["Genius", "Pretty Boy", "Baby Girl", "Unsub", "Doctor"],
];
// Drawn art, by group number (from 0) and title. Everything else is a placeholder.
const ART = {
  "1:Arthur": {cover: "assets/arthur_cover.png", spine: "assets/arthur_spine.png"},
  "1:Eames":  {cover: "assets/eames_cover.png",  spine: "assets/eames_spine.png"},
};
// Placeholder colours: book-cloth tones, picked at random per book.
const COLOURS = ["#7a1f12", "#23508c", "#2d5f32", "#5a2a6e", "#8a4b12", "#1f5a5e", "#6b1d3a", "#3d3d7a",
                 "#4f6b1f", "#8c2f2f", "#2f4858", "#6e4a2a", "#355e3b", "#5b3256"];
const BOOKS = GROUPS.flatMap((titles, g) => titles.map((title, i) => ({
  id: `${g}-${i}`, title, group: g, ...(ART[`${g}:${title}`] || {colour: COLOURS[Math.floor(Math.random() * COLOURS.length)]}),
})));
// Which groups each title belongs to (Arthur is in three).
// Two books are related (and sparkle side by side) when they're from the same group.
const related = (a, b) => a.id !== b.id && a.group === b.group;

// Pile looks from fullest to emptiest. null = placeholder (the full pile with its top trimmed).
const PILE_STAGES = ["assets/pile.png", null, null, null];
const PILE_TRIM = [0, 0.3, 0.5, 0.7];   // placeholder: how much of the top to hide per stage

// ---------- Layout ----------
// Positions come from the Procreate canvas (2732 x 2048): screen = offset + (canvas - origin) * SCALE.
const SCALE = 1.25, W = 1200, H = 820, BG = "#a6a6a6";
const SHELF_POS = [40, 30], PILE_POS = [560, 432];
const ORIGIN = [158, 77];   // where shelf.png starts on the canvas
const fromCanvas = (cx, cy) => [SHELF_POS[0] + (cx - ORIGIN[0]) * SCALE, SHELF_POS[1] + (cy - ORIGIN[1]) * SCALE];
// Bookcase shelves in shelf.png pixels: [top of the gap, where a book's bottom sits].
// Each seat is the line just above the shelf's orange front edge, so every shelf matches.
const ROWS_PX = [[35,123],[142,230],[243,354],[365,472],[484,590]];
// 14 book-width slots per shelf, centred between the side panels' outer lines (x 18 and 419).
// The end books cover about 1.5px of each panel's outline, so the row looks snug.
const SLOTS = 14, SHELF_CENTRE_PX = 218.5;
// Holding shelf: books stand on the line x 680-997 at y 251 on the canvas
const LEDGE_A = fromCanvas(680, 251), LEDGE_B = fromCanvas(997, 251);
const LEDGE_SLOTS = 4;
// The holding shelf drawing (assets/holding_shelf.png), in its own pixels: the inside of
// its side walls, and where a book's bottom sits: the line just above the floor's orange
// front edge, the same as on the bookcase. It's scaled so the inside spans the ledge.
const TRAY_IN = {left: 20, right: 232, floor: 71};
const BIG = 5;               // big book = cover drawn 5x, crisp pixels
const FLASH_MS = 2200;
const BIG_MS = 700;           // how long a new book shows big before it is in your hand
let bigUntil = 0, bigStart = 0;
const DOUBLE_MS = 350, DOUBLE_PX = 12;   // second click this soon and this close = double-click
let lastPick = null;                    // when and where a shelved book was last picked up
const s = v => Math.round(v * SCALE);

const canvas = document.getElementById("c"), ctx = canvas.getContext("2d");
const msgEl = document.getElementById("msg"), countEl = document.getElementById("count");
const movesEl = document.getElementById("moves"), timeEl = document.getElementById("time");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const loadImg = src => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });

function placeholder(title, colour, w, h, vertical){
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  const lw = Math.max(2, Math.round(w / 20));
  g.fillStyle = colour; g.strokeStyle = "#000"; g.lineWidth = lw;
  g.beginPath(); g.roundRect(lw / 2, lw / 2, w - lw, h - lw, Math.min(5, w / 8)); g.fill(); g.stroke();
  g.fillStyle = "#ffd600"; g.textAlign = "center"; g.textBaseline = "middle";
  const fit = (text, room, start) => {
    let size = start;
    do { g.font = `${size}px 'Patrick Hand', sans-serif`; size--; } while (g.measureText(text).width > room && size > 7);
    return size + 1;
  };
  if (vertical){
    fit(title.toUpperCase(), h - 12, Math.round(w * 0.62));
    g.translate(w / 2, h / 2); g.rotate(Math.PI / 2); g.fillText(title.toUpperCase(), 0, 1);
  } else {
    // cover: title near the top, one word per line if it doesn't fit on one
    const words = title.toUpperCase().split(" "), start = Math.round(h * 0.2);
    const one = fit(words.join(" "), w - 12, start);
    const lines = one >= start * 0.7 || words.length === 1 ? [words.join(" ")] : words;
    const size = Math.min(...lines.map(l => fit(l, w - 12, start)));
    g.font = `${size}px 'Patrick Hand', sans-serif`;
    lines.forEach((l, i) => g.fillText(l, w / 2, h * 0.2 + i * size * 1.05));
  }
  return c;
}

// ---------- Sounds (tiny synthesized placeholders) ----------
let audio = null;
function tone(freq, start, len, vol, type){
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  const t = audio.currentTime + start, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + 0.02);
  return o;
}
function knock(){ try { const o = tone(220, 0, 0.12, 0.35, "triangle"); o.frequency.exponentialRampToValueAtTime(90, audio.currentTime + 0.08); } catch (e) {} }
function chime(){ try { tone(1319, 0, 0.35, 0.18, "sine"); tone(1976, 0.09, 0.45, 0.15, "sine"); } catch (e) {} }
function fanfareSmall(){ try { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.4, 0.16, "sine")); tone(196, 0, 0.3, 0.2, "triangle"); } catch (e) {} }
function fanfare(){ try { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.1, 0.5, 0.15, "sine")); } catch (e) {} }

// ---------- Rules ----------
// Solved when every shelf splits into whole groups: each group's books side by side on one
// shelf with no gaps. Groups may share a shelf. A book only counts in its own group.
// rows: list of shelves, each a list of {id, group, slot}.
// Is this stretch of books exactly group g? (Each book is in one group, so all g = the whole group.)
const isGroup = (g, run) => run.length === GROUPS[g].length && run.every(b => b.group === g);
function runsOf(row){
  const sorted = [...row].sort((a, b) => a.slot - b.slot), runs = [];
  sorted.forEach(b => {
    const last = runs.at(-1);
    if (last && b.slot === last.at(-1).slot + 1) last.push(b); else runs.push([b]);
  });
  return runs;
}
// Can this run of books be cut into whole groups (not in `used`)? Returns the groups used, or null.
function splitRun(run, used){
  if (!run.length) return [];
  for (let g = 0; g < GROUPS.length; g++){
    const n = GROUPS[g].length;
    if (used.has(g) || n > run.length || !isGroup(g, run.slice(0, n))) continue;
    used.add(g);
    const rest = splitRun(run.slice(n), used);
    if (rest) return [g, ...rest];
    used.delete(g);
  }
  return null;
}
function checkShelves(rows){
  const runs = rows.flatMap(runsOf);
  const badBooks = new Set(runs.filter(r => !splitRun(r, new Set())).flat().map(b => b.id));
  if (!badBooks.size){
    const used = new Set();
    if (runs.every(r => splitRun(r, used))) return {solved: true, badBooks, message: "Congratulations, you win!"};
  }
  return {solved: false, badBooks, message: "Not quite: the books flashing red aren't in complete groups yet. Click a book to move it."};
}

// Finished groups: windows of side-by-side books on one shelf that are exactly one group.
// Scanned left to right without overlaps.
function findComplete(rows){
  const found = [];
  rows.forEach((row, r) => runsOf(row).forEach(run => {
    let i = 0;
    while (i < run.length){
      const g = run[i].group;
      if (!isGroup(g, run.slice(i, i + GROUPS[g].length))){ i++; continue; }
      const n = GROUPS[g].length;
      found.push({key: `${r}:${run[i].slot}:${g}`, row: r, from: run[i].slot, to: run[i + n - 1].slot, g});
      i += n;
    }
  }));
  return found;
}

// ---------- State ----------
let shelfImg, trayImg, pileImgs = [], fullPile, books = [], coverW, coverH, spineW, spineH, rowRects;
let rows, ledge, pile, mode, held, mouse = [0, 0];
let solved, flashBooks, flashUntil, sparkles = [];
let complete = [];            // finished groups on the bookcase: {key, row, from, to, g}
let celebrations = [];        // {row, from, to, t0}: gold glow + bounce for a just-finished group
const CELEBRATE_MS = 1100;

// Moves and time. A move is putting a book down (on the bookcase or the holding shelf).
// The clock starts with the first book you pick up, stops when you win, and carries on
// if you pick a book up again after winning. Restart sets both back to zero.
let moves = 0, clockMs = 0, clockSince = null, shownSecs = -1;
const startClock = () => { if (clockSince === null) clockSince = performance.now(); };
const stopClock = () => { if (clockSince !== null){ clockMs += performance.now() - clockSince; clockSince = null; } };
const elapsed = () => clockMs + (clockSince === null ? 0 : performance.now() - clockSince);
function fmtTime(ms){
  const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
function updateMoves(){ movesEl.textContent = `Moves: ${moves}`; }
function updateTime(){
  const secs = Math.floor(elapsed() / 1000);
  if (secs !== shownSecs){ shownSecs = secs; timeEl.textContent = `Time: ${fmtTime(elapsed())}`; }
}
const statsLine = () => `${moves} ${moves === 1 ? "move" : "moves"} in ${fmtTime(elapsed())}`;

function setMsg(text, kind){ msgEl.textContent = text; msgEl.className = "msg" + (kind ? " " + kind : ""); }
function hint(){
  if (solved) return;
  if (mode === "holding") setMsg("Click a shelf to put it down.");
  else if (mode === "inspect") return;
  else if (pile.length) setMsg("Click the pile to take a book.");
  else if (ledge.some(Boolean)) setMsg("The pile is empty. Shelve the books from the holding shelf.");
}

function restart(){
  rows = rowRects.map(() => []);
  ledge = Array(LEDGE_SLOTS).fill(null);
  pile = [...books].sort(() => Math.random() - 0.5);
  mode = "idle"; held = null;
  solved = false; flashBooks = new Set(); flashUntil = 0; sparkles = []; complete = []; celebrations = []; updateCount();
  moves = 0; clockMs = 0; clockSince = null; shownSecs = -1; updateMoves(); updateTime();
  hint();
}

// ---------- Geometry ----------
const inRect = (r, p) => p[0] >= r.x && p[0] < r.x + r.w && p[1] >= r.y && p[1] < r.y + r.h;
const rowAt = p => { const i = rowRects.findIndex(r => inRect(r, p)); return i < 0 ? null : i; };
const seatY = row => rowRects[row].y + rowRects[row].h - spineH;
const itemRect = (row, it) => ({x: it.x, y: seatY(row), w: spineW, h: spineH});
// Each bookcase shelf is a row of book-width slots from the left wall, so books only ever
// sit where they could stay in the finished layout. Empty slots are fine; half gaps never happen.
const slotCount = row => SLOTS;
const slotX = (row, slot) => rowRects[row].x + slot * spineW;
const taken = (row, slot) => rows[row].some(it => it.slot === slot);
// The slot under the pointer (or the last one, past the end), else the nearest free slot.
function freeSlot(row, px){
  const n = slotCount(row);
  const want = Math.max(0, Math.min(n - 1, Math.floor((px - rowRects[row].x) / spineW)));
  for (let d = 0; d < n; d++){
    for (const sl of [want - d, want + d]) if (sl >= 0 && sl < n && !taken(row, sl)) return sl;
  }
  return null;
}

const ledgeY = LEDGE_A[1];
const ledgeSlotX = i => LEDGE_A[0] + 8 + i * ((LEDGE_B[0] - LEDGE_A[0] - 16 - coverW) / (LEDGE_SLOTS - 1));
const ledgeSlotRect = i => ({x: ledgeSlotX(i), y: ledgeY - coverH, w: coverW, h: coverH});
const ledgeZone = () => ({x: LEDGE_A[0] - 10, y: ledgeY - coverH - 30, w: LEDGE_B[0] - LEDGE_A[0] + 20, h: coverH + 50});
function ledgeSlotFor(p){
  let best = null;
  for (let i = 0; i < LEDGE_SLOTS; i++){
    if (ledge[i]) continue;
    const d = Math.abs(ledgeSlotX(i) + coverW / 2 - p[0]);
    if (best === null || d < best.d) best = {i, d};
  }
  return best ? best.i : null;
}

function pileStage(){
  if (!pile.length) return -1;
  const frac = pile.length / books.length;
  return frac > 0.75 ? 0 : frac > 0.5 ? 1 : frac > 0.25 ? 2 : 3;
}
function pileRect(){
  const st = pileStage();
  if (st < 0) return null;
  const w = s(fullPile.width), h = s(fullPile.height), trim = pileImgs[st] ? 0 : Math.round(h * PILE_TRIM[st]);
  return {x: PILE_POS[0], y: PILE_POS[1] + trim, w, h: h - trim};
}
function bigBookRect(){
  const w = held.coverSrcW * BIG, h = held.coverSrcH * BIG;
  return {x: (W - w) / 2, y: (H - h) / 2, w, h};
}

// ---------- Actions ----------
function click(p){
  if (mode === "inspect"){ toHand(); return; }   // clicking skips the wait
  if (mode === "holding"){
    // The second click of a double-click on a shelved book: show it big instead of putting it down.
    if (lastPick && performance.now() - lastPick.t < DOUBLE_MS && Math.hypot(p[0] - lastPick.p[0], p[1] - lastPick.p[1]) < DOUBLE_PX){
      lastPick = null; mode = "inspect"; bigUntil = Infinity;   // stays big until the next click
      setMsg(""); canvas.style.cursor = "default";
      return;
    }
    putDown(p); return;
  }
  // idle: pick up a shelved book, or take one from the pile
  for (let r = 0; r < rows.length; r++)
    for (let k = rows[r].length - 1; k >= 0; k--)
      if (inRect(itemRect(r, rows[r][k]), p)){ pickUp(rows[r].splice(k, 1)[0].book, p); refreshComplete(); return; }
  for (let i = 0; i < LEDGE_SLOTS; i++)
    if (ledge[i] && inRect(ledgeSlotRect(i), p)){ const b = ledge[i]; ledge[i] = null; pickUp(b, p); return; }
  const pr = pileRect();
  if (pr && inRect(pr, p)){ startClock(); held = pile.pop(); mode = "inspect"; bigStart = performance.now(); bigUntil = bigStart + BIG_MS; clearFeedback(); hint(); }
}
function toHand(){ if (mode === "inspect"){ mode = "holding"; hint(); canvas.style.cursor = "none"; } }
function pickUp(b, p){ startClock(); held = b; mode = "holding"; lastPick = {t: performance.now(), p}; clearFeedback(); hint(); }
function clearFeedback(){ solved = false; flashBooks = new Set(); flashUntil = 0; }

function putDown(p){
  lastPick = null;
  if (inRect(ledgeZone(), p)){
    const i = ledgeSlotFor(p);
    if (i === null){ setMsg("The holding shelf is full. Find this book a spot on the bookcase.", "bad"); return; }
    ledge[i] = held; held = null; mode = "idle"; moves++; updateMoves(); knock(); afterMove(); return;
  }
  const r = rowAt(p);
  if (r === null) return;
  const slot = freeSlot(r, p[0]);
  if (slot === null){ setMsg("That shelf is full.", "bad"); return; }
  const it = {book: held, slot, x: slotX(r, slot)};
  rows[r].push(it); held = null; mode = "idle"; moves++; updateMoves(); knock();
  const fresh = refreshComplete();
  const friends = rows[r].filter(o => o !== it && related(o.book, it.book) && Math.abs(o.slot - it.slot) === 1);
  if (fresh.length) fresh.forEach(celebrate);
  else if (friends.length){
    chime();
    [it, ...friends].forEach(o => burst(o.x + spineW / 2, seatY(r) + spineH / 2, 14));
  }
  afterMove();
}

function refreshComplete(){
  const before = new Set(complete.map(c => c.key));
  complete = findComplete(rows.map(r => r.map(it => ({id: it.book.id, group: it.book.group, slot: it.slot}))));
  updateCount();
  return complete.filter(c => !before.has(c.key));
}
function updateCount(){ countEl.textContent = `Groups complete: ${complete.length} of ${GROUPS.length}`; }
function celebrate(c){
  const t0 = performance.now();
  celebrations.push({row: c.row, from: c.from, to: c.to, t0});
  const x0 = slotX(c.row, c.from), x1 = slotX(c.row, c.to) + spineW, y = seatY(c.row);
  for (let x = x0; x < x1; x += spineW / 2) burst(x, y + spineH * (0.2 + Math.random() * 0.6), 4, 1.6);
  fanfareSmall();
}

function afterMove(){
  hint();
  if (pile.length || ledge.some(Boolean) || held) return;
  const res = checkShelves(rows.map(r => r.map(it => ({id: it.book.id, group: it.book.group, slot: it.slot}))));
  solved = res.solved; flashBooks = res.badBooks; flashUntil = performance.now() + FLASH_MS;
  setMsg(res.message, res.solved ? "win" : "bad");
  if (solved){
    stopClock(); updateTime();
    setMsg(`${res.message} ${statsLine()}.`, "win");
    fanfare();
    rows.forEach((row, r) => row.forEach(it => burst(it.x + spineW / 2, seatY(r) + spineH / 2, 10)));
  }
}

// ---------- Sparkles ----------
function burst(x, y, n, scale = 1){
  const t = performance.now();
  for (let i = 0; i < n; i++){
    const a = Math.random() * Math.PI * 2, v = reduced ? 0 : 40 + Math.random() * 90;
    sparkles.push({x: x + (reduced ? Math.cos(a) * 30 : 0), y: y + (reduced ? Math.sin(a) * 40 : 0),
      vx: Math.cos(a) * v * scale, vy: Math.sin(a) * v * scale - (reduced ? 0 : 30 * scale), size: (5 + Math.random() * 7) * scale, t0: t,
      life: 700 + Math.random() * 400, colour: Math.random() < 0.7 ? "#ffd600" : "#ffffff"});
  }
}
function star(x, y, r){
  ctx.beginPath();
  for (let i = 0; i < 8; i++){
    const a = i * Math.PI / 4, rr = i % 2 ? r * 0.32 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
}
function drawSparkles(now){
  sparkles = sparkles.filter(p => now - p.t0 < p.life);
  ctx.lineWidth = 1.5; ctx.strokeStyle = "#000";
  sparkles.forEach(p => {
    const u = (now - p.t0) / p.life, t = (now - p.t0) / 1000;
    ctx.globalAlpha = 1 - u * u;
    ctx.fillStyle = p.colour;
    star(p.x + p.vx * t, p.y + p.vy * t + 60 * t * t, p.size * (1 - u * 0.5));
  });
  ctx.globalAlpha = 1;
}

// ---------- Drawing ----------
function drawWin(){
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, H / 2 - 80, W, 160);
  ctx.font = "64px 'Patrick Hand', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 8; ctx.lineJoin = "round"; ctx.strokeStyle = "#000";
  ctx.strokeText("Congratulations, you win!", W / 2, H / 2 - 18);
  ctx.fillStyle = "#ffd600"; ctx.fillText("Congratulations, you win!", W / 2, H / 2 - 18);
  // moves and time underneath
  ctx.font = "34px 'Patrick Hand', sans-serif"; ctx.lineWidth = 6;
  ctx.strokeText(statsLine(), W / 2, H / 2 + 40);
  ctx.fillStyle = "#ffffff"; ctx.fillText(statsLine(), W / 2, H / 2 + 40);
  ctx.restore();
}
// A thin band wrapped around each finished group, plus a fading gold glow when one is new.
function drawBands(now){
  celebrations = celebrations.filter(c => now - c.t0 < CELEBRATE_MS);
  celebrations.forEach(c => {
    const u = (now - c.t0) / CELEBRATE_MS;
    const x0 = slotX(c.row, c.from), x1 = slotX(c.row, c.to) + spineW, y = seatY(c.row);
    ctx.save();
    ctx.globalAlpha = 0.55 * (1 - u);
    ctx.shadowColor = "#ffd600"; ctx.shadowBlur = 24;
    ctx.fillStyle = "#ffe866";
    ctx.beginPath(); ctx.roundRect(x0 - 3, y - 3, x1 - x0 + 6, spineH + 6, 6); ctx.fill();
    ctx.restore();
  });
  complete.forEach(c => {
    const x0 = slotX(c.row, c.from), x1 = slotX(c.row, c.to) + spineW;
    const y = seatY(c.row) + spineH - 26;
    ctx.fillStyle = "#ffd600"; ctx.strokeStyle = "#000"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(x0 - 1, y, x1 - x0 + 2, 7); ctx.fill(); ctx.stroke();
  });
}

function drawPile(){
  const st = pileStage();
  if (st < 0) return;
  const w = s(fullPile.width), h = s(fullPile.height);
  if (pileImgs[st]){ ctx.drawImage(pileImgs[st], PILE_POS[0], PILE_POS[1], w, h); return; }
  const trimSrc = Math.round(fullPile.height * PILE_TRIM[st]);
  ctx.drawImage(fullPile, 0, trimSrc, fullPile.width, fullPile.height - trimSrc,
    PILE_POS[0], PILE_POS[1] + s(trimSrc), w, h - s(trimSrc));
}

function draw(now){
  if (mode === "inspect" && now >= bigUntil) toHand();
  updateTime();
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(shelfImg, SHELF_POS[0], SHELF_POS[1], s(shelfImg.width), s(shelfImg.height));

  const flashing = now < flashUntil;
  rows.forEach((row, i) => {
    row.forEach(it => {
      const cel = celebrations.find(c => c.row === i && it.slot >= c.from && it.slot <= c.to);
      let dy = 0;
      if (cel && !reduced){ const u = (now - cel.t0) / 350; if (u < 1) dy = -Math.sin(u * Math.PI) * 6; }
      ctx.drawImage(it.book.spine, it.x, seatY(i) + dy, spineW, spineH);
      const bad = flashing && flashBooks.has(it.book.id);
      if (bad || solved){
        ctx.fillStyle = bad ? "rgba(230,30,30,.45)" : "rgba(60,220,90,.25)";
        ctx.beginPath(); ctx.roundRect(it.x + 2, seatY(i) + 2, spineW - 4, spineH - 4, 5); ctx.fill();
      }
    });
  });

  // holding shelf: the drawn tray, with covers standing on its floor
  const k = (LEDGE_B[0] - LEDGE_A[0]) / (TRAY_IN.right - TRAY_IN.left);
  ctx.drawImage(trayImg, LEDGE_A[0] - TRAY_IN.left * k, ledgeY - TRAY_IN.floor * k, trayImg.width * k, trayImg.height * k);
  drawBands(now);

  ledge.forEach((b, i) => { if (b){ const r = ledgeSlotRect(i); ctx.drawImage(b.cover, r.x, r.y, r.w, r.h); } });

  drawPile();

  // where the held book would land
  if (mode === "holding"){
    ctx.globalAlpha = .4;
    if (inRect(ledgeZone(), mouse)){
      const i = ledgeSlotFor(mouse);
      if (i !== null){ const r = ledgeSlotRect(i); ctx.drawImage(held.cover, r.x, r.y, r.w, r.h); }
    } else {
      const r = rowAt(mouse);
      if (r !== null){ const sl = freeSlot(r, mouse[0]); if (sl !== null) ctx.drawImage(held.spine, slotX(r, sl), seatY(r), spineW, spineH); }
    }
    ctx.globalAlpha = 1;
  }

  drawSparkles(now);
  if (solved) drawWin();

  if (mode === "inspect"){
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(0, 0, W, H);
    const r = bigBookRect();
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(r.x + 12, r.y + 14, r.w, r.h);
    ctx.imageSmoothingEnabled = false;      // crisp, blocky enlargement (placeholder)
    ctx.drawImage(held.coverSrc, r.x, r.y, r.w, r.h);
    ctx.imageSmoothingEnabled = true;
  } else if (mode === "holding"){
    if (inRect(ledgeZone(), mouse)) ctx.drawImage(held.cover, mouse[0] - coverW/2, mouse[1] - coverH/2, coverW, coverH);
    else ctx.drawImage(held.spine, mouse[0] - spineW/2, mouse[1] - spineH/2, spineW, spineH);
  }
  requestAnimationFrame(draw);
}

// ---------- Input ----------
function toCanvas(e){
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
}
function hovering(p){
  if (mode !== "idle") return true;
  const pr = pileRect();
  return (pr && inRect(pr, p)) ||
    rows.some((r, i) => r.some(it => inRect(itemRect(i, it), p))) ||
    ledge.some((b, i) => b && inRect(ledgeSlotRect(i), p));
}
canvas.addEventListener("pointermove", e => {
  mouse = toCanvas(e);
  canvas.style.cursor = mode === "holding" ? "none" : hovering(mouse) ? "pointer" : "default";
});
canvas.addEventListener("pointerdown", e => { mouse = toCanvas(e); click(mouse); canvas.style.cursor = mode === "holding" ? "none" : "default"; });
document.getElementById("restart").addEventListener("click", () => restart());
document.addEventListener("keydown", e => { if (e.key === "r" || e.key === "R") restart(); });

async function start(){
  try { await document.fonts.load("22px 'Patrick Hand'"); } catch (err) {}
  shelfImg = await loadImg("assets/shelf.png");
  trayImg = await loadImg("assets/holding_shelf.png");
  fullPile = await loadImg("assets/pile.png");
  pileImgs = await Promise.all(PILE_STAGES.map(src => src ? loadImg(src) : null));
  const ec = await loadImg("assets/eames_cover.png"), es = await loadImg("assets/eames_spine.png");
  coverW = s(ec.width); coverH = s(ec.height); spineW = s(es.width); spineH = s(es.height);
  books = await Promise.all(BOOKS.map(async d => {
    const coverSrc = d.cover ? await loadImg(d.cover) : placeholder(d.title, d.colour, ec.width, ec.height, false);
    return {
      ...d,
      coverSrc, coverSrcW: coverSrc.width, coverSrcH: coverSrc.height,
      cover: d.cover ? coverSrc : placeholder(d.title, d.colour, coverW, coverH, false),
      spine: d.spine ? await loadImg(d.spine) : placeholder(d.title, d.colour, spineW, spineH, true),
    };
  }));
  const rowX = SHELF_POS[0] + SHELF_CENTRE_PX * SCALE - SLOTS * spineW / 2;
  rowRects = ROWS_PX.map(([top, fl]) => ({x: rowX, y: SHELF_POS[1] + s(top), w: SLOTS * spineW, h: s(fl - top)}));
  restart();
  requestAnimationFrame(draw);
}
// Read-only peek at the game state, handy when debugging in the browser console (bookSort.state()).
window.bookSort = {state: () => ({mode, held: held && held.id, group: held && held.group, pile: pile.length, ledge: ledge.map(b => b && b.id), rows: rows.map(r => r.map(it => it.book.id)), slots: rows.map(r => r.map(it => it.slot))})};
start().catch(() => setMsg("Couldn't load the pictures. Try reloading the page.", "bad"));
}
