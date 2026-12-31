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
  /* the scenes glide after the scroll position, so a mouse wheel moves them as smoothly as a trackpad */
  let join = -1, light = -1, last = 0, moving = false;
  const goal = () => {
    const vh = innerHeight, pr = puzzle.getBoundingClientRect(), ar = aim.getBoundingClientRect();
    return [clamp((vh * 0.95 - pr.top) / (vh * 0.6), 0, 1),
      ar.height < vh * 1.3 ? 1 : clamp((-ar.top + vh * 0.35) / Math.max(1, ar.height - vh), 0, 1)];
  };
  const paint = () => {
    const gap = 95 * (1 - join) * (1 - join), lit = light * (words.length + 4) * 1.08;
    left.setAttribute("transform", `translate(${(-gap).toFixed(2)} 0)`);
    right.setAttribute("transform", `translate(${gap.toFixed(2)} 0)`);
    words.forEach((w, i) => { w.style.opacity = (0.24 + 0.76 * clamp((lit - i) / 4, 0, 1)).toFixed(3); });
  };
  const frame = now => {
    const [p, q] = goal(), k = 1 - Math.exp(-Math.min(50, now - last) / 110);
    last = now;
    join += (p - join) * k; light += (q - light) * k;
    moving = Math.abs(p - join) > 0.0005 || Math.abs(q - light) > 0.0005;
    if (!moving) { join = p; light = q; }
    paint();
    if (moving) requestAnimationFrame(frame);
  };
  if (!still) {
    const ask = () => {
      if (moving) return;
      const [p, q] = goal();
      if (p === join && q === light) return;    /* nothing to move in this part of the page */
      moving = true; last = performance.now(); requestAnimationFrame(frame);
    };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    [join, light] = goal(); paint();
  }

  /* ---- trade-off chart: optimizer output for a 50 m, three-lane bridge ---- */
  const usd = v => "$" + Math.round(v).toLocaleString("en-US");
  const tonnes = v => (v / 1000).toFixed(1) + " t";
  const svg = document.getElementById("front"), read = document.getElementById("frontRead"), D = window.FRONT;
  function chart() {
    const W = Math.max(330, svg.parentNode.clientWidth - 40), small = W < 560, H = small ? 330 : 440;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const m = { l: 52, r: 12, t: 14, b: 48 };
    const X = v => m.l + (v - 140000) / 20000 * (W - m.l - m.r), Y = v => H - m.b - (v - 245000) / 40000 * (H - m.t - m.b);
    for (let c = 140000; c <= 160000; c += small ? 10000 : 5000) el("text", { x: X(c), y: H - m.b + 22, "text-anchor": "middle" }, svg).textContent = "$" + c / 1000 + "k";
    for (let b = 250000; b <= 280000; b += 10000) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(b), y2: Y(b), stroke: "#5d3c28" }, svg);
      el("text", { x: m.l - 10, y: Y(b) + 5, "text-anchor": "end" }, svg).textContent = b / 1000 + " t";
    }
    el("text", { x: (m.l + W - m.r) / 2, y: H - 4, "text-anchor": "middle" }, svg).textContent = "Cost";
    for (const [c, b] of D.cloud) if (c <= 160000 && b <= 285000) el("circle", { cx: X(c), cy: Y(b), r: 3.4, fill: "#a58a6c", opacity: 0.55 }, svg);
    el("path", { d: D.options.filter(p => p.best).map((p, i) => (i ? "L" : "M") + X(p.c) + " " + Y(p.b)).join(""), fill: "none", stroke: "#f0b061", "stroke-width": 2 }, svg);
    [...D.options].reverse().forEach(p => el("circle", { class: "dot", cx: X(p.c), cy: Y(p.b), r: 6, fill: p.best ? "#f0b061" : "#35190d", stroke: p.best ? "#35190d" : "#f0b061", "stroke-width": p.best ? 2 : 2.5 }, svg));
    const ring = el("circle", { r: 11, fill: "none", stroke: "#fff5e6", "stroke-width": 2 }, svg);
    const spot = v => {    /* a point on the way from one option to the next */
      const i = Math.min(Math.floor(v), D.options.length - 1), p = D.options[i], n = D.options[Math.min(i + 1, D.options.length - 1)], f = v - i;
      return [X(p.c + (n.c - p.c) * f), Y(p.b + (n.b - p.b) * f)];
    };
    const place = ([x, y]) => { ring.setAttribute("cx", x); ring.setAttribute("cy", y); at = [x, y]; };
    const tell = i => {
      if (read.dataset.i === String(i)) return;
      const p = D.options[i];
      read.dataset.i = i;
      slider.setAttribute("aria-valuetext", `Option ${i + 1} of ${D.options.length}`);
      read.textContent = `Option ${i + 1} of ${D.options.length}, ${p.best ? "a best trade-off" : "near-best"}: ${usd(p.c)} and ${tonnes(p.b)} CO₂e. ${p.s} spans, ${p.g} girders of ${p.h} × ${p.w} mm, ${p.x} cross-girders per span.`;
    };
    let at, trip = 0, aimed = Math.round(slider.value);
    const go = i => {    /* glide to an option */
      if (i === aimed && (trip || +slider.value === i)) return;
      aimed = i; tell(i); cancelAnimationFrame(trip); trip = 0;
      const from = at, v0 = +slider.value, to = spot(i), t0 = performance.now();
      const step = now => {
        const t = still ? 1 : clamp((now - t0) / 280, 0, 1), e = 1 - (1 - t) ** 3;
        place([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]);
        slider.value = v0 + (i - v0) * e;
        trip = t < 1 ? requestAnimationFrame(step) : 0;
      };
      step(t0);
    };
    const near = e => {
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      let best = 0, bd = 1e9;
      D.options.forEach((p, i) => { const d = Math.hypot(X(p.c) - x, Y(p.b) - y); if (d < bd) { bd = d; best = i; } });
      if (bd < 90) go(best);
    };
    svg.onpointermove = near; svg.onpointerdown = near;
    slider.oninput = () => { cancelAnimationFrame(trip); trip = 0; aimed = Math.round(slider.value); place(spot(+slider.value)); tell(aimed); };
    slider.onchange = () => go(Math.round(slider.value));    /* settle on the nearest option when let go */
    slider.onkeydown = e => {
      const end = D.options.length - 1;
      const to = { ArrowRight: aimed + 1, ArrowUp: aimed + 1, ArrowLeft: aimed - 1, ArrowDown: aimed - 1, PageUp: aimed + 3, PageDown: aimed - 3, Home: 0, End: end }[e.key];
      if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault(); go(clamp(to, 0, end));
    };
    place(spot(aimed)); slider.value = aimed; tell(aimed);
  }
  const slider = document.getElementById("frontPick");
  slider.max = D.options.length - 1; slider.value = 1;
  document.getElementById("frontRows").innerHTML = D.options.map(p =>
    `<tr><td>${p.best ? "Best trade-off" : "Near-best"}</td><td>${usd(p.c)}</td><td>${tonnes(p.b)}</td><td>${p.s}</td><td>${p.g}</td><td>${p.x} per span</td><td>${p.h} × ${p.w} mm</td><td>${p.fc} MPa</td><td>${p.fy} MPa</td></tr>`).join("");
  let cw = 0;
  new ResizeObserver(() => { const w = svg.parentNode.clientWidth; if (w !== cw) { cw = w; chart(); } }).observe(svg.parentNode);

  /* ---- enlarge a figure without leaving the page ---- */
  const viewer = document.getElementById("viewer");
  if (viewer.showModal) {
    const big = viewer.querySelector("img"), note = viewer.querySelector("p");
    document.querySelectorAll("a.zoom").forEach(a => a.addEventListener("click", e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const img = a.querySelector("img"), cap = a.closest("figure") && a.closest("figure").querySelector("figcaption");
      big.src = a.href; big.alt = img.alt;
      const w = +img.getAttribute("width");    /* small figures open at up to twice their size, still easy to follow on a phone */
      big.style.width = Math.round(w < 720 ? Math.min(2 * w, Math.max(w, 1.7 * innerWidth)) : w) + "px";
      note.textContent = cap ? cap.textContent : "";
      viewer.showModal();
      viewer.querySelector(".pan").scrollTo(0, 0);
    }));
    viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });
    /* one finger moves the picture, never the page behind it */
    const pan = viewer.querySelector(".pan");
    viewer.addEventListener("touchmove", e => {
      const moves = pan.scrollHeight > pan.clientHeight + 1 || pan.scrollWidth > pan.clientWidth + 1;
      if (e.touches.length === 1 && !(moves && pan.contains(e.target))) e.preventDefault();
    }, { passive: false });
  }

  /* ---- a direct link to a chapter lands on it, even if the page grew while loading ---- */
  const glide = () => document.documentElement.classList.add("glide");    /* smooth jumps only once the page has landed */
  let moved = false;
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(t => addEventListener(t, () => { moved = true; }, { once: true, passive: true }));
  const nav = performance.getEntriesByType("navigation")[0];
  const land = tries => {
    const to = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!to || moved || (nav && nav.type === "back_forward")) return glide();
    to.scrollIntoView();
    if (tries) setTimeout(() => land(tries - 1), 250); else glide();
  };
  addEventListener("load", () => setTimeout(() => land(2), 60));
})();
