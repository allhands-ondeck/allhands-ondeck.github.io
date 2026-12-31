"use strict";
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---- the bridge: boxes in metres, drawn in an axonometric view ---- */
  const px = (x, y) => (x - y) * 0.9, py = (x, y, z) => (x + y) * 0.33 - z;
  const poly = (pts, cls, g) => el("polygon", { class: cls, points: pts.map(p => px(p[0], p[1]).toFixed(2) + "," + py(...p).toFixed(2)).join(" ") }, g);
  function box(g, x, y, z, w, d, h) {
    const X = x + w, Y = y + d, Z = z + h;
    poly([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], "t", g);
    poly([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], "l", g);
    poly([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], "r", g);
  }
  const LIFT = { pier: 0, main: 3.2, cross: 6.0, slab: 8.6, side: 11.2 };
  const GIRDERS = [1.5, 4.5, 7.5, 10.5], BENTS = [1.2, 11, 20.8], LEN = 22;

  function drawBridge(svg) {
    svg.setAttribute("viewBox", "-11.4 -20.2 31.8 32.2");
    const part = {};
    for (const k of Object.keys(LIFT)) part[k] = el("g", { class: "part", "data-part": k }, svg);
    for (const x of BENTS) {
      box(part.pier, x - 0.6, 2.4, 0, 1.2, 1.2, 4.4);
      box(part.pier, x - 0.6, 8.4, 0, 1.2, 1.2, 4.4);
      box(part.pier, x - 0.6, 0.6, 4.4, 1.2, 10.8, 1.1);
    }
    for (const y of GIRDERS) box(part.main, 0, y - 0.22, 5.5, LEN, 0.44, 1.4);
    for (let i = 0; i < 3; i++) for (let x = 0.4; x < LEN; x += 3.47) box(part.cross, x, GIRDERS[i] + 0.22, 5.95, 0.36, 2.56, 0.95);
    box(part.slab, 0, 1.5, 6.9, LEN, 9, 0.32);
    for (let x = 0.8; x < LEN - 1; x += 2.7) poly([[x, 5.9, 7.22], [x + 1.5, 5.9, 7.22], [x + 1.5, 6.1, 7.22], [x, 6.1, 7.22]], "mark", part.slab);
    box(part.side, 0, 0, 6.9, LEN, 1.5, 0.32);
    box(part.side, 0, 0, 7.22, LEN, 0.25, 0.8);
    box(part.side, 0, 10.5, 6.9, LEN, 1.5, 0.32);
    box(part.side, 0, 11.75, 7.22, LEN, 0.25, 0.8);
    return (f, hold = 0) => {    /* hold: the height that stays put while the rest moves */
      for (const k in part) part[k].style.transform = `translateY(${((hold - LIFT[k]) * f).toFixed(2)}px)`;
      part.cross.style.opacity = f < 0.12 ? 0 : 1;    /* hidden under the deck once assembled */
    };
  }

  const heroSvg = document.getElementById("heroBridge");
  const setHero = drawBridge(heroSvg);
  heroSvg.setAttribute("viewBox", "-11.4 -9.6 31.8 21.4");
  if (still) setHero(0);
  else { setHero(0.5, LIFT.side); setTimeout(() => setHero(0), 450); }

  const stageSvg = document.getElementById("stageBridge");
  const setStage = drawBridge(stageSvg);
  setStage(1);
  stageSvg.classList.add("pick");
  const steps = [...document.querySelectorAll(".element")];
  const pick = k => stageSvg.querySelectorAll(".part").forEach(g => g.classList.toggle("on", g.dataset.part === k));
  pick(steps[0].dataset.part);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) pick(e.target.dataset.part); }),
    { rootMargin: "-55% 0px -44% 0px" });
  steps.forEach(s => io.observe(s));

  /* ---- scroll-linked scenes ---- */
  const aim = document.getElementById("aim"), aimP = aim.querySelector("p");
  const text = aimP.textContent.trim().replace(/\s+/g, " ");
  aimP.textContent = "";
  const words = text.split(" ").map((w, i, a) => {
    const s = document.createElement("span");
    s.textContent = w;
    aimP.append(s, i < a.length - 1 ? " " : "");
    return s;
  });
  const left = document.getElementById("pieceA"), right = document.getElementById("pieceB"), puzzle = document.getElementById("puzzle");
  function frame() {
    queued = false;
    const vh = innerHeight;
    const pr = puzzle.getBoundingClientRect(), ar = aim.getBoundingClientRect();
    const p = clamp((vh * 0.95 - pr.top) / (vh * 0.6), 0, 1), gap = 95 * (1 - p) * (1 - p);
    left.setAttribute("transform", `translate(${-gap} 0)`);
    right.setAttribute("transform", `translate(${gap} 0)`);
    const run = Math.max(1, ar.height - vh);
    const q = ar.height < vh * 1.3 ? 1 : clamp((-ar.top + vh * 0.35) / run, 0, 1);
    const lit = q * words.length * 1.12;
    words.forEach((w, i) => { w.style.opacity = i < lit ? 1 : 0.24; });
  }
  let queued = false;
  if (!still) {
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    frame();
  }

  /* ---- trade-off chart: optimizer output for a 14 m, two-lane bridge ---- */
  const usd = v => "$" + Math.round(v).toLocaleString("en-US");
  const tonnes = v => (v / 1000).toFixed(1) + " t";
  const svg = document.getElementById("front"), read = document.getElementById("frontRead"), D = window.FRONT;
  function chart() {
    const W = Math.max(330, svg.parentNode.clientWidth - 40), small = W < 560, H = small ? 330 : 440;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const m = { l: 52, r: 12, t: 14, b: 48 };
    const X = v => m.l + (v - 24000) / 9000 * (W - m.l - m.r), Y = v => H - m.b - (v - 40000) / 35000 * (H - m.t - m.b);
    for (let c = 24000; c <= 33000; c += small ? 3000 : 1000) el("text", { x: X(c), y: H - m.b + 22, "text-anchor": "middle" }, svg).textContent = "$" + c / 1000 + "k";
    for (let b = 40000; b <= 75000; b += 10000) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(b), y2: Y(b), stroke: "#5d3c28" }, svg);
      el("text", { x: m.l - 10, y: Y(b) + 5, "text-anchor": "end" }, svg).textContent = b / 1000 + " t";
    }
    el("text", { x: (m.l + W - m.r) / 2, y: H - 4, "text-anchor": "middle" }, svg).textContent = "Cost";
    for (const [c, b] of D.cloud) if (c <= 33000 && b <= 75000) el("circle", { cx: X(c), cy: Y(b), r: 3.4, fill: "#a58a6c", opacity: 0.55 }, svg);
    el("path", { d: D.front.map((p, i) => (i ? "L" : "M") + X(p.c) + " " + Y(p.b)).join(""), fill: "none", stroke: "#f0b061", "stroke-width": 2 }, svg);
    D.front.forEach((p, i) => el("circle", { class: "dot", cx: X(p.c), cy: Y(p.b), r: 6, fill: "#f0b061", stroke: "#35190d", "stroke-width": 2, "data-i": i }, svg));
    const ring = el("circle", { r: 11, fill: "none", stroke: "#fff5e6", "stroke-width": 2 }, svg);
    const show = i => {
      const p = D.front[i];
      ring.setAttribute("cx", X(p.c)); ring.setAttribute("cy", Y(p.b));
      read.textContent = `${usd(p.c)} and ${tonnes(p.b)} CO₂e: a ${p.h} × ${p.w} mm girder, concrete ${p.fc} MPa, steel ${p.fy} MPa`;
    };
    const near = e => {
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      let best = 0, bd = 1e9;
      D.front.forEach((p, i) => { const d = Math.hypot(X(p.c) - x, Y(p.b) - y); if (d < bd) { bd = d; best = i; } });
      if (bd < 90) { slider.value = best; show(best); }
    };
    svg.onpointermove = near; svg.onpointerdown = near;
    slider.oninput = () => show(+slider.value);
    show(+slider.value);
  }
  const slider = document.getElementById("frontPick");
  slider.max = D.front.length - 1; slider.value = D.front.length - 2;
  document.getElementById("frontRows").innerHTML = D.front.map(p =>
    `<tr><td>${usd(p.c)}</td><td>${tonnes(p.b)}</td><td>${p.h} × ${p.w} mm</td><td>${p.fc} MPa</td><td>${p.fy} MPa</td></tr>`).join("");
  let cw = 0;
  new ResizeObserver(() => { const w = svg.parentNode.clientWidth; if (w !== cw) { cw = w; chart(); } }).observe(svg.parentNode);
})();
