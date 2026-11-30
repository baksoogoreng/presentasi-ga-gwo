/* Presentasi Hybrid GA–GWO · Kelompok 5 */
(() => {
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const VM_COL = ["--vm0","--vm1","--vm2","--vm3","--vm4","--vm5","--vm6","--vm7"]
  .map(v => getComputedStyle(document.documentElement).getPropertyValue(v).trim());
const MIPS = window.VM_MIPS;
const M = MIPS.length;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* seeded RNG (mulberry32) */
function rng(seed) {
  let t = seed >>> 0;
  const f = () => { t += 0x6D2B79F5; let x = t; x = Math.imul(x ^ x >>> 15, x | 1); x ^= x + Math.imul(x ^ x >>> 7, x | 61); return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n);
  return f;
}

/* ================= DECK ================= */
const slides = $$(".slide");
let cur = 0;
const hooks = {};           // index -> {enter, leave}
const dots = $("#dots");
slides.forEach((s, i) => {
  const b = document.createElement("button");
  b.title = s.dataset.title || `Slide ${i + 1}`;
  b.onclick = () => go(i);
  dots.appendChild(b);
});

function go(n, fromHash) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  if (n === cur && slides[n].classList.contains("active") && !fromHash) return;
  const prev = cur;
  hooks[prev]?.leave?.();
  slides.forEach((s, i) => {
    s.classList.toggle("active", i === n);
    s.classList.toggle("before", i < n);
  });
  // fragments: going forward hides them, going back shows all
  $$(".frag", slides[n]).forEach(f => f.classList.toggle("shown", n < prev));
  if (n < prev) $$(".frag", slides[n]).forEach(f => f.dispatchEvent(new Event("shown")));
  cur = n;
  $("#slideNum").textContent = `${n + 1} / ${slides.length}`;
  $("#progress").style.width = `${(n / (slides.length - 1)) * 100}%`;
  $$("button", dots).forEach((b, i) => b.classList.toggle("on", i === n));
  history.replaceState(null, "", `#${n + 1}`);
  hooks[n]?.enter?.();
}
function next() {
  const hidden = $$(".frag:not(.shown)", slides[cur]);
  if (hidden.length) { hidden[0].classList.add("shown"); hidden[0].dispatchEvent(new Event("shown")); return; }
  go(cur + 1);
}
function prev() { go(cur - 1); }

document.addEventListener("keydown", e => {
  if (e.target.matches("input, select")) return;
  if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
  else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
  else if (e.key === "Home") go(0);
  else if (e.key === "End") go(slides.length - 1);
  else if (e.key.toLowerCase() === "f") {
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  }
});
$("#nextBtn").onclick = next;
$("#prevBtn").onclick = prev;
let tx = null;
document.addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
document.addEventListener("touchend", e => {
  if (tx === null) return;
  const dx = e.changedTouches[0].clientX - tx;
  if (Math.abs(dx) > 60) dx < 0 ? next() : prev();
  tx = null;
});

/* helper: loop that only runs while its slide is active */
function slideLoop(idx, step) {
  let raf = null, last = 0;
  const tick = t => { step(t, t - (last || t)); last = t; raf = requestAnimationFrame(tick); };
  return {
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } },
    stop() { cancelAnimationFrame(raf); raf = null; }
  };
}
function addHook(i, h) {
  const old = hooks[i] || {};
  hooks[i] = { enter() { old.enter?.(); h.enter?.(); }, leave() { old.leave?.(); h.leave?.(); } };
}

