(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const debounce = (fn, ms) => { let t = 0; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; };
  addEventListener("load", () => document.body.classList.add("loaded"));
  setTimeout(() => document.body.classList.add("loaded"), 400);

  /* ---------- toast ---------- */
  const toastEl = $("#toast"); let toastT = 0;
  function toast(msg, undo) {
    if (!toastEl) return;
    toastEl.innerHTML = "";
    toastEl.appendChild(document.createTextNode(msg));
    if (undo) {
      const b = document.createElement("button");
      b.className = "undo"; b.textContent = "Вернуть";
      b.addEventListener("click", () => { toastEl.classList.remove("show"); undo(); });
      toastEl.appendChild(b);
    }
    toastEl.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), undo ? 5000 : 2600);
  }

  /* ---------- sound ---------- */
  const Sound = {
    ctx: null, master: null, amb: false, enabled: store.get("sv_sound", true),
    ensure() { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; if (!this.ctx) { this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? 1 : 0; this.master.connect(this.ctx.destination); } return true; },
    ambient() {
      if (!this.ctx || this.amb) return; this.amb = true;
      const c = this.ctx, g = c.createGain(); g.gain.value = 0.04;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420; f.Q.value = 4;
      const o1 = c.createOscillator(), o2 = c.createOscillator();
      o1.type = o2.type = "sawtooth"; o1.frequency.value = 55; o2.frequency.value = 55.7;
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.07; lg.gain.value = 220;
      l.connect(lg); lg.connect(f.frequency); o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
      o1.start(); o2.start(); l.start();
    },
    setEnabled(on) { this.enabled = on; store.set("sv_sound", on); if (on && this.ensure()) { this.ctx.resume(); this.ambient(); } if (this.master) this.master.gain.linearRampToValueAtTime(on ? 1 : 0, this.ctx.currentTime + 0.25); },
    blip(fr, ty, du, vo) {
      if (!this.enabled || !this.ensure()) return;
      if (this.ctx.state === "suspended") this.ctx.resume();
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = ty || "sine"; o.frequency.setValueAtTime(fr, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vo || 0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (du || 0.14));
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + (du || 0.14) + 0.05);
    },
    chord() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.blip(f, "triangle", 0.3, 0.09), i * 70)); }
  };
  const sndBtn = $("#sndBtn");
  const paintSnd = () => { if (sndBtn) sndBtn.setAttribute("aria-pressed", String(Sound.enabled)); };
  paintSnd();
  if (sndBtn) sndBtn.addEventListener("click", () => { Sound.setEnabled(!Sound.enabled); paintSnd(); toast(Sound.enabled ? "Звук включён 🔊" : "Звук выключен 🔇"); if (Sound.enabled) Sound.blip(880); });
  const wake = () => { if (Sound.enabled && Sound.ensure()) { Sound.ctx.resume(); Sound.ambient(); } };
  addEventListener("pointerdown", wake, { once: true });
  addEventListener("keydown", wake, { once: true });

  /* ---------- rgb ---------- */
  const rgbBtn = $("#rgbBtn"); let rgb = store.get("sv_rgb", false);
  const paintRgb = () => { document.body.classList.toggle("rgb", rgb); if (rgbBtn) rgbBtn.setAttribute("aria-pressed", String(rgb)); };
  paintRgb();
  if (rgbBtn) rgbBtn.addEventListener("click", () => { rgb = !rgb; store.set("sv_rgb", rgb); paintRgb(); Sound.blip(rgb ? 1200 : 500, "square", 0.1, 0.07); toast(rgb ? "RGB-режим стола: ON 🌈" : "RGB-режим стола: OFF"); });

  /* ---------- nav ---------- */
  const nav = $("#nav"), links = $("#links"), burger = $("#burger"), prog = $("#prog");
  if (burger && links) burger.addEventListener("click", () => { const o = links.classList.toggle("open"); burger.setAttribute("aria-expanded", String(o)); Sound.blip(o ? 700 : 450, "sine", 0.09, 0.06); });
  $$(".links a").forEach(a => a.addEventListener("click", () => { if (links) links.classList.remove("open"); if (burger) burger.setAttribute("aria-expanded", "false"); Sound.blip(660, "sine", 0.1, 0.07); }));
  const spyLinks = $$(".links a[data-spy]");
  const spySecs = spyLinks.map(a => ({ a, el: document.getElementById(a.dataset.spy) })).filter(x => x.el);
  let spyTops = [], docH = 1, scrollDirty = true;
  function measure() {
    const y = scrollY;
    spyTops = spySecs.map(x => ({ a: x.a, top: x.el.getBoundingClientRect().top + y }));
    docH = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    scrollDirty = true;
  }
  addEventListener("scroll", () => { scrollDirty = true; }, { passive: true });
  function applyScroll() {
    const y = scrollY;
    if (nav) nav.classList.toggle("scrolled", y > 30);
    if (prog) prog.style.width = Math.min(100, (y / docH) * 100) + "%";
    if (spyTops.length) {
      let cur = spyTops[0].a;
      for (const s of spyTops) if (s.top < y + innerHeight * 0.4) cur = s.a;
      for (const s of spyTops) s.a.classList.toggle("on", s.a === cur);
    }
    if (!reduced) for (const el of parallax) el.style.transform = "translate3d(0," + (y * el._pf).toFixed(1) + "px,0)";
  }

  /* ---------- reveal / counters / tilt ---------- */
  const revs = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !reduced) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    revs.forEach(el => io.observe(el));
  } else revs.forEach(el => el.classList.add("in"));

  const counters = $$("[data-count]");
  function runCount(el) {
    const target = parseInt(el.dataset.count, 10), t0 = performance.now();
    function step(t) { const p = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); }
    if (reduced) el.textContent = target; else requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window) {
    const cio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); } }), { threshold: 0.5 });
    counters.forEach(el => cio.observe(el));
  } else counters.forEach(runCount);

  if (!reduced && matchMedia("(hover:hover)").matches) $$(".tilt").forEach(card => {
    let pending = false, px = 0, py = 0;
    card.addEventListener("mousemove", e => {
      const r = card.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - 0.5; py = (e.clientY - r.top) / r.height - 0.5;
      if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; card.style.transform = "perspective(900px) rotateX(" + (-py * 5).toFixed(2) + "deg) rotateY(" + (px * 6).toFixed(2) + "deg) translateY(-3px)"; }); }
    });
    card.addEventListener("mouseleave", () => { card.style.transform = ""; });
  });

  /* ---------- rendering: sprites instead of per-particle shadowBlur ---------- */
  const dust = $("#dust"), labC = $("#lab");
  const parallax = $$("[data-parallax]");
  parallax.forEach(el => { el._pf = parseFloat(el.dataset.parallax) || 0; });
  let dctx = null, lctx = null, W = 0, H = 0, LW = 0, LH = 0, parts = [], lp = [];
  let labVisible = true, gridCache = null, coreGrad = null, coreKey = "";
  const DC = ["#8dff57", "#7c5cff", "#ff3d81", "#39c6ff", "#ffb020"];
  const PALS = {
    phonk: ["#8dff57", "#ff3d81", "#7c5cff", "#39c6ff"],
    cosmos: ["#7c5cff", "#39c6ff", "#f2f4ff", "#4f46e5"],
    emerald: ["#8dff57", "#3ddc84", "#5eead4", "#ffb020"],
    magma: ["#ff3d81", "#ffb020", "#ff4d5e", "#7c5cff"]
  };
  const DEF = { count: 900, speed: 1, glow: 12, turb: 0.6, scale: 1, pal: "phonk", qual: "auto", trail: true, grid: false };
  let P = Object.assign({}, DEF, store.get("sv_lab", {}));
  if (!PALS[P.pal]) P.pal = "phonk";
  if (["auto", "high", "medium", "low"].indexOf(P.qual) < 0) P.qual = "auto";
  const QUAL = { high: { dpr: 1.5, mul: 1 }, medium: { dpr: 1.25, mul: 0.7 }, low: { dpr: 1, mul: 0.4 } };
  let autoLevel = "high";
  const level = () => P.qual === "auto" ? autoLevel : P.qual;
  const sprites = new Map();
  function sprite(color, glow, bucket) {
    const key = color + "|" + glow + "|" + bucket;
    let s = sprites.get(key);
    if (s) return s;
    const core = 1.2 + bucket * 0.8;
    const half = Math.max(3, Math.ceil(core + glow));
    const size = half * 2;
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, color);
    grad.addColorStop(Math.min(0.5, core / half), color + "d0");
    grad.addColorStop(0.62, color + "3a");
    grad.addColorStop(1, color + "00");
    g.fillStyle = grad; g.fillRect(0, 0, size, size);
    s = { c, half };
    if (sprites.size > 60) sprites.delete(sprites.keys().next().value);
    sprites.set(key, s);
    return s;
  }
  function seedLab() {
    const n = Math.max(60, Math.round(P.count * QUAL[level()].mul));
    lp = new Array(n);
    for (let i = 0; i < n; i++) lp[i] = { a: Math.random() * 6.283, r: Math.pow(Math.random(), 0.6), arm: (Math.random() * 3) | 0, s: 0.4 + Math.random() * 0.8, c: (Math.random() * 4) | 0, b: (Math.random() * 3) | 0 };
  }
  function buildGrid() {
    if (!LW || !LH) return;
    const c = document.createElement("canvas"); c.width = LW; c.height = LH;
    const g = c.getContext("2d");
    g.strokeStyle = "rgba(124,92,255,0.14)"; g.lineWidth = 1;
    for (let x = 0.5; x < LW; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, LH); g.stroke(); }
    for (let y = 0.5; y < LH; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(LW, y); g.stroke(); }
    gridCache = c;
  }
  function sizeAll() {
    if (dust) {
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      W = innerWidth; H = innerHeight;
      dust.width = Math.round(W * dpr); dust.height = Math.round(H * dpr);
      dust.style.width = W + "px"; dust.style.height = H + "px";
      dctx = dust.getContext("2d"); dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(60, Math.floor(W / 24));
      parts = new Array(n);
      for (let i = 0; i < n; i++) parts[i] = { x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.4, s: Math.random() * 0.3 + 0.06, c: DC[(Math.random() * DC.length) | 0], p: Math.random() * 6.283 };
    }
    if (labC) {
      const r = labC.parentElement.getBoundingClientRect();
      LW = Math.max(200, Math.round(r.width)); LH = Math.max(200, Math.round(r.height));
      const dpr = Math.min(devicePixelRatio || 1, QUAL[level()].dpr);
      labC.width = Math.round(LW * dpr); labC.height = Math.round(LH * dpr);
      lctx = labC.getContext("2d"); lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lctx.fillStyle = "#0a0d15"; lctx.fillRect(0, 0, LW, LH);
      buildGrid(); coreKey = ""; seedLab();
    }
    measure();
  }
  function drawLab(t) {
    const pal = PALS[P.pal];
    const glow = Math.round(P.glow * (level() === "low" ? 0.6 : 1) / 2) * 2;
    if (P.trail) { lctx.globalCompositeOperation = "source-over"; lctx.globalAlpha = 1; lctx.fillStyle = "rgba(10,13,21,0.20)"; lctx.fillRect(0, 0, LW, LH); }
    else { lctx.globalCompositeOperation = "source-over"; lctx.globalAlpha = 1; lctx.fillStyle = "#0a0d15"; lctx.fillRect(0, 0, LW, LH); }
    if (P.grid && gridCache) lctx.drawImage(gridCache, 0, 0);
    const cx = LW / 2, cy = LH / 2, R = Math.min(LW, LH) * 0.42 * P.scale;
    const ck = P.pal + "|" + Math.round(R);
    if (ck !== coreKey) { coreKey = ck; coreGrad = lctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, R * 0.5)); coreGrad.addColorStop(0, pal[0] + "44"); coreGrad.addColorStop(1, pal[0] + "00"); }
    lctx.globalCompositeOperation = "lighter";
    lctx.fillStyle = coreGrad;
    lctx.beginPath(); lctx.arc(cx, cy, Math.max(1, R * 0.5), 0, 6.283); lctx.fill();
    const tt = t * 0.001, sp = P.speed, tb = P.turb;
    const sp0 = sprite(pal[0], glow, 0), sp1 = sprite(pal[1], glow, 0), sp2 = sprite(pal[2], glow, 0), sp3 = sprite(pal[3], glow, 0);
    const bank = [sp0, sp1, sp2, sp3];
    const cached = [0, 1, 2].map(b => [sprite(pal[0], glow, b), sprite(pal[1], glow, b), sprite(pal[2], glow, b), sprite(pal[3], glow, b)]);
    void bank;
    for (let i = 0; i < lp.length; i++) {
      const p = lp[i];
      p.a += 0.002 * sp * p.s;
      const wob = Math.sin(tt * 1.3 + p.a * 5) * tb * 0.12;
      const rad = (p.r + wob) * R;
      const ang = p.a + p.arm * 2.094 + (rad / R) * 2.4;
      const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad * 0.86;
      const s = cached[p.b][p.c];
      lctx.globalAlpha = 0.45 + 0.35 * Math.sin(tt * 2 + p.a * 3);
      lctx.drawImage(s.c, x - s.half, y - s.half);
    }
    lctx.globalAlpha = 1; lctx.globalCompositeOperation = "source-over";
  }
  let last = 0, ema = 16.7, fpsT = 0, slowFrames = 0, fastFrames = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = last ? Math.min(100, t - last) : 16.7; last = t;
    if (document.hidden) return;
    ema += (dt - ema) * 0.08;
    if (scrollDirty) { scrollDirty = false; applyScroll(); }
    if (dctx && !reduced) {
      dctx.clearRect(0, 0, W, H);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.y -= p.s; p.x += Math.sin(t * 0.0004 + p.p) * 0.2;
        if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
        dctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 0.0011 + p.p);
        dctx.fillStyle = p.c;
        dctx.beginPath(); dctx.arc(p.x, p.y, p.r, 0, 6.283); dctx.fill();
      }
      dctx.globalAlpha = 1;
    }
    if (lctx && labVisible) {
      drawLab(reduced ? 0 : t);
      if (P.qual === "auto" && !reduced) {
        if (ema > 26) { slowFrames++; fastFrames = 0; } else if (ema < 15) { fastFrames++; slowFrames = 0; } else { slowFrames = 0; fastFrames = 0; }
        if (slowFrames > 45 && autoLevel !== "low") { autoLevel = autoLevel === "high" ? "medium" : "low"; slowFrames = 0; sizeAll(); }
        else if (fastFrames > 240 && autoLevel !== "high") { autoLevel = autoLevel === "low" ? "medium" : "high"; fastFrames = 0; sizeAll(); }
      }
      if (t - fpsT > 500) {
        fpsT = t;
        const tag = $("#labTag");
        if (tag) tag.textContent = Math.round(1000 / ema) + " FPS · " + P.pal + " · " + lp.length + " частиц · " + ({ high: "высокое", medium: "среднее", low: "лёгкое" })[level()];
      }
    }
  }
  if (dust || labC) {
    sizeAll();
    addEventListener("resize", debounce(sizeAll, 160));
    addEventListener("load", measure);
    if (labC && "IntersectionObserver" in window) {
      new IntersectionObserver(es => { labVisible = es[0].isIntersecting; }, { threshold: 0 }).observe(labC.parentElement);
    }
    requestAnimationFrame(loop);
  } else { measure(); requestAnimationFrame(loop); }

  /* ---------- lab controls ---------- */
  const U = { count: $("#cCount"), speed: $("#cSpeed"), glow: $("#cGlow"), turb: $("#cTurb"), scale: $("#cScale"), pal: $("#cPal"), qual: $("#cQual"), trail: $("#cTrail"), grid: $("#cGrid") };
  const O = { count: $("#oCount"), speed: $("#oSpeed"), glow: $("#oGlow"), turb: $("#oTurb"), scale: $("#oScale") };
  const saveLab = debounce(() => store.set("sv_lab", P), 300);
  function paintLab() {
    if (!U.count) return;
    U.count.value = P.count; U.speed.value = P.speed; U.glow.value = P.glow; U.turb.value = P.turb; U.scale.value = P.scale;
    U.pal.value = P.pal; U.qual.value = P.qual; U.trail.checked = P.trail; U.grid.checked = P.grid;
    O.count.textContent = P.count; O.speed.textContent = (+P.speed).toFixed(2); O.glow.textContent = P.glow;
    O.turb.textContent = (+P.turb).toFixed(2); O.scale.textContent = (+P.scale).toFixed(2);
    saveLab();
  }
  let tickT = 0;
  const labTick = () => { const n = performance.now(); if (n - tickT > 110) { tickT = n; Sound.blip(500 + P.speed * 200, "sine", 0.05, 0.035); } };
  if (U.count) {
    U.count.addEventListener("input", () => { P.count = +U.count.value; O.count.textContent = P.count; seedLab(); saveLab(); labTick(); });
    U.speed.addEventListener("input", () => { P.speed = +U.speed.value; O.speed.textContent = P.speed.toFixed(2); saveLab(); labTick(); });
    U.glow.addEventListener("input", () => { P.glow = +U.glow.value; O.glow.textContent = P.glow; saveLab(); labTick(); });
    U.turb.addEventListener("input", () => { P.turb = +U.turb.value; O.turb.textContent = P.turb.toFixed(2); saveLab(); labTick(); });
    U.scale.addEventListener("input", () => { P.scale = +U.scale.value; O.scale.textContent = P.scale.toFixed(2); coreKey = ""; saveLab(); labTick(); });
    U.pal.addEventListener("change", () => { P.pal = U.pal.value; coreKey = ""; saveLab(); Sound.blip(760, "triangle", 0.1, 0.07); });
    U.qual.addEventListener("change", () => { P.qual = U.qual.value; autoLevel = "high"; sizeAll(); saveLab(); Sound.blip(680, "triangle", 0.1, 0.07); });
    U.trail.addEventListener("change", () => { P.trail = U.trail.checked; saveLab(); Sound.blip(P.trail ? 820 : 420, "sine", 0.08, 0.06); });
    U.grid.addEventListener("change", () => { P.grid = U.grid.checked; saveLab(); Sound.blip(P.grid ? 900 : 460, "sine", 0.08, 0.06); });
    $("#labReset").addEventListener("click", () => { P = Object.assign({}, DEF); autoLevel = "high"; sizeAll(); paintLab(); Sound.blip(520, "sine", 0.12, 0.08); toast("Вселенная сброшена к базовой"); });
    $("#labRand").addEventListener("click", () => {
      P.count = 200 + 50 * ((Math.random() * 44) | 0);
      P.speed = +(Math.random() * 3).toFixed(2);
      P.glow = 2 * ((Math.random() * 14) | 0);
      P.turb = +(Math.random() * 2).toFixed(2);
      P.scale = +(0.4 + Math.random() * 1.6).toFixed(2);
      P.pal = Object.keys(PALS)[(Math.random() * 4) | 0];
      coreKey = ""; seedLab(); paintLab(); Sound.chord(); toast("Случайная вселенная создана 🎲");
    });
    $("#labExport").addEventListener("click", () => {
      if (!labC) return;
      try { const a = document.createElement("a"); a.download = "sviver-cosmos.png"; a.href = labC.toDataURL("image/png"); a.click(); Sound.blip(980, "square", 0.1, 0.07); toast("Кадр вселенной сохранён 📸"); }
      catch (e) { toast("Браузер не отдал кадр 😔"); }
    });
    paintLab();
  }

  /* ---------- hero typing ---------- */
  const heroTerm = $("#heroTerm");
  if (heroTerm) {
    const lines = [{ t: "$ nasm -f bin Boot.asm -o Boot.bin", c: "t-dim" }, { t: "$ qemu-system-x86_64 -fda disk.img", c: "t-dim" }, { t: "SVIVER OS", c: "t-out" }, { t: "Glitch Dragon is alive!", c: "" }];
    if (reduced) heroTerm.textContent = lines.map(l => l.t).join("\n");
    else {
      const spans = lines.map(l => { const s = document.createElement("span"); s.className = l.c; heroTerm.appendChild(s); heroTerm.appendChild(document.createTextNode("\n")); return s; });
      let li = 0, ci = 0;
      (function type() {
        if (li >= lines.length) return;
        const L = lines[li];
        spans[li].textContent = L.t.slice(0, ++ci);
        if (ci < L.t.length) setTimeout(type, 26);
        else { li++; ci = 0; setTimeout(type, 380); }
      })();
    }
  }

  /* ---------- Glitch Dragon interpreter ---------- */
  const VOID = Symbol("void");
  const srcEl = $("#src"), outEl = $("#out"), runBtn = $("#runBtn"), clrBtn = $("#clrBtn");
  const PRESETS = {
    hello: 'import Glitch_Dragon_1_0_0\nShow("Glitch Dragon is alive!");\nexit',
    vars: 'Num A = 5;\nNum B = 3;\nShow(A * B);\nA++;\nShow(A);\nTxt Name = "Foxyash";\nShow(Name);',
    func: 'Func Counter {\n  Num X = 5;\n  X++;\n  Show(X);\n  X--;\n  Show(X);\n  Num Y = X ** 2;\n  Show(Y);\n};\nShow(Counter.Func);\nexit',
    loop: 'Num I = 3;\nFasteft(I > 0) {\n  Show(I);\n  I--;\n};\nif (I == 0) {\n  Show("Liftoff!");\n} else {\n  Show("Error!");\n};\nexit',
    cont: 'Cont Rig {\n  Txt Gpu = "RTX Dragon";\n  Num Ram = 32;\n};\nShow(Rig.Gpu);\nShow(Rig.Ram);\nexit',
    input: 'Txt Name = Input("Enter your name: ");\nShow("Hello, ");\nShow(Name);\nexit'
  };
  function sinkFactory(el) { return (msg, cls) => { if (!el) return; const d = document.createElement("div"); d.className = cls || "o"; d.textContent = msg; el.appendChild(d); el.scrollTop = el.scrollHeight; }; }
  function fmt(v) {
    if (v === VOID) return "";
    if (typeof v === "boolean") return v ? "True" : "False";
    if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(6)));
    if (v && v.__time) return v.h + ":" + String(v.m).padStart(2, "0") + " " + String(v.d).padStart(2, "0") + "." + String(v.mo).padStart(2, "0") + "." + v.y;
    return String(v);
  }
  function tokenize(s) {
    const re = /\s+|"(?:[^"\\]|\\.)*"|\(\s*\d{1,2}:\d{2}\s*;\s*\d{2}\.\d{2}\.\d{4}\s*\)|\d+(?:\.\d+)?|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|\*\*|\/\/|\+\+|--|==|!=|<=|>=|&&|\|\||[+\-*/<>(),]/y;
    const t = []; let m;
    while ((m = re.exec(s)) !== null) {
      const v = m[0];
      if (/^\s+$/.test(v)) continue;
      if (v[0] === '"') t.push({ t: "str", v: v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\") });
      else if (v[0] === "(") { const mm = v.match(/(\d{1,2}):(\d{2})\s*;\s*(\d{2})\.(\d{2})\.(\d{4})/); t.push({ t: "time", v: { __time: true, h: +mm[1], m: +mm[2], d: +mm[3], mo: +mm[4], y: +mm[5] } }); }
      else if (/^\d/.test(v)) t.push({ t: "num", v: parseFloat(v) });
      else if (/^[A-Za-z_]/.test(v)) { if (v === "True" || v === "False") t.push({ t: "bool", v: v === "True" }); else if (v === "void") t.push({ t: "void" }); else t.push({ t: "var", v }); }
      else t.push({ t: v });
    }
    return t;
  }
  const BP = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, ">": 4, "<=": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "//": 6, "**": 7 };
  function parseExpr(tk) {
    let i = 0;
    function prim() { const t = tk[i++]; if (!t) throw "неожиданный конец выражения"; if (t.t === "num" || t.t === "str" || t.t === "bool" || t.t === "time" || t.t === "void") return { k: t.t, v: t.v }; if (t.t === "var") return { k: "var", v: t.v }; if (t.t === "(") { const e = expr(0); if (!tk[i] || tk[i].t !== ")") throw "ожидалась )"; i++; return e; } if (t.t === "-") return { k: "un", a: prim() }; throw "не понял токен: " + (t.v || t.t); }
    function expr(min) { let l = prim(); while (tk[i] && BP[tk[i].t] !== undefined && BP[tk[i].t] >= min) { const op = tk[i++].t; const r = expr(op === "**" ? BP[op] : BP[op] + 1); l = { k: "bin", op, a: l, b: r }; } return l; }
    const a = expr(0); if (i < tk.length) throw "лишние токены в выражении"; return a;
  }
  const truthy = v => v === VOID ? false : (typeof v === "string" ? v.length > 0 : !!v);
  function stripComment(line) { let q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"' && line[i - 1] !== "\\") q = !q; if (!q && c === "\\" && line[i + 1] === "\\") return line.slice(0, i); } return line; }
  const EXIT = { exit: true };
  function blockAt(lines, start) {
    let depth = 1, j = start + 1;
    while (j < lines.length && depth > 0) {
      const l = lines[j];
      for (const ch of l) { if (ch === "{") depth++; else if (ch === "}") { depth--; if (depth === 0) break; } }
      if (depth > 0) j++;
    }
    return { body: lines.slice(start + 1, j), close: (lines[j] || "};").trim(), next: j + 1 };
  }
  function makeInterp(sink, ask) {
    const env = {}; let lastCont = null;
    async function evalAst(n) {
      switch (n.k) {
        case "num": case "str": case "bool": case "time": return n.v;
        case "void": return VOID;
        case "un": return -await evalAst(n.a);
        case "var": {
          const ps = n.v.split(".");
          if (ps.length === 2 && ps[1] === "Func") { const f = env[ps[0]]; if (!f || !f.__func) throw "неизвестная функция: " + ps[0]; await run(f.body); return VOID; }
          if (ps.length === 2) {
            const c = env[ps[0]];
            if (c && c.__cont) { if (!(ps[1] in c.fields)) throw "нет поля " + ps[1] + " в " + ps[0]; return c.fields[ps[1]]; }
            if (ps[0] === "Cont" && lastCont && ps[1] in lastCont) return lastCont[ps[1]];
            throw "неизвестный контейнер: " + ps[0];
          }
          if (!(n.v in env)) throw "неизвестная переменная: " + n.v;
          return env[n.v];
        }
        case "bin": {
          const a = await evalAst(n.a), b = await evalAst(n.b);
          switch (n.op) {
            case "+": return (typeof a === "string" || typeof b === "string") ? fmt(a) + fmt(b) : a + b;
            case "-": return a - b; case "*": return a * b;
            case "/": if (b === 0) throw "деление на ноль"; return a / b;
            case "//": if (b === 0) throw "деление на ноль"; return a % b;
            case "**": return Math.pow(a, b);
            case "==": return a === b; case "!=": return a !== b;
            case "<": return a < b; case ">": return a > b; case "<=": return a <= b; case ">=": return a >= b;
            case "&&": return truthy(a) && truthy(b); case "||": return truthy(a) || truthy(b);
          }
        }
      }
      throw "неизвестный узел";
    }
    const evalStr = s => evalAst(parseExpr(tokenize(s)));
    async function execLine(raw) {
      const line = stripComment(raw).trim(); if (!line) return; let m;
      if ((m = line.match(/^import\s+([A-Za-z_]\w*)/))) { sink("→ библиотека " + m[1] + " подключена", "i"); return; }
      if (/^exit\b/.test(line)) throw EXIT;
      if ((m = line.match(/^Show\s*\((.*)\)\s*;?\s*$/))) { const v = await evalStr(m[1]); if (v !== VOID) sink(fmt(v), "o"); return; }
      if ((m = line.match(/^([A-Za-z_]\w*)\.Func\s*;?\s*$/))) { const f = env[m[1]]; if (!f || !f.__func) throw "неизвестная функция: " + m[1]; await run(f.body); return; }
      if ((m = line.match(/^(Num|Pronum|Txt|Bul|Time)\s+([A-Za-z_]\w*)\s*=\s*Input\s*\((.*)\)\s*;?\s*$/))) { env[m[2]] = await ask(fmt(await evalStr(m[3]))); return; }
      if ((m = line.match(/^(Num|Pronum|Txt|Bul|Time)\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s*;?\s*$/))) { env[m[2]] = await evalStr(m[3]); return; }
      if ((m = line.match(/^([A-Za-z_]\w*)\s*(\+\+|--)\s*;?\s*$/))) { if (!(m[1] in env)) throw "неизвестная переменная: " + m[1]; env[m[1]] += m[2] === "++" ? 1 : -1; return; }
      if ((m = line.match(/^([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*=\s*Input\s*\((.*)\)\s*;?\s*$/))) { const v = await ask(fmt(await evalStr(m[2]))); const ps = m[1].split("."); if (ps.length === 2) { const c = env[ps[0]]; if (!c || !c.__cont) throw "неизвестный контейнер: " + ps[0]; c.fields[ps[1]] = v; } else env[m[1]] = v; return; }
      if ((m = line.match(/^([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*=\s*(.+?)\s*;?\s*$/))) { const v = await evalStr(m[2]); const ps = m[1].split("."); if (ps.length === 2) { const c = env[ps[0]]; if (!c || !c.__cont) throw "неизвестный контейнер: " + ps[0]; c.fields[ps[1]] = v; } else env[m[1]] = v; return; }
      throw "не понял строку: " + line;
    }
    async function run(lines) {
      let i = 0;
      while (i < lines.length) {
        const line = stripComment(lines[i]).trim();
        if (!line) { i++; continue; }
        let m;
        if ((m = line.match(/^Func\s+([A-Za-z_]\w*)\s*\{\s*$/))) { const b = blockAt(lines, i); env[m[1]] = { __func: true, body: b.body }; i = b.next; continue; }
        if ((m = line.match(/^Cont\s+([A-Za-z_]\w*)\s*\{\s*$/))) {
          const b = blockAt(lines, i); const sub = makeInterp(sink, ask);
          await sub.run(b.body);
          env[m[1]] = { __cont: true, fields: sub.env }; lastCont = sub.env; i = b.next; continue;
        }
        if ((m = line.match(/^Fasteft\s*\((.*)\)\s*\{\s*$/))) {
          const b = blockAt(lines, i); let g = 0;
          while (truthy(await evalStr(m[1]))) { if (++g > 500) { sink("лимит итераций Fasteft (500)", "w"); break; } await run(b.body); }
          i = b.next; continue;
        }
        if ((m = line.match(/^if\s*\((.*)\)\s*\{\s*$/))) {
          const branches = []; let open = i, cond = m[1];
          while (true) {
            const b = blockAt(lines, open);
            branches.push({ cond, body: b.body });
            const em = b.close.match(/^}\s*else\s+if\s*\((.*)\)\s*\{$/);
            if (em) { cond = em[1]; open = b.next - 1; continue; }
            if (/^}\s*else\s*\{$/.test(b.close)) { const b2 = blockAt(lines, b.next - 1); branches.push({ cond: null, body: b2.body }); i = b2.next; break; }
            i = b.next; break;
          }
          for (const br of branches) { if (br.cond === null || truthy(await evalStr(br.cond))) { await run(br.body); break; } }
          continue;
        }
        await execLine(lines[i]); i++;
      }
    }
    return { run, env };
  }
  function askProvider(prompt) {
    return new Promise(res => {
      if (!outEl) { res(""); return; }
      const row = document.createElement("div"); row.className = "in-line";
      const lab = document.createElement("span"); lab.className = "i"; lab.textContent = prompt || "Input:";
      const inp = document.createElement("input"); inp.setAttribute("aria-label", prompt || "Input");
      const btn = document.createElement("button"); btn.className = "mini"; btn.textContent = "OK";
      const done = () => { const v = inp.value; row.remove(); sinkFactory(outEl)("> " + v, "sys"); res(v); };
      btn.addEventListener("click", done);
      inp.addEventListener("keydown", e => { if (e.key === "Enter") done(); });
      row.append(lab, inp, btn); outEl.appendChild(row); outEl.scrollTop = outEl.scrollHeight; inp.focus();
    });
  }
  async function runProgram(src, sink, ask) {
    const it = makeInterp(sink, ask || askProvider);
    try { await it.run(src.split(/\r?\n/)); sink("— программа завершена —", "sys"); }
    catch (e) { if (e === EXIT) sink("exit: программа остановлена", "sys"); else sink("ошибка: " + (e.message || e), "e"); }
  }
  if (runBtn && srcEl) runBtn.addEventListener("click", async () => {
    runBtn.disabled = true;
    const s = sinkFactory(outEl); s("$ gdvm run Polygon.gld", "sys"); Sound.blip(980, "square", 0.09, 0.06);
    await runProgram(srcEl.value, s);
    Sound.chord(); runBtn.disabled = false;
  });
  if (clrBtn && outEl) clrBtn.addEventListener("click", () => { outEl.innerHTML = ""; Sound.blip(420, "sine", 0.08, 0.05); });
  $$("[data-preset]").forEach(b => b.addEventListener("click", () => { if (srcEl) srcEl.value = PRESETS[b.dataset.preset] || ""; Sound.blip(760, "sine", 0.08, 0.06); toast("Пример загружен: " + b.textContent); }));
  if (outEl) sinkFactory(outEl)("GDVM 0.2 готова. Нажми «Запустить».", "sys");

  /* ---------- tasks ---------- */
  const TASKS = [
    { id: 1, title: "Визитка инженера", src: 'import Glitch_Dragon_1_0_0\nTxt Name = "Foxyash";\nNum Age = 15;\nPronum Pi = 3.14;\nBul Engineer = True;\nShow(Name);\nShow(Age);\nShow(Pi);\nShow(Engineer);\nShow("Glitch Dragon is alive!");\nexit', expect: ["Foxyash", "15", "3.14", "True", "Glitch Dragon is alive!"] },
    { id: 2, title: "Арифметика дракона", src: 'import Glitch_Dragon_1_0_0\nNum X = 5;\nX++;\nShow(X);\nX--;\nShow(X);\nNum Y = X ** 2;\nShow(Y);\nBul Check = Y > 20;\nShow(Check);\nexit', expect: ["6", "5", "25", "True"] },
    { id: 3, title: "Обратный отсчёт", src: 'import Glitch_Dragon_1_0_0\nNum I = 3;\nFasteft(I > 0) {\n  Show(I);\n  I--;\n};\nif (I == 0) {\n  Show("Liftoff!");\n} else {\n  Show("Error!");\n};\nexit', expect: ["3", "2", "1", "Liftoff!"] }
  ];
  const grid = $("#taskGrid"), solvedCount = $("#solvedCount");
  let solved = store.get("sv_solved", []);
  function paintTasks() {
    if (!grid) return;
    grid.innerHTML = "";
    TASKS.forEach(t => {
      const done = solved.indexOf(t.id) >= 0;
      const card = document.createElement("div"); card.className = "task" + (done ? " solved" : "");
      const h = document.createElement("h4"); h.textContent = "Задача " + t.id + " · " + t.title;
      const badge = document.createElement("span"); badge.className = "badge"; badge.textContent = done ? "ЗАСЧИТАНО" : "ОЖИДАЕТ";
      const pre = document.createElement("pre"); pre.textContent = t.expect.join("\n");
      const act = document.createElement("div"); act.className = "t-act";
      const load = document.createElement("button"); load.className = "mini"; load.textContent = "В редактор";
      load.addEventListener("click", () => { if (srcEl) { srcEl.value = t.src; srcEl.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" }); } Sound.blip(760, "sine", 0.08, 0.06); toast("Задача " + t.id + " загружена в редактор"); });
      const check = document.createElement("button"); check.className = "mini"; check.textContent = "Проверить";
      check.addEventListener("click", async () => {
        check.disabled = true;
        const lines = [];
        await runProgram(srcEl ? srcEl.value : t.src, (m, c) => { if (c === "o") lines.push(m); }, async () => "");
        const ok = lines.length === t.expect.length && lines.every((l, i) => l === t.expect[i]);
        if (ok) { if (solved.indexOf(t.id) < 0) { solved.push(t.id); store.set("sv_solved", solved); } Sound.chord(); toast("Задача " + t.id + " засчитана! 🏆"); }
        else { Sound.blip(220, "sawtooth", 0.16, 0.08); toast("Вывод не совпал. Ожидалось:\n" + t.expect.join(" / ")); }
        paintTasks();
      });
      act.append(load, check); card.append(h, badge, pre, act); grid.appendChild(card);
    });
    if (solvedCount) solvedCount.textContent = solved.length;
  }
  paintTasks();

  /* ---------- join + apps ---------- */
  const form = $("#joinForm"), countEl = $("#appCount"), appsList = $("#appsList");
  const getApps = () => store.get("sv_apps", []);
  function paintApps() {
    const apps = getApps();
    if (countEl) countEl.textContent = apps.length;
    if (!appsList) return;
    appsList.innerHTML = "";
    if (!apps.length) { const e = document.createElement("div"); e.className = "apps-empty"; e.textContent = "Пока пусто. Стань первым, кто постучится в штаб."; appsList.appendChild(e); return; }
    apps.forEach((a, idx) => {
      const row = document.createElement("div"); row.className = "app";
      const body = document.createElement("div"); body.className = "a-body";
      const b = document.createElement("b"); b.textContent = a.name;
      const role = document.createElement("span"); role.className = "a-role"; role.textContent = a.role;
      const p = document.createElement("p"); p.textContent = a.msg;
      body.append(b, role, p);
      const del = document.createElement("button"); del.className = "mini a-del"; del.textContent = "Убрать";
      del.addEventListener("click", () => {
        const cur = getApps(); const removed = cur.splice(idx, 1)[0]; store.set("sv_apps", cur); paintApps();
        Sound.blip(300, "sine", 0.1, 0.07);
        toast("Заявка убрана", () => { const c2 = getApps(); c2.splice(idx, 0, removed); store.set("sv_apps", c2); paintApps(); toast("Заявка возвращена 💚"); });
      });
      row.append(body, del); appsList.appendChild(row);
    });
  }
  paintApps();
  if (form) form.addEventListener("submit", e => {
    e.preventDefault();
    const name = $("#fName").value.trim(), role = $("#fRole").value, msg = $("#fMsg").value.trim();
    const err = $("#formErr"), ok = $("#joinOk");
    let problem = "";
    if (name.length < 2) problem = "Имя должно быть не короче 2 символов.";
    else if (!role) problem = "Выбери роль — нам важно, кем ты горишь.";
    else if (msg.length < 10) problem = "Расскажи чуть больше: минимум 10 символов.";
    if (problem) { err.textContent = problem; Sound.blip(220, "sawtooth", 0.16, 0.08); return; }
    err.textContent = "";
    const apps = getApps(); apps.push({ name, role, msg, at: Date.now() }); store.set("sv_apps", apps);
    paintApps(); ok.hidden = false; form.querySelector("button[type=submit]").disabled = true;
    Sound.chord(); toast("Заявка принята! Добро пожаловать, " + name + " 💚");
  });
})();