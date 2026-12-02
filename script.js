(() => {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ============ Contagem regressiva (16/12/2026, 00:00 em Brasília) ============ */
  const target = Date.UTC(2026, 11, 16, 3, 0, 0);
  const cd = {};
  document.querySelectorAll('[data-cd]').forEach(el => { cd[el.dataset.cd] = el; });
  const countBox = document.querySelector('.count');
  const liveBox = document.querySelector('.live');
  const pad = n => String(n).padStart(2, '0');

  function tick() {
    let ms = target - Date.now();
    if (ms <= 0) {
      if (countBox) countBox.hidden = true;
      if (liveBox) liveBox.hidden = false;
      return false;
    }
    const s = Math.floor(ms / 1000);
    if (cd.d) cd.d.textContent = pad(Math.floor(s / 86400));
    if (cd.h) cd.h.textContent = pad(Math.floor(s % 86400 / 3600));
    if (cd.m) cd.m.textContent = pad(Math.floor(s % 3600 / 60));
    if (cd.s) cd.s.textContent = pad(s % 60);
    return true;
  }
  if (tick()) {
    const id = setInterval(() => { if (!tick()) clearInterval(id); }, 1000);
  }

  /* ============ Título: letras entram em sequência ============ */
  const word = document.querySelector('.title .word');
  if (word && !reduce) {
    const text = word.textContent.trim();
    word.setAttribute('aria-label', text);
    word.textContent = '';
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'l';
      s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i);
      s.textContent = ch;
      word.appendChild(s);
    });
  }

  /* ============ Cor de poder da seção em foco + menu ============ */
  const links = [...document.querySelectorAll('[data-link]')];
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      if (el.dataset.accent) {
        const c = getComputedStyle(el).getPropertyValue('--c').trim();
        if (c) document.body.style.setProperty('--accent', c);
      }
      if (el.dataset.nav) {
        links.forEach(a => a.classList.toggle('on', a.dataset.link === el.dataset.nav));
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('[data-accent], [data-nav]').forEach(el => spy.observe(el));

  /* ============ Efeitos em canvas ============ */
  function fade(ctx, w, h, a) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + a + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
  }

  // raio com ramificações por deslocamento do ponto médio
  function makeBolt(x1, y1, x2, y2, spread, depth, out) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const segs = Math.max(6, Math.floor(len / 22));
    const nx = -(y2 - y1) / (len || 1), ny = (x2 - x1) / (len || 1);
    const pts = [[x1, y1]];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const off = rand(-1, 1) * spread * (1 - Math.abs(.5 - t) * .5);
      pts.push([x1 + (x2 - x1) * t + nx * off, y1 + (y2 - y1) * t + ny * off]);
    }
    pts.push([x2, y2]);
    out.push({ pts, w: depth === 0 ? 1 : depth === 1 ? .55 : .35 });
    if (depth < 2) {
      const n = depth === 0 ? 3 : 1;
      for (let k = 0; k < n; k++) {
        const p = pts[Math.floor(rand(2, pts.length - 2))];
        const ang = Math.atan2(y2 - y1, x2 - x1) + rand(-.9, .9);
        const l = len * rand(.15, .3);
        makeBolt(p[0], p[1], p[0] + Math.cos(ang) * l, p[1] + Math.sin(ang) * l, spread * .6, depth + 1, out);
      }
    }
  }

  function strokePts(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  function engine(canvas, build, warmFrames) {
    const ctx = canvas.getContext('2d');
    const host = canvas.closest('[data-host]') || canvas.closest('section') || canvas.parentElement;
    const ptr = { x: 0, y: 0, on: false };
    let w = 0, h = 0, obj = null, raf = 0, last = 0, t = 0, visible = false;

    function resize() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      obj = build({ ctx, w, h, ptr });
      t = 0;
      if (reduce) {
        for (let i = 0; i < (warmFrames || 14); i++) { t += .03; obj.frame(.03, t); }
      }
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, .05);
      last = now; t += dt;
      obj.frame(dt, t);
    }

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(es => {
      visible = es[0].isIntersecting;
      if (reduce) return;
      if (visible && !raf && obj) { last = performance.now(); raf = requestAnimationFrame(loop); }
      if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; }
    }, { rootMargin: '80px' }).observe(canvas);

    host.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true;
    });
    host.addEventListener('pointerleave', () => { ptr.on = false; });
    host.addEventListener('pointerdown', e => {
      if (e.target.closest('a, button, label, input')) return;
      const r = canvas.getBoundingClientRect();
      if (obj && obj.hit) obj.hit(e.clientX - r.left, e.clientY - r.top);
    });
    resize();
  }

  /* --- Doom: energia arcana em órbita --- */
  engine(document.querySelector('#doom .fx'), ({ ctx, w, h }) => {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .46;
    const ps = Array.from({ length: 110 }, () => ({ a: rand(0, TAU), r: rand(R * .25, R), s: rand(.2, .9), z: rand(.8, 2.4), ph: rand(0, TAU) }));
    let arcs = [], next = 0.4;
    return {
      frame(dt, t) {
        fade(ctx, w, h, .16);
        ps.forEach(p => {
          p.a += p.s * dt * (R / p.r) * .6;
          const rr = p.r + Math.sin(t * 1.3 + p.ph) * 5;
          const x = cx + Math.cos(p.a) * rr, y = cy + Math.sin(p.a) * rr;
          ctx.fillStyle = 'rgba(120,255,190,' + (.35 + .4 * Math.sin(t * 2 + p.ph) ** 2) + ')';
          ctx.beginPath(); ctx.arc(x, y, p.z, 0, TAU); ctx.fill();
        });
        next -= dt;
        if (next <= 0) {
          next = rand(.7, 1.6);
          const a1 = rand(0, TAU), a2 = a1 + rand(1.2, 2.6), r = R * .98;
          const pts = [];
          makeBolt(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cx + Math.cos(a2) * r, cy + Math.sin(a2) * r, 22, 1, pts);
          arcs.push({ pts, born: t });
        }
        arcs = arcs.filter(a => t - a.born < .4);
        arcs.forEach(a => {
          const al = 1 - (t - a.born) / .4;
          a.pts.forEach(b => {
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(61,220,151,' + al * .25 + ')'; ctx.lineWidth = 7 * b.w; strokePts(ctx, b.pts);
            ctx.strokeStyle = 'rgba(190,255,225,' + al * .9 + ')'; ctx.lineWidth = 1.6 * b.w; strokePts(ctx, b.pts);
          });
        });
      }
    };
  }, 70);

  /* --- Thor: raios --- */
  engine(document.querySelector('#thor .fx'), ({ ctx, w, h }) => {
    let bolts = [], flash = 0, next = 1.2, clock = 0;
    function strike(x, y, t) {
      const pts = [];
      makeBolt(x + rand(-60, 60), -10, x, y, Math.max(30, h * .07), 0, pts);
      bolts.push({ pts, born: t });
      flash = 1;
    }
    strike(w * .72, h * .78, 0);
    return {
      hit(x, y) { strike(x, y, clock); },
      frame(dt, t) {
        clock = t;
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        next -= dt;
        if (next <= 0) { next = rand(1.6, 3.2); strike(rand(w * .35, w * .95), rand(h * .55, h * .95), t); }
        if (flash > 0) {
          ctx.fillStyle = 'rgba(150,200,255,' + flash * .1 + ')';
          ctx.fillRect(0, 0, w, h);
          flash = Math.max(0, flash - dt * 2.4);
        }
        bolts = bolts.filter(b => t - b.born < .6);
        bolts.forEach(b => {
          const flick = Math.random() > .86 ? .5 : 1;
          const al = (1 - (t - b.born) / .6) * flick;
          ctx.lineJoin = 'round'; ctx.lineCap = 'round';
          b.pts.forEach(s => {
            ctx.strokeStyle = 'rgba(111,183,255,' + al * .14 + ')'; ctx.lineWidth = 16 * s.w; strokePts(ctx, s.pts);
            ctx.strokeStyle = 'rgba(140,200,255,' + al * .4 + ')'; ctx.lineWidth = 6 * s.w; strokePts(ctx, s.pts);
            ctx.strokeStyle = 'rgba(255,255,255,' + al + ')'; ctx.lineWidth = 2 * s.w; strokePts(ctx, s.pts);
          });
        });
      }
    };
  }, 8);

  /* --- Ciclope: raio óptico que segue o cursor --- */
  engine(document.querySelector('#ciclope .fx'), ({ ctx, w, h, ptr }) => {
    const ox = 0, oy = h * .58;
    let sparks = [];
    return {
      frame(dt, t) {
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        let ix, iy;
        if (ptr.on) { ix = Math.max(ptr.x, 80); iy = ptr.y; }
        else { ix = w * .92; iy = h * (.58 + .22 * Math.sin(t * .8)); }
        const fl = 1 + .08 * Math.sin(t * 38);
        ctx.lineCap = 'round';
        [[46, .07], [22, .16], [9, .5]].forEach(([lw, a]) => {
          ctx.strokeStyle = 'rgba(255,61,74,' + a + ')'; ctx.lineWidth = lw * fl;
          ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ix, iy); ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(255,225,225,.95)'; ctx.lineWidth = 3 * fl;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ix, iy); ctx.stroke();

        let g = ctx.createRadialGradient(ix, iy, 0, ix, iy, 110);
        g.addColorStop(0, 'rgba(255,120,110,.55)'); g.addColorStop(1, 'rgba(255,61,74,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ix, iy, 110, 0, TAU); ctx.fill();
        g = ctx.createRadialGradient(ox, oy, 0, ox, oy, 70);
        g.addColorStop(0, 'rgba(255,120,110,.5)'); g.addColorStop(1, 'rgba(255,61,74,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, 70, 0, TAU); ctx.fill();

        const back = Math.atan2(oy - iy, ox - ix);
        for (let i = 0; i < 3; i++) {
          const a = back + rand(-1.2, 1.2), v = rand(120, 420);
          sparks.push({ x: ix, y: iy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: rand(.3, .8), age: 0 });
        }
        sparks = sparks.filter(s => (s.age += dt) < s.life);
        sparks.forEach(s => {
          s.vy += 700 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
          const al = 1 - s.age / s.life;
          ctx.strokeStyle = 'rgba(255,170,150,' + al + ')'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * .03, s.y - s.vy * .03); ctx.stroke();
        });
      }
    };
  }, 10);

  /* --- Capitão América: ondas de impacto e linhas de velocidade --- */
  engine(document.querySelector('#capitao .fx'), ({ ctx, w, h }) => {
    const maxR = Math.max(w, h) * .6;
    let rings = [{ x: w * .74, y: h * .5, born: -.5 }], next = 1.2, clock = 0;
    const streaks = Array.from({ length: 16 }, () => ({
      x: rand(0, w), y: rand(0, h), len: rand(60, 200), sp: rand(120, 360), red: Math.random() > .75, a: rand(.12, .4)
    }));
    return {
      hit(x, y) { rings.push({ x, y, born: clock }); },
      frame(dt, t) {
        clock = t;
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        streaks.forEach(s => {
          s.x += s.sp * dt; if (s.x - s.len > w) { s.x = -20; s.y = rand(0, h); }
          ctx.strokeStyle = s.red ? 'rgba(255,70,80,' + s.a + ')' : 'rgba(130,165,255,' + s.a + ')';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.len, s.y + s.len * .18); ctx.stroke();
        });
        next -= dt;
        if (next <= 0) { next = rand(1.4, 2.2); rings.push({ x: w * rand(.62, .86), y: h * rand(.35, .65), born: t }); }
        rings = rings.filter(r => t - r.born < 1.8);
        rings.forEach(r => {
          const k = Math.max(0, (t - r.born) / 1.8), e = 1 - (1 - k) ** 3, rad = e * maxR, al = 1 - k;
          ctx.strokeStyle = 'rgba(91,135,255,' + al * .7 + ')'; ctx.lineWidth = 14 * al + 2;
          ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,' + al * .9 + ')'; ctx.lineWidth = 3 * al + .5;
          ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
        });
      }
    };
  }, 10);

  /* ============ Efeitos de clique (canvas fixo na tela) ============ */
  const bc = document.getElementById("burst");
  const bx = bc ? bc.getContext("2d") : null;
  let parts = [], acts = [], bRaf = 0, bLast = 0, bw = 0, bh = 0;

  function bSize() {
    if (!bc) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bw = window.innerWidth; bh = window.innerHeight;
    bc.width = Math.round(bw * dpr); bc.height = Math.round(bh * dpr);
    bx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", bSize);
  bSize();

  function P(o) {
    parts.push(Object.assign({ age: 0, life: .8, vx: 0, vy: 0, g: 0, s: 3, mode: "dot", col: "#fff", add: true, rot: 0, vr: 0, drag: 0, shrink: 0 }, o));
  }
  function A(life, draw) { acts.push({ age: 0, life, draw }); }
  function ringFx(x, y, r0, r1, col, life, lw) {
    A(life, (g, k) => {
      const e = 1 - Math.pow(1 - k, 3);
      g.globalAlpha = 1 - k; g.strokeStyle = col; g.lineWidth = lw * (1 - k) + 1;
      g.beginPath(); g.arc(x, y, Math.max(.5, r0 + (r1 - r0) * e), 0, TAU); g.stroke();
      g.globalAlpha = 1;
    });
  }
  function bKick() { if (bx && !bRaf) { bLast = performance.now(); bRaf = requestAnimationFrame(bLoop); } }

  function bLoop(now) {
    const dt = Math.min((now - bLast) / 1000, .05); bLast = now;
    bx.clearRect(0, 0, bw, bh);
    acts = acts.filter(a => (a.age += dt) < a.life);
    acts.forEach(a => {
      bx.globalCompositeOperation = "lighter"; bx.lineCap = "round"; bx.lineJoin = "round";
      a.draw(bx, a.age / a.life, a.age);
    });
    parts = parts.filter(p => (p.age += dt) < p.life);
    parts.forEach(p => {
      p.vy += p.g * dt;
      if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const k = p.age / p.life, s = p.s * (p.shrink ? 1 - k : 1);
      bx.globalCompositeOperation = p.add ? "lighter" : "source-over";
      bx.globalAlpha = 1 - k; bx.fillStyle = p.col; bx.strokeStyle = p.col;
      if (p.mode === "dot") { bx.beginPath(); bx.arc(p.x, p.y, Math.max(.2, s), 0, TAU); bx.fill(); }
      else if (p.mode === "line") { bx.lineWidth = Math.max(.6, s * .5); bx.beginPath(); bx.moveTo(p.x, p.y); bx.lineTo(p.x - p.vx * .05, p.y - p.vy * .05); bx.stroke(); }
      else { bx.save(); bx.translate(p.x, p.y); bx.rotate(p.rot); bx.fillRect(-s, -s * 1.4, s * 2, s * 2.8); bx.restore(); }
      bx.globalAlpha = 1;
    });
    if (parts.length || acts.length) bRaf = requestAnimationFrame(bLoop);
    else { bRaf = 0; bx.clearRect(0, 0, bw, bh); }
  }

  function burst(kind, x, y, col) {
    if (reduce || !bx) return;
    const radial = (n, sp, o) => {
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), v = rand(sp * .4, sp);
        P(Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(.5, 1), s: rand(1.5, 3.5), col, drag: 2.2 }, o));
      }
    };
    switch (kind) {
      case "bolt": {
        const pts = [];
        makeBolt(x + rand(-50, 50), -10, x, y, Math.max(30, y * .07), 0, pts);
        A(.6, (g, k) => {
          const al = (1 - k) * (Math.random() > .85 ? .5 : 1);
          pts.forEach(s => {
            g.strokeStyle = "rgba(111,183,255," + al * .2 + ")"; g.lineWidth = 14 * s.w; strokePts(g, s.pts);
            g.strokeStyle = "rgba(255,255,255," + al + ")"; g.lineWidth = 2.2 * s.w; strokePts(g, s.pts);
          });
        });
        radial(18, 300, { col: "#bfe0ff" });
        break;
      }
      case "beam":
        A(.6, (g, k) => {
          const al = 1 - k;
          g.strokeStyle = "rgba(255,61,74," + al * .25 + ")"; g.lineWidth = 36;
          g.beginPath(); g.moveTo(x, y); g.lineTo(bw + 40, y); g.stroke();
          g.strokeStyle = "rgba(255,230,230," + al + ")"; g.lineWidth = 4; g.stroke();
        });
        radial(14, 260, { col: "#ff8a8a" });
        break;
      case "flame":
        for (let i = 0; i < 46; i++) P({ x: x + rand(-14, 14), y: y + rand(-6, 6), vx: rand(-40, 40), vy: rand(-260, -80), g: -120, life: rand(.5, 1.1), s: rand(3, 7), shrink: 1, col: Math.random() > .5 ? "#ff7a1a" : "#ffd23d" });
        break;
      case "shock": ringFx(x, y, 6, 150, "#ffffff", .6, 8); ringFx(x, y, 6, 110, col, .8, 12); radial(10, 220, {}); break;
      case "ring": for (let i = 0; i < 3; i++) ringFx(x, y, 4, 70 + i * 28, "#e3bb4f", .5 + i * .12, 4); radial(12, 200, { col: "#ffe38a" }); break;
      case "shrink": for (let i = 0; i < 3; i++) ringFx(x, y, 90 + i * 24, 4, col, .5 + i * .1, 5); break;
      case "wave": for (let i = 0; i < 4; i++) ringFx(x, y, 8, 60 + i * 38, "#2fd3d9", .7 + i * .12, 5); break;
      case "psy": for (let i = 0; i < 3; i++) ringFx(x, y, 10, 120 + i * 40, "#b57bff", .9 + i * .15, 3); radial(16, 120, { col: "#d9b8ff", drag: 1 }); break;
      case "magnet":
        for (let i = 0; i < 40; i++) {
          const a = rand(0, TAU), r = rand(80, 170);
          P({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.4, vy: -Math.sin(a) * r * 1.4, life: .7, s: rand(1, 2.4), col: "#c9d4dc", mode: "rect", vr: rand(-8, 8), add: false });
        }
        break;
      case "cards":
        for (let i = 0; i < 14; i++) { const a = rand(0, TAU), v = rand(180, 380); P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(.6, 1), s: 3, col: i % 2 ? "#ff3d8b" : "#b57bff", mode: "rect", vr: rand(-14, 14), drag: 1.4 }); }
        break;
      case "rock":
        for (let i = 0; i < 22; i++) P({ x, y, vx: rand(-200, 200), vy: rand(-340, -80), g: 900, life: rand(.6, 1.1), s: rand(2, 5), col: i % 2 ? "#8a7f74" : "#b9a78c", mode: "rect", vr: rand(-9, 9), add: false });
        break;
      case "wing":
        for (let i = 0; i < 26; i++) P({ x, y, vx: (i % 2 ? 1 : -1) * rand(200, 520), vy: rand(-80, 80), life: rand(.4, .8), s: 3, col: "#ff7b6b", mode: "line", drag: 1.8 });
        break;
      case "sun": ringFx(x, y, 10, 200, "#ffd23d", .9, 14); radial(30, 420, { col: "#fff2b0", life: rand(.7, 1.2) }); break;
      case "doom":
        ringFx(x, y, 6, 140, "#3ddc97", .8, 6);
        A(.8, (g, k) => {
          g.save(); g.translate(x, y); g.rotate(k * 2); g.globalAlpha = 1 - k; g.strokeStyle = "#3ddc97"; g.lineWidth = 2;
          const r = 60 + 60 * k; g.strokeRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4); g.rotate(Math.PI / 4); g.strokeRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
          g.restore();
        });
        radial(26, 320, { col: "#9bffd0" });
        break;
      default: radial(24, 320, {});
    }
    bKick();
  }

  /* ============ Elenco: dados ============ */
  const C = (n, a, p, v, t, fx, x) => ({ n, a, p, v, t, fx, x });
  const CHARS = {
    thor: C("Thor", "Chris Hemsworth", "Trovões, voo e força divina", "Thor, Os Vingadores, Thor: Ragnarok", "Seu martelo, Mjölnir, só pode ser erguido por quem for considerado digno.", "bolt"),
    steve: C("Capitão América (Steve Rogers)", "Chris Evans", "Força e reflexos de super-soldado, além de estratégia de campo", "O Primeiro Vingador, Soldado Invernal, Ultimato", "Foi o primeiro Vingador e carrega um escudo de vibranium.", "shock"),
    sam: C("Capitão América (Sam Wilson)", "Anthony Mackie", "Asas tecnológicas, combate aéreo e o escudo", "Falcão e o Soldado Invernal, Admirável Mundo Novo", "Antes de assumir o manto, voava como o Falcão.", "wing"),
    scottlang: C("Homem-Formiga (Scott Lang)", "Paul Rudd", "Muda de tamanho com as Partículas Pym e se comunica com formigas", "Homem-Formiga, Guerra Civil, Quantumania", "Era um ladrão arrependido antes de virar herói. Teste a Escala Pym no laboratório.", "shrink"),
    shangchi: C("Shang-Chi", "Simu Liu", "Mestre de artes marciais com os Dez Anéis", "Shang-Chi e a Lenda dos Dez Anéis", "Foi treinado desde criança para ser um lutador letal.", "ring"),
    loki: C("Loki", "Tom Hiddleston", "Ilusões, magia e mudança de forma", "Thor, Os Vingadores, série Loki", "Chamado de deus da trapaça, é mais esperto do que forte.", "ghost"),
    falcao: C("Falcão (Joaquin Torres)", "Danny Ramirez", "Voo com asas tecnológicas", "Admirável Mundo Novo", "Aliado de Sam Wilson, assume o papel de Falcão.", "wing"),
    peggy: C("Peggy Carter", "Hayley Atwell", "Espionagem, combate e liderança", "O Primeiro Vingador, série Agente Carter", "Ajudou a fundar a S.H.I.E.L.D. e teve papel central na vida de Steve Rogers.", "spark"),
    cassie: C("Cassie Lang", "Kathryn Newton", "Herdou o espírito heroico e a tecnologia Pym do pai", "Homem-Formiga e a Vespa, Ultimato, Quantumania", "É filha de Scott Lang.", "shrink"),
    reed: C("Reed Richards (Sr. Fantástico)", "Pedro Pascal", "Corpo elástico e inteligência de gênio", "Quarteto Fantástico: Primeiros Passos", "Nos quadrinhos, é o grande rival intelectual de Victor von Doom.", "stretch"),
    sue: C("Sue Storm (Mulher Invisível)", "Vanessa Kirby", "Invisibilidade e campos de força", "Quarteto Fantástico: Primeiros Passos", "Seus campos de força servem de escudo, plataforma e prisão.", "vanish"),
    johnny: C("Johnny Storm (Tocha Humana)", "Joseph Quinn", "Controla o fogo, voa e envolve o corpo em chamas", "Quarteto Fantástico: Primeiros Passos", "É o integrante mais jovem e brincalhão do grupo.", "flame"),
    ben: C("Ben Grimm (O Coisa)", "Ebon Moss-Bachrach", "Força descomunal e pele de pedra", "Quarteto Fantástico: Primeiros Passos", "Nos quadrinhos, era piloto de testes antes de ganhar os poderes.", "rock"),
    xavier: C("Professor Xavier", "Patrick Stewart", "Telepatia, a mente mais poderosa entre os mutantes", "Filmes X-Men da Fox", "Fundou a escola que treina jovens mutantes.", "psy"),
    magneto: C("Magneto", "Ian McKellen", "Controla campos magnéticos e metais", "Filmes X-Men da Fox", "É amigo e rival de Xavier, com ideias opostas sobre como os mutantes devem viver.", "magnet"),
    ciclope: C("Ciclope (Scott Summers)", "James Marsden", "Raios ópticos controlados por um visor de quartzo rubi", "Filmes X-Men da Fox", "Sem o visor, os raios nunca param. Mire o raio na seção do Ciclope, lá em cima.", "beam"),
    fera: C("Fera (Hank McCoy)", "Kelsey Grammer", "Força, agilidade e cérebro de cientista", "X-Men: O Confronto Final", "Alia uma aparência selvagem a um intelecto refinado.", "rock"),
    noturno: C("Noturno (Kurt Wagner)", "Alan Cumming", "Teletransporte e agilidade extrema", "X-Men 2", "Some e reaparece em uma nuvem de fumaça.", "poof"),
    mistica: C("Mística (Raven Darkholme)", "Rebecca Romijn", "Assume a aparência de qualquer pessoa", "Filmes X-Men da Fox", "O disfarce é tão perfeito que engana até a voz.", "ghost"),
    gambit: C("Gambit (Remy LeBeau)", "Channing Tatum", "Carrega objetos com energia cinética e os arremessa", "Deadpool & Wolverine", "Usa cartas de baralho como arma.", "cards"),
    shuri: C("Shuri", "Letitia Wright", "Gênia da ciência e da tecnologia de Wakanda", "Pantera Negra, Guerra Infinita, Wakanda para Sempre", "Inventa boa parte dos equipamentos da nação.", "spark"),
    mbaku: C("M'Baku", "Winston Duke", "Força física e liderança da tribo Jabari", "Pantera Negra, Guerra Infinita, Wakanda para Sempre", "Aliado de Wakanda, conhecido pela força e pelo humor seco.", "rock"),
    yelena: C("Yelena Belova", "Florence Pugh", "Espiã e combatente de elite treinada na Sala Vermelha", "Viúva Negra, Thunderbolts*", "Tem humor ácido e um passado de treinamento brutal.", "spark"),
    bucky: C("Bucky Barnes (Soldado Invernal)", "Sebastian Stan", "Braço de metal e treino militar de décadas", "O Soldado Invernal, Thunderbolts*", "É amigo de infância de Steve Rogers.", "shock"),
    walker: C("John Walker (Agente Americano)", "Wyatt Russell", "Força de super-soldado", "Falcão e o Soldado Invernal, Thunderbolts*", "Já chegou a assumir o manto de Capitão América.", "shock"),
    redguardian: C("Guardião Vermelho (Alexei)", "David Harbour", "Força de super-soldado soviético", "Viúva Negra, Thunderbolts*", "Se considera o maior herói da Rússia, com ou sem razão.", "rock"),
    ghost: C("Fantasma (Ava Starr)", "Hannah John-Kamen", "Atravessa paredes e objetos ao ficar intangível", "Homem-Formiga e a Vespa, Thunderbolts*", "Seu poder cobra um preço do próprio corpo.", "vanish"),
    sentry: C("Sentry (Bob Reynolds)", "Lewis Pullman", "Poder de nível cósmico", "Thunderbolts*", "Nos quadrinhos, é um dos personagens mais poderosos da Marvel.", "sun"),
    namor: C("Namor", "Tenoch Huerta Mejía", "Voo, superforça e respiração debaixo d'água", "Pantera Negra: Wakanda para Sempre", "É rei de um povo que vive no fundo do mar.", "wave"),
    namora: C("Namora", "Mabel Cadena", "Guerreira do povo de Talokan", "Pantera Negra: Wakanda para Sempre", "Luta ao lado de Namor em defesa do reino.", "wave"),
    doom: C("Doutor Destino (Victor von Doom)", "Robert Downey Jr.", "Ciência e magia: armadura de alta tecnologia e feitiçaria", "Doomsday", "Nos quadrinhos, governa a Latvéria e disputa com Reed Richards desde a juventude. Na Forja do Doom, logo abaixo, misture ciência e magia e dispare.", "doom", "mind")
  };
  const GROUPS = [
    { id: "vingadores", tab: "herois", name: "Vingadores", c: "#6fb7ff", blurb: "Heróis que já salvaram o mundo juntos e voltam ao centro da história.", m: ["thor", "steve", "sam", "scottlang", "shangchi", "loki", "falcao"] },
    { id: "aliados", tab: "herois", name: "Aliados que retornam", c: "#e3bb4f", blurb: "Rostos conhecidos que voltam ao universo da saga.", m: ["peggy", "cassie"] },
    { id: "quarteto", tab: "herois", name: "Quarteto Fantástico", c: "#5b87ff", blurb: "A família de cientistas e exploradores. O líder, Reed Richards, tem uma história antiga com Doom.", m: ["reed", "sue", "johnny", "ben"] },
    { id: "xmen", tab: "herois", name: "X-Men", c: "#ffcf3d", blurb: "Os mutantes que marcaram o cinema chegam com parte do elenco original.", m: ["xavier", "magneto", "ciclope", "fera", "noturno", "mistica", "gambit"] },
    { id: "wakanda", tab: "herois", name: "Wakanda", c: "#b57bff", blurb: "A nação mais avançada do mundo em tecnologia.", m: ["shuri", "mbaku"] },
    { id: "thunderbolts", tab: "anti", name: "Novos Vingadores", c: "#ff9d3d", blurb: "O time dos Thunderbolts: ex-espiões, soldados e gente de passado complicado.", m: ["yelena", "bucky", "walker", "redguardian", "ghost", "sentry"] },
    { id: "talokan", tab: "anti", name: "Povo de Talokan", c: "#2fd3d9", blurb: "Um reino escondido no fundo do mar, que já esteve em conflito com os heróis.", m: ["namor", "namora"] },
    { id: "latveria", tab: "viloes", name: "Latvéria", c: "#3ddc97", blurb: "O reino de ferro de Victor von Doom. Até agora, é o único vilão confirmado.", m: ["doom"] }
  ];
  const TABS = [
    { id: "herois", label: "Heróis", c: "#6fb7ff" },
    { id: "anti", label: "Anti-heróis", c: "#ff9d3d" },
    { id: "viloes", label: "Vilões", c: "#3ddc97" }
  ];

  const mk = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };

  function renderDetail(box, c, g) {
    box.textContent = "";
    box.appendChild(mk("h4", null, c.n));
    const dl = mk("dl", "facts");
    [["Interpretado por", c.a], ["Poder", c.p], ["Visto em", c.v]].forEach(([k, v]) => {
      const d = mk("div");
      d.appendChild(mk("dt", null, k));
      d.appendChild(mk("dd", null, v));
      dl.appendChild(d);
    });
    box.appendChild(dl);
    box.appendChild(mk("p", "d-note", c.t));
    if (c.x === "mind") box.appendChild(doomForge());
    box.classList.remove("in"); void box.offsetWidth; box.classList.add("in");
  }

  /* ============ Forja do Doom: ciência x magia ============ */
  function doomForge() {
    const wrap = mk("div", "forge");
    const cv = mk("canvas", "forge-cv");
    cv.setAttribute("aria-hidden", "true");
    wrap.appendChild(cv);

    const ctl = mk("div", "forge-ctl");
    const lab = mk("label", null, "Ciência de um lado, magia do outro");
    lab.setAttribute("for", "forge-r");
    const rg = document.createElement("input");
    rg.type = "range"; rg.id = "forge-r"; rg.min = "0"; rg.max = "100"; rg.value = "50";
    const mode = mk("p", "forge-mode");
    mode.setAttribute("aria-live", "polite");
    const fireB = mk("button", "ghostbtn", "Disparar");
    fireB.type = "button";
    const hint = mk("p", "hint", "Clique na arena para disparar naquela direção.");
    ctl.appendChild(lab); ctl.appendChild(rg); ctl.appendChild(mode); ctl.appendChild(fireB); ctl.appendChild(hint);
    wrap.appendChild(ctl);

    const ctx = cv.getContext("2d");
    let w = 0, h = 0, m = .5, t = 1, last = 0, raf = 0, vis = false;
    let parts = [], beams = [], rings = [];

    const MODES = [
      ["Engenheiro", "Armadura blindada, canhões de energia e robôs. Tudo vem da ciência."],
      ["Híbrido", "O Doom de verdade: tecnologia que canaliza magia e magia que alimenta a tecnologia."],
      ["Feiticeiro", "Feitiços, portais e criaturas místicas. A armadura quase não faz falta."]
    ];
    function setMode() {
      const i = m < .34 ? 0 : m > .66 ? 2 : 1;
      mode.textContent = "";
      const b = mk("b", null, MODES[i][0] + " (ciência " + Math.round((1 - m) * 100) + "%, magia " + Math.round(m * 100) + "%). ");
      mode.appendChild(b);
      mode.appendChild(document.createTextNode(MODES[i][1]));
    }
    setMode();

    const mixc = (a, b) => Math.round(a + (b - a) * m);
    const hash = n => Math.abs((Math.sin(n * 127.1) * 43758.5453) % 1);

    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) draw(0);
    }

    function fire(tx, ty) {
      if (reduce) return;
      const cx = w / 2, cy = h / 2;
      if (tx == null) { const a = rand(0, TAU); tx = cx + Math.cos(a) * w; ty = cy + Math.sin(a) * w; }
      const ang = Math.atan2(ty - cy, tx - cx);
      if (m < .66) {
        const n = m < .34 ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const a = ang + (n > 1 ? (i - 1) * .18 : 0);
          beams.push({ a, age: 0, life: .35 });
        }
        rings.push({ age: 0, life: .5, c: "90,215,255", r: 1 });
      }
      if (m > .34) {
        for (let i = 0; i < 40; i++) {
          const a = ang + rand(-.5, .5), v = rand(180, 440);
          parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rand(.5, 1.1), s: rand(1.5, 4), c: "61,220,151", drag: 1.3 });
        }
        rings.push({ age: 0, life: .7, c: "61,220,151", r: 1.3 });
      }
    }
    cv.addEventListener("pointerdown", e => {
      const r = cv.getBoundingClientRect();
      fire(e.clientX - r.left, e.clientY - r.top);
    });
    fireB.addEventListener("click", () => fire());
    rg.addEventListener("input", () => { m = +rg.value / 100; setMode(); if (reduce) draw(0); });

    function glyph(i, s) {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        ctx.moveTo((hash(i * 7 + k) - .5) * 2 * s, (hash(i * 11 + k) - .5) * 2 * s);
        ctx.lineTo((hash(i * 13 + k + 3) - .5) * 2 * s, (hash(i * 17 + k + 5) - .5) * 2 * s);
      }
      ctx.stroke();
    }

    function draw(dt) {
      t += dt;
      const cx = w / 2, cy = h / 2, R = Math.min(w * .46, h * .46);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const rgb = mixc(90, 61) + "," + mixc(215, 220) + "," + mixc(255, 151);

      let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.5);
      g.addColorStop(0, "rgba(" + rgb + ",.22)"); g.addColorStop(1, "rgba(" + rgb + ",0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

      // camada de ciência
      ctx.save(); ctx.translate(cx, cy);
      ctx.globalAlpha = .12 + (1 - m) * .85;
      ctx.strokeStyle = "rgb(90,215,255)"; ctx.lineWidth = 2;
      ctx.save(); ctx.rotate(t * .25); ctx.beginPath();
      const teeth = 16;
      for (let i = 0; i < teeth; i++) {
        const a0 = i / teeth * TAU, a1 = (i + .5) / teeth * TAU, a2 = (i + 1) / teeth * TAU;
        const ro = R * .9, ri = R * .8;
        const pts = [[a0, ri], [a0 + .02, ro], [a1 - .02, ro], [a1, ri]];
        pts.forEach(([a, r], k) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i === 0 && k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
        ctx.lineTo(Math.cos(a2) * ri, Math.sin(a2) * ri);
      }
      ctx.closePath(); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.rotate(-t * .35); ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.arc(0, 0, R * .62, 0, TAU); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU + t * .1, ca = Math.cos(a), sa = Math.sin(a);
        ctx.beginPath(); ctx.moveTo(ca * R * .3, sa * R * .3); ctx.lineTo(ca * R * .74, sa * R * .74); ctx.stroke();
        ctx.fillStyle = "rgb(90,215,255)";
        [.5, .66].forEach(k => ctx.fillRect(ca * R * k - 2.5, sa * R * k - 2.5, 5, 5));
      }
      const sw = t * 1.3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * .78, sw - .7, sw); ctx.closePath();
      ctx.fillStyle = "rgba(90,215,255,.2)"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(sw) * R * .78, Math.sin(sw) * R * .78); ctx.stroke();
      ctx.restore();

      // camada de magia
      ctx.save(); ctx.translate(cx, cy);
      ctx.globalAlpha = .12 + m * .85;
      ctx.strokeStyle = "rgb(61,220,151)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, R * .94, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * .74, 0, TAU); ctx.stroke();
      ctx.save(); ctx.rotate(t * .18);
      for (let i = 0; i < 12; i++) {
        ctx.save(); ctx.rotate(i / 12 * TAU); ctx.translate(R * .84, 0); glyph(i + 1, R * .045); ctx.restore();
      }
      ctx.restore();
      ctx.save(); ctx.rotate(-t * .22);
      for (let k = 0; k < 2; k++) {
        ctx.rotate(Math.PI); ctx.beginPath();
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - Math.PI / 2; const x = Math.cos(a) * R * .56, y = Math.sin(a) * R * .56; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
      ctx.restore();

      // chamas místicas
      if (!reduce && Math.random() < .15 + m * .6) {
        const a = rand(0, TAU);
        parts.push({ x: cx + Math.cos(a) * R * .85, y: cy + Math.sin(a) * R * .85, vx: rand(-12, 12), vy: rand(-70, -25), age: 0, life: rand(.8, 1.5), s: rand(1.5, 3.2), c: "61,220,151", drag: 0 });
      }

      // núcleo
      const pulse = 1 + .1 * Math.sin(t * 3);
      g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * .22 * pulse);
      g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(.35, "rgba(" + rgb + ",.8)"); g.addColorStop(1, "rgba(" + rgb + ",0)");
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * .22 * pulse, 0, TAU); ctx.fill();

      // disparos
      ctx.lineCap = "round";
      beams = beams.filter(b => (b.age += dt) < b.life);
      beams.forEach(b => {
        const al = 1 - b.age / b.life, len = Math.max(w, h);
        const x2 = cx + Math.cos(b.a) * len, y2 = cy + Math.sin(b.a) * len;
        ctx.strokeStyle = "rgba(90,215,255," + al * .3 + ")"; ctx.lineWidth = 14 * al + 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = "rgba(235,250,255," + al + ")"; ctx.lineWidth = 3 * al + .5; ctx.stroke();
      });
      rings = rings.filter(r => (r.age += dt) < r.life);
      rings.forEach(r => {
        const k = r.age / r.life;
        ctx.strokeStyle = "rgba(" + r.c + "," + (1 - k) + ")"; ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(cx, cy, R * (.15 + k * .85 * r.r), 0, TAU); ctx.stroke();
      });
      parts = parts.filter(p => (p.age += dt) < p.life);
      parts.forEach(p => {
        if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        ctx.fillStyle = "rgba(" + p.c + "," + (1 - p.age / p.life) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill();
      });
      ctx.globalCompositeOperation = "source-over";
    }

    function loop(now) {
      if (!cv.isConnected) { raf = 0; return; }
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, .05); last = now;
      draw(dt);
    }
    new ResizeObserver(resize).observe(cv);
    new IntersectionObserver(es => {
      vis = es[0].isIntersecting;
      if (reduce) return;
      if (vis && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
      if (!vis && raf) { cancelAnimationFrame(raf); raf = 0; }
    }).observe(cv);
    return wrap;
  }

  const tabsEl = document.querySelector(".tabs");
  const groupsEl = document.getElementById("groups");
  let curTab = "herois";

  function renderTabs() {
    if (!tabsEl) return;
    tabsEl.textContent = "";
    TABS.forEach(t => {
      const n = GROUPS.filter(g => g.tab === t.id).reduce((s, g) => s + g.m.length, 0);
      const b = mk("button", "tab", t.label);
      b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(t.id === curTab));
      b.style.setProperty("--tc", t.c);
      b.appendChild(mk("small", null, String(n)));
      b.addEventListener("click", () => { curTab = t.id; renderTabs(); renderGroups(); });
      tabsEl.appendChild(b);
    });
  }

  function renderGroups() {
    if (!groupsEl) return;
    groupsEl.textContent = "";
    GROUPS.filter(g => g.tab === curTab).forEach((g, gi) => {
      const grp = mk("div", "group");
      grp.style.setProperty("--g", g.c);
      grp.style.animationDelay = gi * 70 + "ms";

      const head = mk("button", "g-head");
      head.type = "button";
      head.id = "gh-" + g.id;
      head.setAttribute("aria-expanded", "false");
      head.setAttribute("aria-controls", "gb-" + g.id);

      const info = mk("span", "g-info");
      info.appendChild(mk("span", "g-name", g.name));
      info.appendChild(mk("span", "g-blurb", g.blurb));
      head.appendChild(info);

      const stack = mk("span", "g-stack");
      stack.setAttribute("aria-hidden", "true");
      g.m.slice(0, 4).forEach(id => stack.appendChild(mk("i", null, CHARS[id].n.charAt(0))));
      if (g.m.length > 4) stack.appendChild(mk("i", "more", "+" + (g.m.length - 4)));
      head.appendChild(stack);
      head.appendChild(mk("span", "g-chev"));

      const body = mk("div", "g-body");
      body.id = "gb-" + g.id;
      body.setAttribute("role", "region");
      body.setAttribute("aria-labelledby", head.id);
      const inner = mk("div", "g-in");
      const pad = mk("div", "g-pad");
      const chips = mk("div", "chips");
      const box = mk("div", "detail");
      box.setAttribute("aria-live", "polite");

      const pick = (id, chip, fire) => {
        chips.querySelectorAll(".chip").forEach(b => b.setAttribute("aria-pressed", String(b === chip)));
        const c = CHARS[id];
        renderDetail(box, c, g);
        if (fire) {
          const r = chip.getBoundingClientRect();
          burst(c.fx, r.left + r.width / 2, r.top + r.height / 2, g.c);
          const cls = "a-" + c.fx;
          chip.classList.remove(cls); void chip.offsetWidth; chip.classList.add(cls);
          setTimeout(() => chip.classList.remove(cls), 900);
        }
      };

      let first = null;
      g.m.forEach(id => {
        const chip = mk("button", "chip", CHARS[id].n);
        chip.type = "button";
        chip.setAttribute("aria-pressed", "false");
        chip.addEventListener("click", () => pick(id, chip, true));
        chips.appendChild(chip);
        if (!first) first = [id, chip];
      });

      pad.appendChild(chips); pad.appendChild(box);
      inner.appendChild(pad); body.appendChild(inner);
      grp.appendChild(head); grp.appendChild(body);
      groupsEl.appendChild(grp);

      let started = false;
      const setOpen = open => {
        grp.classList.toggle("open", open);
        head.setAttribute("aria-expanded", String(open));
        if (open && !started && first) { started = true; pick(first[0], first[1], false); }
      };
      head.addEventListener("click", () => setOpen(!grp.classList.contains("open")));
      if (gi === 0) setOpen(true);
    });
  }
  renderTabs();
  renderGroups();

  /* ============ Laboratório: quiz ============ */
  const QUIZ = [
    { q: "O grupo trava num problema difícil. O que você faz?", o: [
      { t: "Parto para cima e resolvo no braço", w: ["thor", "ben", "mbaku"] },
      { t: "Monto um plano e distribuo as tarefas", w: ["steve", "ciclope", "xavier"] },
      { t: "Calculo cada variável antes de agir", w: ["reed", "shuri", "fera"] },
      { t: "Improviso e faço piada no caminho", w: ["johnny", "scottlang", "gambit"] } ] },
    { q: "Qual desses poderes você escolheria?", o: [
      { t: "Controlar os raios e as tempestades", w: ["thor", "ciclope"] },
      { t: "Criar ilusões e assumir outras aparências", w: ["loki", "mistica"] },
      { t: "Mudar de tamanho quando quiser", w: ["scottlang", "sue"] },
      { t: "Controlar o fogo e voar", w: ["johnny", "sam"] } ] },
    { q: "Como é o seu sábado ideal?", o: [
      { t: "Treino pesado e depois churrasco", w: ["ben", "mbaku", "steve"] },
      { t: "Montando um projeto no meu laboratório", w: ["reed", "shuri", "fera"] },
      { t: "Festa com os amigos e muita música", w: ["johnny", "gambit", "scottlang"] },
      { t: "Livros, estudo e uma boa conversa", w: ["xavier", "loki", "shangchi"] } ] },
    { q: "Qual é o seu maior ponto forte?", o: [
      { t: "Liderança", w: ["steve", "xavier", "ciclope"] },
      { t: "Criatividade", w: ["loki", "shuri", "mistica"] },
      { t: "Coragem", w: ["thor", "mbaku", "shangchi"] },
      { t: "Empatia", w: ["sue", "sam", "xavier"] } ] },
    { q: "E as regras?", o: [
      { t: "Sigo à risca", w: ["steve", "ciclope"] },
      { t: "Dobro quando preciso", w: ["scottlang", "gambit", "johnny"] },
      { t: "Crio as minhas", w: ["loki", "reed", "mistica"] },
      { t: "Depende da causa", w: ["sam", "shuri", "sue"] } ] }
  ];
  const quizBox = document.querySelector("#quiz .quiz-body");
  let qi = 0, score = {};

  function renderQuiz() {
    if (!quizBox) return;
    quizBox.textContent = "";
    if (qi >= QUIZ.length) return showResult();
    const prog = mk("div", "q-prog");
    prog.setAttribute("aria-hidden", "true");
    QUIZ.forEach((_, i) => prog.appendChild(mk("i", i <= qi ? "on" : "")));
    quizBox.appendChild(prog);
    const q = QUIZ[qi];
    quizBox.appendChild(mk("p", "q-text", (qi + 1) + ". " + q.q));
    const opts = mk("div", "q-opts");
    q.o.forEach(o => {
      const b = mk("button", "opt", o.t);
      b.type = "button";
      b.addEventListener("click", () => {
        o.w.forEach(id => { score[id] = (score[id] || 0) + 1; });
        qi++; renderQuiz();
      });
      opts.appendChild(b);
    });
    quizBox.appendChild(opts);
  }

  function showResult() {
    const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    const c = CHARS[best ? best[0] : "thor"];
    const box = mk("div", "result");
    box.appendChild(mk("p", "lead", "O personagem com mais a ver com você é"));
    box.appendChild(mk("h4", null, c.n));
    box.appendChild(mk("p", null, "Poder: " + c.p + "."));
    box.appendChild(mk("p", null, c.t));
    box.appendChild(mk("p", "lead", "Visto em: " + c.v));
    const again = mk("button", "ghostbtn", "Refazer o teste");
    again.type = "button";
    again.addEventListener("click", () => { qi = 0; score = {}; renderQuiz(); });
    box.appendChild(again);
    quizBox.appendChild(box);
    const r = box.getBoundingClientRect();
    burst(c.fx, r.left + r.width / 2, r.top + 40, "#b57bff");
  }
  renderQuiz();

  /* ============ Laboratório: Escala Pym (do prédio ao Reino Quântico) ============ */
  (function pymLab() {
    const cv = document.getElementById("pym-canvas");
    const range = document.getElementById("pym-range");
    if (!cv || !range) return;
    const ctx = cv.getContext("2d");
    const LMIN = -11, LMAX = Math.log10(60), LN = Math.log10(1.75);
    const outH = document.getElementById("pym-h");
    const outX = document.getElementById("pym-x");
    const outN = document.getElementById("pym-near");
    const presetBox = document.getElementById("pym-presets");

    const OBJ = [
      { n: "Átomo", s: 1e-10, k: "atom", f: 1 },
      { n: "Vírus", s: 1e-7, k: "virus", f: 1 },
      { n: "Bactéria", s: 2e-6, k: "bact", f: 1 },
      { n: "Célula do sangue", s: 8e-6, k: "cell", f: 1 },
      { n: "Grão de areia", s: 5e-4, k: "sand", f: 1 },
      { n: "Formiga", s: .005, k: "ant", f: 1 },
      { n: "Moeda", s: .024, k: "coin", f: 1 },
      { n: "Cadeira", s: .9, k: "chair", f: .6 },
      { n: "Pessoa normal", s: 1.75, k: "ghost", f: .45 },
      { n: "Árvore", s: 8, k: "tree", f: .7 },
      { n: "Prédio de 10 andares", s: 30, k: "building", f: .45 }
    ];
    const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
    const sup = n => String(n).split("").map(c => SUP[+c] || "").join("");
    const nf = (n, d) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });
    const fmtX = n => n < 1000 ? nf(n, n < 10 ? 1 : 0) + "×" : "10" + sup(Math.round(Math.log10(n))) + "×";
    function fmt(hm) {
      if (hm >= 1) return nf(hm, hm < 10 ? 2 : 1) + " m";
      if (hm >= 1e-2) return nf(hm * 100, hm < .1 ? 1 : 0) + " cm";
      if (hm >= 1e-3) return nf(hm * 1e3, 1) + " mm";
      if (hm >= 1e-6) return nf(hm * 1e6, hm < 1e-5 ? 1 : 0) + " µm";
      if (hm >= 1e-9) return nf(hm * 1e9, hm < 1e-8 ? 1 : 0) + " nm";
      return nf(hm * 1e12, 0) + " pm";
    }
    const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const toV = l => Math.round((l - LMIN) / (LMAX - LMIN) * 1000);
    const toL = v => LMIN + v / 1000 * (LMAX - LMIN);

    let target = LN, cur = LN, W = 0, H = 0, raf = 0, last = 0, T = 0, tt = 0;
    const pos = {};
    const swirl = Array.from({ length: 170 }, () => ({ a: rand(0, TAU), r: Math.sqrt(Math.random()), s: rand(.3, 1.1), h: rand(265, 335) }));
    const sand = Array.from({ length: 8 }, (_, i) => .38 + .12 * Math.sin(i * 2.7 + 1));

    const PRE = [["Quântico", -10.6], ["Átomo", -10], ["Vírus", -7], ["Formiga", Math.log10(.005)], ["Normal", LN], ["Prédio", Math.log10(30)]];
    PRE.forEach(([name, l]) => {
      const b = mk("button", "preset", name);
      b.type = "button";
      b.addEventListener("click", () => { target = l; range.value = toV(l); if (reduce) { cur = l; draw(0); } });
      presetBox.appendChild(b);
    });
    range.value = toV(LN);
    range.addEventListener("input", () => {
      let l = toL(+range.value);
      if (Math.abs(l - LN) < .03) { l = LN; range.value = toV(LN); }
      target = l;
      if (reduce) { cur = l; draw(0); }
    });

    function heroPx(l) {
      if (l <= LN) return 18 + (.30 * H - 18) * ((l - LMIN) / (LN - LMIN));
      return .30 * H + .40 * H * ((l - LN) / (LMAX - LN));
    }

    function person(x, gy, hh, col, dash, t) {
      const lw = Math.max(1.5, hh * .055);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.setLineDash(dash ? [lw * 1.6, lw * 1.6] : []);
      const bob = dash ? 0 : Math.sin(t * 2.2) * hh * .008;
      const hr = hh * .075, headY = gy - hh + hr + bob, neck = headY + hr, hip = gy - hh * .46 + bob;
      ctx.beginPath(); ctx.arc(x, headY, hr, 0, TAU); dash ? ctx.stroke() : ctx.fill();
      ctx.beginPath(); ctx.lineWidth = lw * 1.7; ctx.moveTo(x, neck); ctx.lineTo(x, hip); ctx.stroke();
      ctx.lineWidth = lw; ctx.beginPath();
      ctx.moveTo(x, neck + hh * .05); ctx.lineTo(x - hh * .17, neck + hh * .27 + bob * 2);
      ctx.moveTo(x, neck + hh * .05); ctx.lineTo(x + hh * .17, neck + hh * .27 - bob * 2);
      ctx.moveTo(x, hip); ctx.lineTo(x - hh * .11, gy);
      ctx.moveTo(x, hip); ctx.lineTo(x + hh * .11, gy);
      ctx.stroke(); ctx.setLineDash([]);
    }

    function drawObj(o, x, gy, s, t) {
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
      const lw = Math.max(1.2, s * .04);
      switch (o.k) {
        case "atom": {
          const cy = gy - s / 2;
          ctx.strokeStyle = "#9ad0ff"; ctx.lineWidth = Math.max(1, s * .03);
          for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, cy, s / 2, s / 5, i * Math.PI / 3 + t * .6, 0, TAU); ctx.stroke(); }
          ctx.fillStyle = "#ffb86b"; ctx.beginPath(); ctx.arc(x, cy, Math.max(1.5, s * .08), 0, TAU); ctx.fill();
          break;
        }
        case "virus": {
          const cy = gy - s / 2;
          ctx.strokeStyle = "#ff9d6b"; ctx.lineWidth = lw;
          ctx.beginPath(); ctx.arc(x, cy, s * .32, 0, TAU); ctx.stroke();
          ctx.beginPath();
          for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * .2; ctx.moveTo(x + Math.cos(a) * s * .32, cy + Math.sin(a) * s * .32); ctx.lineTo(x + Math.cos(a) * s * .5, cy + Math.sin(a) * s * .5); }
          ctx.stroke();
          break;
        }
        case "bact": {
          const cy = gy - s * .2;
          ctx.strokeStyle = "#8be28b"; ctx.lineWidth = s * .38;
          ctx.beginPath(); ctx.moveTo(x - s * .31, cy); ctx.lineTo(x + s * .31, cy); ctx.stroke();
          ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - s * .5, cy);
          for (let i = 1; i <= 10; i++) ctx.lineTo(x - s * .5 - i * s * .05, cy + Math.sin(i + t * 6) * s * .05);
          ctx.stroke();
          break;
        }
        case "cell": {
          const cy = gy - s * .25;
          ctx.fillStyle = "#c93a4a"; ctx.beginPath(); ctx.ellipse(x, cy, s / 2, s * .25, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = "#8c2230"; ctx.beginPath(); ctx.ellipse(x, cy, s * .25, s * .1, 0, 0, TAU); ctx.fill();
          break;
        }
        case "sand": {
          const cy = gy - s * .38;
          ctx.fillStyle = "#d9c28f"; ctx.beginPath();
          sand.forEach((r, i) => { const a = i / sand.length * TAU, px = x + Math.cos(a) * s * r, py = cy + Math.sin(a) * s * r * .8; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
          ctx.closePath(); ctx.fill();
          break;
        }
        case "ant": {
          const y0 = gy - s * .22, wig = Math.sin(t * 9) * s * .02;
          ctx.strokeStyle = "#f0a26a"; ctx.fillStyle = "#f0a26a"; ctx.lineWidth = Math.max(1, s * .025);
          ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const xb = x + (i - 1) * s * .08, dx = (i - 1) * s * .12 + (i % 2 ? wig : -wig);
            ctx.moveTo(xb, y0); ctx.lineTo(xb + dx - s * .05, y0 + s * .06); ctx.lineTo(xb + dx - s * .06, gy);
            ctx.moveTo(xb, y0); ctx.lineTo(xb + dx + s * .05, y0 + s * .06); ctx.lineTo(xb + dx + s * .08, gy);
          }
          ctx.moveTo(x + s * .34, y0 - s * .05); ctx.lineTo(x + s * .5, y0 - s * .2);
          ctx.moveTo(x + s * .34, y0 - s * .02); ctx.lineTo(x + s * .5, y0 - s * .1);
          ctx.stroke();
          ctx.beginPath(); ctx.ellipse(x - s * .3, y0, s * .2, s * .15, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x, y0, s * .12, s * .09, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(x + s * .3, y0 - s * .02, s * .1, 0, TAU); ctx.fill();
          break;
        }
        case "coin": {
          const cy = gy - s / 2;
          ctx.fillStyle = "#d6b04a"; ctx.beginPath(); ctx.arc(x, cy, s / 2, 0, TAU); ctx.fill();
          ctx.strokeStyle = "#a8842a"; ctx.lineWidth = Math.max(1, s * .04);
          ctx.beginPath(); ctx.arc(x, cy, s * .36, 0, TAU); ctx.stroke();
          break;
        }
        case "chair": {
          ctx.strokeStyle = "#c9a36b"; ctx.lineWidth = Math.max(2, s * .04);
          ctx.beginPath();
          ctx.moveTo(x - s * .25, gy - s); ctx.lineTo(x - s * .25, gy - s * .5); ctx.lineTo(x + s * .25, gy - s * .5);
          ctx.moveTo(x - s * .25, gy - s * .5); ctx.lineTo(x - s * .25, gy);
          ctx.moveTo(x + s * .25, gy - s * .5); ctx.lineTo(x + s * .25, gy);
          ctx.stroke();
          break;
        }
        case "ghost": person(x, gy, s, "#8aa0aa", true, t); break;
        case "tree": {
          ctx.fillStyle = "#6b4b2a"; ctx.fillRect(x - s * .04, gy - s * .38, s * .08, s * .38);
          ctx.fillStyle = "#2f7d4a";
          [[0, .62, .26], [-.14, .5, .2], [.14, .5, .2]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(x + dx * s, gy - dy * s, r * s, 0, TAU); ctx.fill(); });
          break;
        }
        case "building": {
          const bw = s * .45;
          ctx.fillStyle = "#16222c"; ctx.strokeStyle = "#3a5568"; ctx.lineWidth = 2;
          ctx.fillRect(x - bw / 2, gy - s, bw, s); ctx.strokeRect(x - bw / 2, gy - s, bw, s);
          if (s > 60) {
            const rows = 10, cols = 4, ww = bw / (cols * 2 + 1), wh = s / (rows * 2 + 1);
            for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
              ctx.fillStyle = (r * 7 + c * 3) % 5 === 0 ? "#ffd98a" : "#27394a";
              ctx.fillRect(x - bw / 2 + ww * (2 * c + 1), gy - s + wh * (2 * r + 1), ww, wh);
            }
          }
          ctx.strokeStyle = "#3a5568"; ctx.beginPath(); ctx.moveTo(x, gy - s); ctx.lineTo(x, gy - s - s * .08); ctx.stroke();
          break;
        }
      }
    }

    function draw(dt) {
      T += dt;
      const hero = Math.pow(10, cur), px = heroPx(cur), ppm = px / hero;
      const q = smooth((-9.3 - cur) / 1);
      const gy = H * .80, hx = W * .13;

      // mundo normal
      let g = ctx.createLinearGradient(0, 0, 0, gy);
      g.addColorStop(0, "#0b1620"); g.addColorStop(1, "#16303a");
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#0a1014"; ctx.fillRect(0, gy, W, H - gy);
      ctx.strokeStyle = "#3a525e"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();

      const vis = OBJ.map(o => ({ o, s: o.s * ppm })).filter(a => a.s >= 6 && a.s <= 6 * H).sort((a, b) => a.s - b.s);
      const seen = {};
      let cursor = hx + px * .35 + 60;
      ctx.globalAlpha = 1 - q;
      vis.forEach(a => {
        const wpx = a.s * a.o.f, tx = cursor + wpx / 2;
        cursor += wpx + 50;
        let p = pos[a.o.n];
        if (p === undefined) p = tx;
        p += (tx - p) * Math.min(1, dt * 8);
        pos[a.o.n] = p; seen[a.o.n] = 1;
        if (p - wpx < W + 40) {
          drawObj(a.o, p, gy, a.s, T);
          ctx.fillStyle = "#9db0a6"; ctx.font = "500 12px system-ui, sans-serif"; ctx.textAlign = "center";
          const lx = Math.max(50, Math.min(W - 50, p));
          ctx.fillText(a.o.n, lx, gy + 18);
        }
      });
      Object.keys(pos).forEach(k => { if (!seen[k]) delete pos[k]; });
      ctx.globalAlpha = 1;

      // Reino Quântico
      if (q > .001) {
        ctx.save(); ctx.globalAlpha = q;
        const cx = W / 2, cy = H / 2, mr = Math.max(W, H) * .6;
        g = ctx.createRadialGradient(cx, cy, 0, cx, cy, mr);
        g.addColorStop(0, "#2a0a4a"); g.addColorStop(.6, "#10042a"); g.addColorStop(1, "#04010c");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "lighter";
        swirl.forEach(p => {
          const a = p.a + T * p.s * (1.4 - p.r), r = p.r * mr * .9;
          const x = cx + Math.cos(a) * r * 1.2, y = cy + Math.sin(a) * r * .75;
          ctx.fillStyle = "hsla(" + p.h + ",100%,70%," + (.35 + (1 - p.r) * .5) + ")";
          ctx.beginPath(); ctx.arc(x, y, 1 + (1 - p.r) * 2, 0, TAU); ctx.fill();
        });
        for (let i = 0; i < 4; i++) {
          const k = ((T * .22 + i / 4) % 1);
          ctx.strokeStyle = "rgba(190,140,255," + (1 - k) * .5 + ")"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(cx, cy, k * mr * 1.1, k * mr * .7, 0, 0, TAU); ctx.stroke();
        }
        for (let i = 0; i < 5; i++) {
          const bx = cx + Math.cos(T * .3 + i * 1.7) * mr * .5, by = cy + Math.sin(T * .25 + i * 2.3) * mr * .3, br = 60 + 25 * Math.sin(T + i);
          const gg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
          gg.addColorStop(0, "rgba(255,80,200,.18)"); gg.addColorStop(1, "rgba(255,80,200,0)");
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
        }
        ctx.restore();
        ctx.save(); ctx.globalAlpha = q; ctx.fillStyle = "#e6d3ff"; ctx.font = "800 20px 'Big Shoulders Display', Impact, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("REINO QUÂNTICO", W / 2, 34);
        ctx.restore();
      }

      // herói
      const col = q > .3 ? "#e6d3ff" : "#e8f0ec";
      if (q > .25) {
        ctx.save(); ctx.globalAlpha = .3 * q;
        person(hx - 6 * q, gy, px, "#c08bff", false, T); person(hx + 6 * q, gy, px, "#ff7bd5", false, T + .3);
        ctx.restore();
        ctx.save(); ctx.globalAlpha = .6 * q; ctx.strokeStyle = "#d9b8ff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hx, gy - px * .5, px * (.75 + .08 * Math.sin(T * 4)), 0, TAU); ctx.stroke(); ctx.restore();
      }
      person(hx + (Math.random() - .5) * q * 3, gy, px, col, false, T);
      ctx.fillStyle = col; ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(fmt(hero), hx, Math.max(16, gy - px - 12));
      ctx.fillStyle = "#9db0a6"; ctx.font = "500 12px system-ui, sans-serif";
      ctx.fillText("Você", hx, gy + 18);

      // textos
      const hs = fmt(hero);
      if (outH.textContent !== hs) outH.textContent = hs;
      const ratio = hero / 1.75;
      const xs = Math.abs(ratio - 1) < .015 ? "tamanho normal"
        : ratio < 1 ? fmtX(1 / ratio) + " menor que uma pessoa normal"
        : fmtX(ratio) + " maior que uma pessoa normal";
      if (outX.textContent !== xs) outX.textContent = xs;
      let near = OBJ[0], best = 99;
      OBJ.forEach(o => { const d = Math.abs(Math.log10(o.s) - cur); if (d < best) { best = d; near = o; } });
      const r = hero / near.s;
      let ns;
      if (cur < -10.3) ns = "Menor que um átomo: aqui é o Reino Quântico, onde as regras da física mudam.";
      else if (r > .8 && r < 1.25) ns = "Do tamanho de: " + near.n;
      else if (r > 1) ns = near.n + " fica " + fmtX(r) + " menor que você";
      else ns = near.n + " fica " + fmtX(1 / r) + " maior que você";
      if (outN.textContent !== ns) outN.textContent = ns;
    }

    function resize() {
      const rc = cv.getBoundingClientRect();
      if (!rc.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rc.width; H = rc.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) draw(0);
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, .05); last = now;
      cur += (target - cur) * (1 - Math.exp(-dt * 7));
      draw(dt);
    }
    new ResizeObserver(resize).observe(cv);
    new IntersectionObserver(es => {
      if (reduce) return;
      if (es[0].isIntersecting && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
      if (!es[0].isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
    }).observe(cv);
  })();

  /* ============ Pós-créditos ============ */
  (function postCredits() {
    const credits = document.getElementById("credits");
    const roll = document.getElementById("credits-roll");
    const skip = document.getElementById("skip");
    const stinger = document.getElementById("stinger");
    if (!credits || !roll || !stinger) return;
    let revealed = false;

    function reveal() {
      if (revealed) return;
      revealed = true;
      credits.hidden = true; skip.hidden = true;
      stinger.hidden = false;
      initCity();
    }
    roll.style.paddingTop = "0px";
    if (reduce) { reveal(); return; }

    function start() {
      roll.style.paddingTop = credits.clientHeight + "px";
      const dur = Math.max(10, roll.scrollHeight / 70);
      credits.style.setProperty("--dur", dur + "s");
      credits.classList.add("play");
    }
    roll.addEventListener("animationend", reveal);
    skip.addEventListener("click", reveal);
    const io = new IntersectionObserver(es => {
      if (es[0].isIntersecting) { io.disconnect(); start(); }
    }, { threshold: .4 });
    io.observe(credits);

    function initCity() {
      const cv = document.getElementById("city");
      const egg = document.getElementById("egg");
      const ctx = cv.getContext("2d");
      let W = 0, H = 0, sky = null, roofs = [], webs = [], tingles = [], shots = 0, raf = 0, last = 0, lp = null;

      function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

      function build() {
        const rc = cv.getBoundingClientRect();
        if (!rc.width) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = rc.width; H = rc.height;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sky = document.createElement("canvas"); sky.width = cv.width; sky.height = cv.height;
        const s = sky.getContext("2d"); s.setTransform(dpr, 0, 0, dpr, 0, 0);
        const rnd = rng(7);
        let g = s.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#02040c"); g.addColorStop(1, "#1a1030");
        s.fillStyle = g; s.fillRect(0, 0, W, H);
        for (let i = 0; i < 70; i++) { s.fillStyle = "rgba(255,255,255," + (.2 + rnd() * .6) + ")"; s.fillRect(rnd() * W, rnd() * H * .6, 1.4, 1.4); }
        s.fillStyle = "#e9edff"; s.beginPath(); s.arc(W * .8, H * .2, Math.min(W, H) * .06, 0, TAU); s.fill();
        roofs = [];
        [["#0b0a1c", .5, .38], ["#07060f", .38, .3], ["#030208", .26, .22]].forEach(([col, hmax, hmin], layer) => {
          let x = -10;
          while (x < W) {
            const bw = 36 + rnd() * 60, bh = H * (hmin + rnd() * (hmax - hmin));
            s.fillStyle = col; s.fillRect(x, H - bh, bw, bh);
            if (layer === 2) {
              roofs.push([x + 4, H - bh]); roofs.push([x + bw - 4, H - bh]);
              for (let wy = H - bh + 10; wy < H - 10; wy += 14) for (let wx = x + 6; wx < x + bw - 8; wx += 10) {
                if (rnd() > .72) { s.fillStyle = "rgba(255,217,138," + (.35 + rnd() * .5) + ")"; s.fillRect(wx, wy, 4, 6); }
              }
            }
            x += bw + 2;
          }
        });
      }

      function pushWeb(x, y) {
        const near = roofs.slice().sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x)).slice(0, 4);
        const an = near[Math.floor(Math.random() * near.length)] || [W / 2, H];
        const jit = Array.from({ length: 8 }, () => rand(.85, 1.15));
        webs.push({ ax: an[0], ay: an[1], x, y, age: reduce ? 9 : 0, R: rand(46, 70), jit });
        if (webs.length > 8) webs.shift();
        shots++;
        if (shots === 3) egg.hidden = false;
        if (reduce) draw();
      }

      function drawWeb(wb) {
        const p = Math.min(1, wb.age / .25);
        ctx.strokeStyle = "rgba(235,240,255,.8)"; ctx.lineWidth = 1.2; ctx.lineCap = "round";
        const mx = (wb.ax + wb.x) / 2, my = (wb.ay + wb.y) / 2 + 24;
        ctx.beginPath(); ctx.moveTo(wb.ax, wb.ay);
        const N = 24;
        for (let i = 1; i <= N * p; i++) {
          const k = i / N, ix = (1 - k) * (1 - k) * wb.ax + 2 * (1 - k) * k * mx + k * k * wb.x;
          const iy = (1 - k) * (1 - k) * wb.ay + 2 * (1 - k) * k * my + k * k * wb.y;
          ctx.lineTo(ix, iy);
        }
        ctx.stroke();
        const a2 = Math.min(1, Math.max(0, (wb.age - .25) / .3));
        if (a2 <= 0) return;
        ctx.globalAlpha = a2;
        const n = 8;
        ctx.beginPath();
        for (let i = 0; i < n; i++) { const a = i / n * TAU; ctx.moveTo(wb.x, wb.y); ctx.lineTo(wb.x + Math.cos(a) * wb.R * wb.jit[i], wb.y + Math.sin(a) * wb.R * wb.jit[i]); }
        ctx.stroke();
        [.35, .65, 1].forEach(k => {
          ctx.beginPath();
          for (let i = 0; i <= n; i++) {
            const a = (i % n) / n * TAU, r = wb.R * k * wb.jit[i % n];
            const px = wb.x + Math.cos(a) * r, py = wb.y + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else {
              const am = (i - .5) / n * TAU, rm = r * .86;
              ctx.quadraticCurveTo(wb.x + Math.cos(am) * rm, wb.y + Math.sin(am) * rm, px, py);
            }
          }
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }

      function draw() {
        if (!sky) return;
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(sky, 0, 0, W, H);
        webs.forEach(drawWeb);
        tingles.forEach(tg => {
          const al = 1 - tg.age / .5;
          ctx.strokeStyle = "rgba(255,230,160," + al + ")"; ctx.lineWidth = 2; ctx.lineCap = "round";
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = i / 6 * TAU + tg.o, r0 = 14 + tg.age * 20, r1 = r0 + 12;
            ctx.moveTo(tg.x + Math.cos(a) * r0, tg.y + Math.sin(a) * r0); ctx.lineTo(tg.x + Math.cos(a) * r1, tg.y + Math.sin(a) * r1);
          }
          ctx.stroke();
        });
      }

      function loop(now) {
        if (!cv.isConnected) { raf = 0; return; }
        raf = requestAnimationFrame(loop);
        const dt = Math.min((now - last) / 1000, .05); last = now;
        webs.forEach(wb => { wb.age += dt; });
        tingles = tingles.filter(tg => (tg.age += dt) < .5);
        draw();
      }

      cv.addEventListener("pointerdown", e => {
        const r = cv.getBoundingClientRect();
        pushWeb(e.clientX - r.left, e.clientY - r.top);
      });
      cv.addEventListener("pointermove", e => {
        if (reduce) return;
        const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (lp && Math.hypot(x - lp[0], y - lp[1]) > 26 && tingles.length < 6) tingles.push({ x, y, age: 0, o: Math.random() });
        lp = [x, y];
      });
      new ResizeObserver(() => { build(); if (reduce) draw(); }).observe(cv);
      new IntersectionObserver(es => {
        if (reduce) return;
        if (es[0].isIntersecting && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
        if (!es[0].isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
      }).observe(cv);
      build();
      if (reduce) draw();
    }
  })();

  /* ============ Ordem para assistir: filtro e progresso ============ */
  const steps = [...document.querySelectorAll('.step')];
  const fCore = document.getElementById('f-core');
  const fAll = document.getElementById('f-all');
  const progText = document.getElementById('prog-text');
  const progBar = document.getElementById('prog-bar');
  const KEY = 'doomsday-vistos';
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { seen = {}; }
  let mode = 'core';

  steps.forEach(li => {
    const box = li.querySelector('input');
    box.checked = !!seen[box.dataset.key];
    box.addEventListener('change', () => {
      seen[box.dataset.key] = box.checked;
      try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* sem armazenamento */ }
      update();
    });
  });

  function update() {
    let total = 0, done = 0;
    steps.forEach(li => {
      const show = mode === 'all' || li.dataset.core === '1';
      li.hidden = !show;
      if (show) { total++; if (li.querySelector('input').checked) done++; }
    });
    progText.textContent = done + ' de ' + total + ' vistos';
    progBar.style.setProperty('--p', (total ? done / total * 100 : 0) + '%');
    fCore.setAttribute('aria-pressed', String(mode === 'core'));
    fAll.setAttribute('aria-pressed', String(mode === 'all'));
  }
  fCore.addEventListener('click', () => { mode = 'core'; update(); });
  fAll.addEventListener('click', () => { mode = 'all'; update(); });
  update();
})();