/* ================= PARTICLE PACK (cover & end) ================= */
function pack(canvas) {
  const ctx = canvas.getContext("2d");
  let W, H, wolves = [], prey = { x: 0, y: 0, t: 0 };
  function size() {
    const dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function init() {
    size();
    wolves = Array.from({ length: 46 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0,
      r: i < 3 ? 5 : 2.4, c: i === 0 ? "#ff6b6b" : i === 1 ? "#f4a948" : i === 2 ? "#b794f6" : "rgba(148,160,189,.8)"
    }));
  }
  const loop = slideLoop(0, (t) => {
    prey.t = t / 1000;
    prey.x = W * (0.68 + 0.18 * Math.cos(prey.t * 0.35));
    prey.y = H * (0.5 + 0.28 * Math.sin(prey.t * 0.52));
    ctx.clearRect(0, 0, W, H);
    const lead = wolves.slice(0, 3);
    wolves.forEach((w, i) => {
      let tx, ty;
      if (i < 3) { tx = prey.x + Math.cos(prey.t * 1.3 + i * 2.1) * 60; ty = prey.y + Math.sin(prey.t * 1.3 + i * 2.1) * 60; }
      else { const L = lead[i % 3]; const ang = i * 0.7 + prey.t * 0.4; tx = L.x + Math.cos(ang) * (90 + (i % 7) * 18); ty = L.y + Math.sin(ang) * (90 + (i % 5) * 20); }
      w.vx = (w.vx + (tx - w.x) * 0.0016) * 0.96; w.vy = (w.vy + (ty - w.y) * 0.0016) * 0.96;
      w.x += w.vx; w.y += w.vy;
    });
    ctx.lineWidth = 1;
    for (let i = 0; i < wolves.length; i++) for (let j = i + 1; j < wolves.length; j++) {
      const a = wolves[i], b = wolves[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 110) { ctx.strokeStyle = `rgba(244,169,72,${0.16 * (1 - d / 110)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    wolves.forEach(w => { ctx.fillStyle = w.c; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, 7); ctx.fill(); });
    ctx.fillStyle = "rgba(79,209,197,.9)"; ctx.shadowColor = "#4fd1c5"; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(prey.x, prey.y, 7, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  });
  window.addEventListener("resize", size);
  init();
  return loop;
}
const coverLoop = pack($("#packCanvas"));
addHook(0, { enter: () => coverLoop.start(), leave: () => coverLoop.stop() });
const endIdx = slides.length - 1;
const endLoop = pack($("#endCanvas"));
$("#endCanvas").style.opacity = .35;
addHook(endIdx, { enter: () => endLoop.start(), leave: () => endLoop.stop() });

/* ================= 1. VM FLOW ================= */
(() => {
  const box = $("#vmFlow");
  const lanes = MIPS.map((m, j) => {
    const lane = document.createElement("div");
    lane.className = "lane"; lane.style.top = `${30 + j * 43}px`;
    lane.innerHTML = `<span class="lbl">V${j} · ${m}</span><div class="track ${m === 500 ? "small" : ""}"><div class="fill" style="background:${VM_COL[j]}"></div></div>`;
    box.appendChild(lane);
    return lane;
  });
  let timer = null, busy, k;
  const tasks = window.GOCJ100.slice(0, 48);
  const SCALE = 1300; // detik penuh lebar track
  function reset() { busy = new Array(M).fill(0); k = 0; lanes.forEach(l => $(".fill", l).style.width = "0"); }
  function drop() {
    if (k >= tasks.length) { setTimeout(reset, 1400); return; }
    const L = tasks[k++];
    // pilih VM dengan waktu selesai paling awal (ilustrasi penjadwalan sadar kapasitas)
    let best = 0;
    for (let j = 1; j < M; j++) if (busy[j] + L / MIPS[j] < busy[best] + L / MIPS[best]) best = j;
    busy[best] += L / MIPS[best];
    const tok = document.createElement("div");
    tok.className = "tok"; tok.style.background = VM_COL[best];
    const sz = 8 + Math.sqrt(L / 900000) * 18; tok.style.width = tok.style.height = sz + "px";
    box.appendChild(tok);
    const lane = lanes[best], track = $(".track", lane);
    const bx = box.getBoundingClientRect(), tr = track.getBoundingClientRect();
    const x = tr.left - bx.left + Math.min(busy[best] / SCALE, 1) * tr.width - sz / 2 - box.clientWidth / 2;
    const y = tr.top - bx.top + tr.height / 2 + 24 - sz / 2;
    requestAnimationFrame(() => { tok.style.transform = `translate(${x}px, ${y}px)`; });
    setTimeout(() => { tok.style.opacity = 0; $(".fill", lane).style.width = Math.min(busy[best] / SCALE * 100, 100) + "%"; }, 700);
    setTimeout(() => tok.remove(), 1000);
  }
  addHook(1, {
    enter() { reset(); clearInterval(timer); timer = setInterval(() => { if (k < tasks.length) drop(); else { clearInterval(timer); setTimeout(() => { if (cur === 1) hooks[1].enter(); }, 1500); } }, 230); },
    leave() { clearInterval(timer); $$(".tok", box).forEach(t => t.remove()); }
  });
})();

/* ================= chromosome helpers ================= */
function makeChromo(el, genes, opts = {}) {
  el.innerHTML = "";
  genes.forEach(v => {
    const g = document.createElement("div");
    g.className = "g"; el.appendChild(g);
    setGene(g, v, opts.mask);
  });
  return $$(".g", el);
}
function setGene(g, v, mask) {
  if (mask) { g.textContent = v ? "↕" : "·"; g.classList.toggle("on", !!v); return; }
  g.textContent = v; g.style.background = VM_COL[v];
}
function popGene(g) { g.classList.remove("pop"); void g.offsetWidth; g.classList.add("pop"); }

/* ================= 2. REPRESENTASI ================= */
(() => {
  const N = 12;
  $("#chromoTasks").innerHTML = Array.from({ length: N }, (_, i) => `<span>T${i + 1}</span>`).join("");
  const r = rng(7);
  const genes = Array.from({ length: N }, () => r.int(M));
  const cells = makeChromo($("#chromoMain"), genes);
  let t = null;
  addHook(2, {
    enter() { clearInterval(t); t = setInterval(() => { const i = r.int(N); genes[i] = r.int(M); setGene(cells[i], genes[i]); popGene(cells[i]); }, 700); },
    leave() { clearInterval(t); }
  });
})();

/* ================= 4. HUNT (GWO kontinu 2D) ================= */
(() => {
  const cv = $("#huntCanvas"), ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  const r = rng(42);
  let wolves, prey, step;
  const STEPS = 220;
  function reset() {
    prey = { x: 80 + r() * (W - 160), y: 70 + r() * (H - 140) };
    wolves = Array.from({ length: 16 }, () => ({ x: r() * W, y: r() * H, trail: [] }));
    step = 0;
  }
  const f = w => Math.hypot(w.x - prey.x, w.y - prey.y);
  reset();
  let acc = 0;
  const loop = slideLoop(4, (t, dt) => {
    acc += dt;
    if (acc > 45) {
      acc = 0;
      const a = 2 * (1 - step / STEPS);
      const sorted = [...wolves].sort((p, q) => f(p) - f(q));
      const [A1, B1, D1] = sorted;
      wolves.forEach(w => {
        let nx = 0, ny = 0;
        [A1, B1, D1].forEach(L => {
          const Ax = 2 * a * r() - a, Ay = 2 * a * r() - a, Cx = 2 * r(), Cy = 2 * r();
          nx += L.x - Ax * Math.abs(Cx * L.x - w.x);
          ny += L.y - Ay * Math.abs(Cy * L.y - w.y);
        });
        w.x += (nx / 3 - w.x) * 0.35; w.y += (ny / 3 - w.y) * 0.35;
        w.x = Math.max(6, Math.min(W - 6, w.x)); w.y = Math.max(6, Math.min(H - 6, w.y));
        w.trail.push([w.x, w.y]); if (w.trail.length > 14) w.trail.shift();
      });
      wolves.sort((p, q) => f(p) - f(q));
      step++;
      $("#huntA").textContent = a.toFixed(2);
      const ph = $("#huntPhase");
      ph.textContent = a > 1 ? "eksplorasi" : "eksploitasi";
      ph.className = "pill " + (a > 1 ? "explore" : "exploit");
      if (step > STEPS + 25) reset();
    }
    // draw
    ctx.clearRect(0, 0, W, H);
    // contour rings
    for (let k = 1; k <= 6; k++) { ctx.strokeStyle = `rgba(79,209,197,${0.13 - k * 0.018})`; ctx.beginPath(); ctx.arc(prey.x, prey.y, k * 48, 0, 7); ctx.stroke(); }
    ctx.fillStyle = "#4fd1c5"; ctx.shadowColor = "#4fd1c5"; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(prey.x, prey.y, 8, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = "600 12px JetBrains Mono, monospace"; ctx.fillText("mangsa (optimum)", prey.x + 12, prey.y - 12);
    wolves.forEach((w, i) => {
      const col = i === 0 ? "#ff6b6b" : i === 1 ? "#f4a948" : i === 2 ? "#b794f6" : "#7c8bb0";
      ctx.strokeStyle = col + "55"; ctx.lineWidth = 2; ctx.beginPath();
      w.trail.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w.x, w.y, i < 3 ? 9 : 5.5, 0, 7); ctx.fill();
      if (i < 3) { ctx.fillStyle = "#0b1020"; ctx.font = "700 11px Space Grotesk"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("αβδ"[i], w.x, w.y + .5); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic"; }
    });
  });
  addHook(4, { enter: () => { reset(); loop.start(); }, leave: () => loop.stop() });
})();

/* ================= 5. GWO DISKRET ================= */
(() => {
  const N = 10;
  const r = rng(3);
  const leaders = { "α": [4, 5, 6, 7, 4, 5, 1, 6, 7, 2], "β": [4, 5, 7, 6, 0, 5, 1, 6, 4, 3], "δ": [5, 4, 6, 7, 4, 2, 1, 7, 6, 0] };
  const xi = [0, 2, 1, 3, 3, 0, 2, 1, 0, 1];
  const box = $("#geneRows");
  const rows = {};
  const addRow = (name, genes, sep) => {
    const d = document.createElement("div");
    d.className = "gene-row" + (sep ? " sep" : "");
    d.innerHTML = `<span class="tag">${name}</span><div class="chromo"></div>`;
    box.appendChild(d);
    rows[name] = makeChromo($(".chromo", d), genes);
  };
  addRow("α", leaders["α"]); addRow("β", leaders["β"]); addRow("δ", leaders["δ"]);
  addRow("serigala xᵢ", xi, true); addRow("baru x'ᵢ", xi);
  const note = document.createElement("div"); note.className = "gene-note"; box.appendChild(note);

  const sl = $("#feSlider");
  const aNow = () => 2 * (1 - sl.value / 100);
  function upd() {
    const a = aNow();
    $("#feLbl").textContent = sl.value + "%";
    $("#aVal").textContent = a.toFixed(2);
    $("#pVal").textContent = Math.round(Math.min(1, a === 0 ? 1 : 1 / a) * 100) + "%";
    $("#phaseVal").textContent = a > 1 ? "eksplorasi" : "eksploitasi";
  }
  sl.oninput = upd; upd();

  let running = false;
  $("#geneBtn").onclick = async () => {
    if (running) return; running = true; $("#geneBtn").disabled = true;
    rows["baru x'ᵢ"].forEach((g, j) => setGene(g, xi[j]));
    let follow = 0;
    for (let j = 0; j < N; j++) {
      if (cur !== 5) break;
      const a = aNow();
      const Lname = ["α", "β", "δ"][r.int(3)];
      const rr = r(), A = 2 * a * rr - a;
      const take = Math.abs(A) < 1;
      const lg = rows[Lname][j], xg = rows["serigala xᵢ"][j], ng = rows["baru x'ᵢ"][j];
      lg.classList.add("lit"); xg.classList.add("lit");
      note.innerHTML = `T${j + 1}: leader <b>${Lname}</b>, r=${rr.toFixed(2)} → A=${A.toFixed(2)} → ${take ? `<span class="hl-gwo">|A|&lt;1, ikut leader</span>` : "|A|≥1, pertahankan gen sendiri"}`;
      await sleep(520);
      setGene(ng, take ? leaders[Lname][j] : xi[j]); popGene(ng);
      if (take) follow++;
      await sleep(300);
      lg.classList.remove("lit"); xg.classList.remove("lit");
    }
    note.innerHTML = `Selesai: ${follow}/${N} gen mengikuti leader (ekspektasi ≈ ${Math.round(Math.min(1, 1 / Math.max(aNow(), 1e-9)) * N)}). Geser slider lalu ulangi.`;
    running = false; $("#geneBtn").disabled = false;
  };
})();

/* ================= 6. GA ================= */
(() => {
  const N = 10;
  const P1 = [4, 5, 6, 7, 4, 5, 1, 6, 7, 2];
  const P2 = [5, 4, 7, 6, 0, 5, 1, 7, 4, 3];
  const r = rng(11);
  const p1 = makeChromo($("#p1"), P1), p2 = makeChromo($("#p2"), P2);
  const mk = makeChromo($("#mask"), new Array(N).fill(0), { mask: true });
  const c1 = makeChromo($("#c1"), P1), c2 = makeChromo($("#c2"), P2);
  const steps = $$(".ga-step");
  const rowsEl = $$(".ga-row");
  const setStep = s => steps.forEach((e, i) => e.classList.toggle("on", i === s));
  function resetView() {
    setStep(-1);
    rowsEl.forEach(r => r.style.opacity = .25);
    mk.forEach(g => setGene(g, 0, true));
    c1.forEach((g, j) => { setGene(g, P1[j]); g.classList.remove("mut"); });
    c2.forEach((g, j) => { setGene(g, P2[j]); g.classList.remove("mut"); });
  }
  resetView();
  let running = false;
  $("#gaBtn").onclick = async () => {
    if (running) return; running = true; $("#gaBtn").disabled = true;
    resetView();
    setStep(0); await sleep(1100);
    setStep(1);
    rowsEl[0].style.opacity = 1; p1.forEach(popGene); await sleep(600);
    rowsEl[1].style.opacity = 1; p2.forEach(popGene); await sleep(800);
    setStep(2); rowsEl[2].style.opacity = 1;
    const mask = Array.from({ length: N }, () => r() < 0.5);
    rowsEl[3].style.opacity = 1; rowsEl[4].style.opacity = 1;
    for (let j = 0; j < N; j++) {
      setGene(mk[j], mask[j], true); popGene(mk[j]);
      if (mask[j]) { setGene(c1[j], P2[j]); setGene(c2[j], P1[j]); popGene(c1[j]); popGene(c2[j]); }
      await sleep(260);
    }
    await sleep(500);
    setStep(3);
    for (const c of [c1, c2]) {
      const j = r.int(N), v = (Number(c[j].textContent) + 1 + r.int(M - 1)) % M;
      c[j].classList.add("mut"); await sleep(350);
      setGene(c[j], v); popGene(c[j]); await sleep(450);
    }
    running = false; $("#gaBtn").disabled = false;
  };
  addHook(6, { enter: () => { if (!running) resetView(); } });
})();

/* ================= 7. FLOW ================= */
(() => {
  const nodes = $$("#flow .node"), lb = $("#loopback");
  let t = null, fe, gen, phase;
  const order = [1, 2, 3, 4, 5, 6];
  function show(n) { nodes.forEach((e, i) => e.classList.toggle("on", i === n)); }
  function paint() {
    $("#feCount").textContent = fe; $("#genCount").textContent = gen;
    $("#feFill").style.width = (fe / 6000 * 100) + "%";
  }
  function tick() {
    if (phase === -1) { show(0); fe = 30; gen = 0; paint(); phase = 0; return; }
    const n = order[phase];
    show(n); lb.classList.remove("on");
    if (n === 3) fe = Math.min(6000, fe + 30);
    if (n === 5) { fe = Math.min(6000, fe + 28); gen++; }
    paint();
    if (n === 6) {
      if (fe >= 6000) { phase = -2; return; }
      lb.classList.add("on"); phase = 0; return;
    }
    phase++;
  }
  // percepat setelah 2 generasi pertama
  function schedule() {
    clearTimeout(t);
    if (phase === -2) { show(7); t = setTimeout(() => { phase = -1; schedule(); }, 2200); return; }
    tick();
    const fast = gen >= 2 && phase !== -2;
    t = setTimeout(schedule, fast ? 70 : 650);
  }
  addHook(7, { enter() { phase = -1; schedule(); }, leave() { clearTimeout(t); } });
})();

/* ================= 8. DEMO GA–GWO ================= */
const Demo = (() => {
  const MI = window.GOCJ100, N = MI.length, FE_MAX = 6000, POP = 30, PC = 0.9, ELITES = 2;
  const LB = MI.reduce((a, b) => a + b, 0) / MIPS.reduce((a, b) => a + b, 0);
  const w1 = 0.5, w2 = 0.5;

  function loads(x) { const b = new Array(M).fill(0); for (let i = 0; i < N; i++) b[x[i]] += MI[i] / MIPS[x[i]]; return b; }
  function metrics(x) {
    const b = loads(x); const mk = Math.max(...b); const sum = b.reduce((p, q) => p + q, 0);
    return { b, mk, u: sum / (mk * M), f: w1 * (mk / LB) - w2 * (sum / (mk * M)) };
  }
  class Evaluator {
    constructor() { this.fe = 0; this.bestF = Infinity; this.best = null; this.trace = []; }
    eval(x) {
      if (this.fe >= FE_MAX) throw "budget";
      const f = metrics(x).f; this.fe++;
      if (f < this.bestF) { this.bestF = f; this.best = x.slice(); }
      if (this.fe % 60 === 0) this.trace.push([this.fe, this.bestF]);
      return f;
    }
  }
  const sortIdx = f => f.map((_, i) => i).sort((p, q) => f[p] - f[q]);
  const tour = (fit, r) => { const a = r.int(fit.length), b = r.int(fit.length); return fit[b] < fit[a] ? b : a; };
  const mutate = (x, r) => { for (let j = 0; j < N; j++) if (r() < 1 / N) x[j] = r.int(M); };

  /* Port langsung dari HybridGAGWO.schedule(), dibuat sebagai generator: satu yield per generasi */
  function* gagwo(ev, r, useGwo = true, useGa = true) {
    let X = [], fit = [];
    try {
      for (let i = 0; i < POP; i++) { X[i] = Array.from({ length: N }, () => r.int(M)); fit[i] = ev.eval(X[i]); }
      yield;
      while (true) {
        const o = sortIdx(fit);
        const alpha = X[o[0]].slice(), beta = X[o[1]].slice(), delta = X[o[2]].slice();
        const fA = fit[o[0]], fB = fit[o[1]], L3 = [alpha, beta, delta];
        const a = 2 * (1 - ev.fe / FE_MAX);
        let W, wF;
        if (useGwo) {
          W = []; wF = [];
          for (let i = 0; i < POP; i++) {
            W[i] = new Array(N);
            for (let j = 0; j < N; j++) { const L = L3[r.int(3)]; const A = 2 * a * r() - a; W[i][j] = Math.abs(A) < 1 ? L[j] : X[i][j]; }
            wF[i] = ev.eval(W[i]);
          }
        } else { W = X; wF = fit; }
        if (!useGa) { X = W; fit = wF; yield; continue; }
        const poolX = W.slice(), poolF = wF.slice();
        if (useGwo) { poolX.push(alpha, beta); poolF.push(fA, fB); }
        const eo = sortIdx(poolF);
        const nx = [], nf = [];
        for (let e = 0; e < ELITES; e++) { nx[e] = poolX[eo[e]].slice(); nf[e] = poolF[eo[e]]; }
        for (let k = ELITES; k < POP; k += 2) {
          const c1 = W[tour(wF, r)].slice(), c2 = W[tour(wF, r)].slice();
          if (r() < PC) for (let j = 0; j < N; j++) if (r() < 0.5) { const t = c1[j]; c1[j] = c2[j]; c2[j] = t; }
          mutate(c1, r); mutate(c2, r);
          nx[k] = c1; nf[k] = ev.eval(c1);
          if (k + 1 < POP) { nx[k + 1] = c2; nf[k + 1] = ev.eval(c2); }
        }
        X = nx; fit = nf;
        yield;
      }
    } catch (e) { if (e !== "budget") throw e; }
  }

  const RR = Array.from({ length: N }, (_, i) => i % M);
  const rrM = metrics(RR);

  function buildGantt(el) {
    el.innerHTML = MIPS.map((m, j) => `<div class="row"><span class="lbl">V${j} ${m}</span><div class="bar"><i style="background:${VM_COL[j]}"></i></div></div>`).join("") + `<div class="lb"></div>`;
    return { bars: $$(".bar i", el), lb: $(".lb", el), el };
  }
  const gH = buildGantt($("#ganttHybrid")), gC = buildGantt($("#ganttCmp"));
  function paintGantt(g, m, scale) {
    m.b.forEach((v, j) => g.bars[j].style.width = (v / scale * 100) + "%");
    const bar0 = $(".bar", g.el);
    const off = bar0.offsetLeft;
    g.lb.style.left = (off + LB / scale * bar0.clientWidth) + "px";
  }

  const cv = $("#convCanvas"), ctx = cv.getContext("2d");
  function drawConv(hT, cT, cmpKind) {
    const W = cv.width, H = cv.height, pad = { l: 46, r: 14, t: 16, b: 30 };
    ctx.clearRect(0, 0, W, H);
    const yMax = 0.35, yMin = 0;
    const X = fe => pad.l + fe / FE_MAX * (W - pad.l - pad.r);
    const Y = f => pad.t + (1 - (Math.min(f, yMax) - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
    ctx.strokeStyle = "rgba(255,255,255,.07)"; ctx.fillStyle = "#94a0bd"; ctx.font = "11px JetBrains Mono, monospace";
    for (let v = 0; v <= yMax + 1e-9; v += 0.05) { ctx.beginPath(); ctx.moveTo(pad.l, Y(v)); ctx.lineTo(W - pad.r, Y(v)); ctx.stroke(); ctx.fillText(v.toFixed(2), 6, Y(v) + 4); }
    for (let fe = 0; fe <= FE_MAX; fe += 1500) ctx.fillText(fe, X(fe) - 12, H - 10);
    const line = (tr, col) => { if (!tr.length) return; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); tr.forEach(([fe, f], i) => i ? ctx.lineTo(X(fe), Y(f)) : ctx.moveTo(X(fe), Y(f))); ctx.stroke(); };
    if (cmpKind === "rr") { ctx.setLineDash([6, 5]); ctx.strokeStyle = "#7c8bb0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pad.l, Y(rrM.f)); ctx.lineTo(W - pad.r, Y(rrM.f)); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = "#7c8bb0"; ctx.fillText(`RR = ${rrM.f.toFixed(3)} (di luar skala)`, pad.l + 8, Y(rrM.f) + 14); }
    else line(cT, "#5b8def");
    line(hT, "#f4a948");
    ctx.fillStyle = "#f4a948"; ctx.fillText("● GA–GWO", W - 200, 30);
    ctx.fillStyle = cmpKind === "rr" ? "#7c8bb0" : "#5b8def"; ctx.fillText("● " + $("#cmpName").textContent, W - 120, 30);
  }

  let seed = 1000, run = null, raf = null;
  function fmt(m) { return `makespan ${m.mk.toFixed(0)} s · ${(m.mk / LB).toFixed(3)}× LB · U ${(m.u * 100).toFixed(1)}%`; }
  function reset() {
    cancelAnimationFrame(raf); raf = null;
    const kind = $("#cmpSel").value;
    $("#cmpName").textContent = { rr: "Round Robin", ga: "GA-only", gwo: "GWO-only" }[kind];
    run = { kind, evH: new Evaluator(), evC: new Evaluator() };
    run.gH = gagwo(run.evH, rng(seed));
    if (kind !== "rr") run.gC = gagwo(run.evC, rng(seed), kind === "gwo", kind === "ga");
    run.gH.next(); run.gC?.next();
    paint();
    $("#runBtn").disabled = false; $("#runBtn").textContent = "▶ Jalankan";
  }
  function paint() {
    const mH = metrics(run.evH.best);
    const mC = run.kind === "rr" ? rrM : metrics(run.evC.best);
    const scale = Math.max(mH.mk, mC.mk) * 1.06;
    paintGantt(gH, mH, scale); paintGantt(gC, mC, scale);
    $("#ganttInfo").textContent = fmt(mH); $("#cmpInfo").textContent = fmt(mC);
    $("#kFe").textContent = run.evH.fe; $("#kMk").textContent = mH.mk.toFixed(0) + " s";
    $("#kLb").textContent = (mH.mk / LB).toFixed(3); $("#kU").textContent = (mH.u * 100).toFixed(1) + "%";
    drawConv(run.evH.trace, run.evC.trace, run.kind);
  }
  let frame = 0;
  function step() {
    frame++;
    if (frame % 2 === 0) {
      const d1 = run.gH.next().done; const d2 = run.gC ? run.gC.next().done : true;
      paint();
      if (d1 && d2) { raf = null; $("#runBtn").textContent = "✓ Selesai (6000 FE)"; return; }
    }
    raf = requestAnimationFrame(step);
  }
  $("#runBtn").onclick = () => {
    if (raf) return;
    if (run.evH.fe >= FE_MAX) reset();
    $("#runBtn").disabled = true; $("#runBtn").textContent = "⏳ Mencari…";
    raf = requestAnimationFrame(step);
  };
  $("#resetBtn").onclick = () => { seed++; reset(); };
  $("#cmpSel").onchange = reset;
  addHook(8, { enter: () => { if (!run) reset(); else paint(); }, leave: () => { if (raf) { cancelAnimationFrame(raf); raf = null; $("#runBtn").disabled = false; $("#runBtn").textContent = "▶ Lanjutkan"; } } });
  return { metrics, gagwo, Evaluator, LB, rrM };
})();
window.__demo = Demo;

/* ================= 9. HASIL ================= */
(() => {
  const box = $("#bars"), D = window.MAKESPAN_1000, max = 38000;
  box.innerHTML = D.map(d => `<div class="bar-row"><div class="bl"><span>${d.algo}</span><b>${d.v.toLocaleString("id-ID", { maximumFractionDigits: 0 })} s${d.sd ? ` ± ${d.sd.toFixed(0)}` : ""}</b></div><div class="bt"><div class="bf ${d.cls}" data-w="${d.v / max * 100}"></div></div></div>`).join("")
    + `<div class="bar-note">Makespan rata-rata 30 run (RR deterministik, 1 run). Semakin pendek semakin baik.</div>`;
  addHook(9, {
    enter() { $$(".bf", box).forEach(b => { b.style.width = 0; setTimeout(() => b.style.width = b.dataset.w + "%", 80); }); },
  });
  $$(".sc").forEach(sc => sc.addEventListener("shown", () => {
    const b = $("b", sc), target = +b.dataset.count, dec = +(b.dataset.dec || 0);
    const t0 = performance.now();
    const f = t => { const p = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - p, 3);
      b.textContent = (b.dataset.prefix || "") + (target * e).toFixed(dec) + (b.dataset.suffix || "");
      if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }));
})();

/* ================= 10. KONVERGENSI ================= */
(() => {
  const svg = $("#convSvg"), C = window.CONV_1000;
  const W = 600, H = 360, pad = { l: 72, r: 90, t: 20, b: 44 };
  const X = fe => pad.l + fe / 6000 * (W - pad.l - pad.r);
  const Y = f => pad.t + (1 - f / 0.3) * (H - pad.t - pad.b);
  let html = "";
  for (let v = 0; v <= 0.3 + 1e-9; v += 0.05) html += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pad.l - 10}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(2)}</text>`;
  for (let fe = 0; fe <= 6000; fe += 1500) html += `<text x="${X(fe)}" y="${H - pad.b + 20}" text-anchor="middle">${fe}</text>`;
  html += `<text x="${(pad.l + W - pad.r) / 2}" y="${H - 6}" text-anchor="middle">evaluasi fitness (FE)</text>`;
  html += `<text x="14" y="${(pad.t + H - pad.b) / 2}" text-anchor="middle" transform="rotate(-90 14 ${(pad.t + H - pad.b) / 2})">best fitness</text>`;
  html += `<line class="axis" x1="${pad.l}" x2="${pad.l}" y1="${pad.t}" y2="${H - pad.b}"/><line class="axis" x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}"/>`;
  const series = [["RR–ABC", "#8aa3d8"], ["ABC", "#5b8def"], ["GA–GWO", "#f4a948"]];
  series.forEach(([k, col], si) => {
    const d = C.fe.map((fe, i) => `${i ? "L" : "M"}${X(fe).toFixed(1)},${Y(C[k][i]).toFixed(1)}`).join("");
    const last = C[k][C[k].length - 1];
    const ly = Y(last) + (k === "RR–ABC" ? -8 : k === "ABC" ? 10 : 4);
    html += `<path class="ln" d="${d}" stroke="${col}" data-s="${si}"/><text class="lbl" x="${X(6000) + 8}" y="${ly}" fill="${col}" style="fill:${col}">${k}</text>`;
  });
  svg.innerHTML = html;
  addHook(10, {
    enter() {
      $$(".ln", svg).forEach((p, i) => {
        const L = p.getTotalLength();
        p.style.transition = "none"; p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
        p.getBoundingClientRect();
        p.style.transition = `stroke-dashoffset 2.2s cubic-bezier(.4,0,.2,1) ${0.25 + i * 0.35}s`;
        p.style.strokeDashoffset = 0;
      });
    }
  });
})();

/* ================= 11. ABLATION ================= */
(() => {
  const box = $("#abl");
  box.innerHTML = window.ABLATION.map(r => {
    const vals = [["GA–GWO", r.gagwo, "linear-gradient(90deg,#f4a948,#4fd1c5)"], ["GA-only", r.ga, "#4fd1c5"], ["GWO-only", r.gwo, "#f4a948"]];
    const lo = Math.min(...vals.map(v => v[1][0])) * 0.97, hi = Math.max(...vals.map(v => v[1][0])) * 1.005;
    return `<div class="abl-card"><h4>${r.n} task · makespan (s)</h4>${vals.map(([n, [m, sd], c]) =>
      `<div class="abl-bar"><span>${n}</span><div class="t"><i style="background:${c}" data-w="${(m - lo) / (hi - lo) * 100}"></i></div><span class="v">${m.toFixed(0)} ±${sd.toFixed(0)}</span></div>`).join("")}</div>`;
  }).join("") + `<p class="bar-note" style="grid-column:1/-1;margin:0">Sumbu dipotong agar selisih kecil terlihat; angka adalah rata-rata ± sd dari 30 run, bobot 0.5/0.5.</p>`;
  addHook(11, { enter() { $$("i", box).forEach(b => { b.style.width = 0; setTimeout(() => b.style.width = b.dataset.w + "%", 100); }); } });
})();

/* ================= start ================= */
const start = Math.max(0, Math.min(slides.length - 1, (parseInt(location.hash.slice(1)) || 1) - 1));
cur = -1;
slides.forEach(s => s.classList.remove("active"));
cur = 0;
go(start, true);
})();
