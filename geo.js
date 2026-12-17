// ============================================================
//  שאלות גאומטריה/טריגונומטריה: שרטוט + כמה סעיפים
//  type: "geo"
//    level: 3 | 4               - רמת בגרות (מוצג כתגית)
//    q: "..."                   - נתוני השאלה
//    figure: {
//      points: { A: [x, y], ... }        - קואורדינטות (y למעלה)
//      segments: [["A","B"], ...]         - צלעות וקטעים
//      right: [["A","C","B"], ...]        - זווית ישרה בקודקוד האמצעי
//      angles: [{ at: "A", from: "C", to: "B", label: "35°" }]
//      labels: [{ on: ["A","B"], text: "10" }]  - כיתוב על קטע
//      aux: { segments: [...], points: [...], right: [...] }  - בניית עזר (מוצגת בלחיצה)
//    }
//    parts: [
//      { q, answer: 5.74, unit: "ס\"מ", hint, solution, mistakes: [[ערך שגוי, "רמז"]] }   - הקלדת מספר
//      { q, options: ["$...$", ...], answer: 0, hints: [...], solution }                   - בחירה
//    ]
// ============================================================
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  };
  const LETTERS = ["A", "B", "C", "D", "E"];

  // תשובה מספרית: מקבלים פסיק או נקודה, וסטייה קטנה בגלל עיגול
  const parseNum = (s) => {
    const t = String(s).replace(/,/g, ".").replace(/[^\d.\-]/g, "");
    if (!t || t === "-" || t === ".") return NaN;
    return Number(t);
  };
  const close = (v, ans) => Math.abs(v - ans) <= Math.max(0.051, Math.abs(ans) * 0.006);
  const fmt = (n) => String(Math.round(n * 100) / 100);

  // ---------- שרטוט ----------
  function drawFigure(fig, showAux) {
    const W = 460, H = 320, PAD = 42;
    const pts = { ...fig.points, ...((showAux && fig.aux && fig.aux.points) || {}) };
    const all = Object.values(pts);
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = Math.min((W - 2 * PAD) / (maxX - minX || 1), (H - 2 * PAD) / (maxY - minY || 1));
    const offX = (W - (maxX - minX) * sc) / 2, offY = (H - (maxY - minY) * sc) / 2;
    const P = (name) => {
      const p = pts[name];
      return [offX + (p[0] - minX) * sc, H - (offY + (p[1] - minY) * sc)];
    };
    // מרכז הצורה - כדי למקם כיתובים "החוצה"
    const main = Object.keys(fig.points).map(P);
    const cx = main.reduce((s, p) => s + p[0], 0) / main.length;
    const cy = main.reduce((s, p) => s + p[1], 0) / main.length;

    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "geo-fig", role: "img" });
    const line = (a, b, cls) => {
      const [x1, y1] = P(a), [x2, y2] = P(b);
      svg.append(svgEl("line", { x1, y1, x2, y2, class: cls }));
    };
    const rightMark = ([a, v, b], cls) => {
      const [vx, vy] = P(v), [ax, ay] = P(a), [bx, by] = P(b);
      const u = (x, y) => { const L = Math.hypot(x, y) || 1; return [x / L, y / L]; };
      const [ux, uy] = u(ax - vx, ay - vy), [wx, wy] = u(bx - vx, by - vy);
      const s = 12;
      svg.append(svgEl("path", {
        d: `M${vx + ux * s} ${vy + uy * s} L${vx + (ux + wx) * s} ${vy + (uy + wy) * s} L${vx + wx * s} ${vy + wy * s}`,
        class: "geo-right " + (cls || ""),
      }));
    };
    const angleArc = ({ at, from, to, label }, cls) => {
      const [vx, vy] = P(at), [ax, ay] = P(from), [bx, by] = P(to);
      let a1 = Math.atan2(ay - vy, ax - vx), a2 = Math.atan2(by - vy, bx - vx);
      let d = a2 - a1;
      while (d <= -Math.PI) d += 2 * Math.PI;
      while (d > Math.PI) d -= 2 * Math.PI;
      const r = 24;
      const sx = vx + r * Math.cos(a1), sy = vy + r * Math.sin(a1);
      const ex = vx + r * Math.cos(a1 + d), ey = vy + r * Math.sin(a1 + d);
      svg.append(svgEl("path", { d: `M${sx} ${sy} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${ex} ${ey}`, class: "geo-arc " + (cls || "") }));
      if (label) {
        const m = a1 + d / 2, R = r + 16;
        svg.append(svgEl("text", { x: vx + R * Math.cos(m), y: vy + R * Math.sin(m), class: "geo-angle-label" }, label));
      }
    };
    const segLabel = ({ on: [a, b], text }, cls) => {
      const [x1, y1] = P(a), [x2, y2] = P(b);
      // מיקום הכיתוב לאורך הקטע: האמצע, אלא אם יש שם נקודה אחרת (אז זזים הצידה)
      const others = Object.keys(pts).filter((n) => n !== a && n !== b).map(P);
      const best = [0.5, 0.35, 0.65, 0.25, 0.75].map((t) => {
        const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
        const d = Math.min(Infinity, ...others.map(([ox, oy]) => Math.hypot(ox - x, oy - y)));
        return { x, y, d };
      }).find((c) => c.d > 34) || { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
      const mx = best.x, my = best.y;
      let nx = -(y2 - y1), ny = x2 - x1;
      const L = Math.hypot(nx, ny) || 1;
      nx /= L; ny /= L;
      if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; } // החוצה מהצורה
      svg.append(svgEl("text", { x: mx + nx * 15, y: my + ny * 15, class: "geo-seg-label " + (cls || "") }, text));
    };

    (fig.segments || []).forEach(([a, b]) => line(a, b, "geo-seg"));
    if (showAux && fig.aux) {
      (fig.aux.segments || []).forEach(([a, b]) => line(a, b, "geo-aux"));
      (fig.aux.right || []).forEach((r) => rightMark(r, "aux"));
      (fig.aux.labels || []).forEach((l) => segLabel(l, "aux"));
    }
    (fig.right || []).forEach((r) => rightMark(r));
    (fig.angles || []).forEach((a) => angleArc(a));
    (fig.labels || []).forEach((l) => segLabel(l));
    // קודקודים ושמות
    for (const name of Object.keys(pts)) {
      const [x, y] = P(name);
      svg.append(svgEl("circle", { cx: x, cy: y, r: 3.2, class: "geo-pt" }));
      let dx = x - cx, dy = y - cy;
      const L = Math.hypot(dx, dy) || 1;
      dx /= L; dy /= L;
      svg.append(svgEl("text", { x: x + dx * 16, y: y + dy * 16, class: "geo-pt-label" }, name));
    }
    return svg;
  }

  // ---------- גרף של פונקציות (figure.plot) ----------
  // plot: { x: [-4, 6], y: [-2, 8], step: 1,
  //   curves: [{ f: x => Math.abs(x - 1), cls: "c1" | "c2" | "c3" | "ghost", label: "y = |x - 1|", at: 4, after: 0 }],
  //   points: [{ x: 1, y: 0, label: "(1, 0)", after: 1 }],
  //   vlines: [{ x: 2, after: 0 }]                     - אסימפטוטה אנכית
  //   shade: [{ from: -1, to: 3, after: 2 }]           - תחום פתרון על ציר x (אפשר -Infinity / Infinity)
  //   k: { min: -1, max: 6, step: 0.5, value: 2 }      - ישר y = k עם מכוון
  //   k: { name: "m", line: "y = x + m", f: (x, m) => x + m, ... }  - ישר אחר שתלוי בפרמטר
  // }
  // after: i - הפריט מופיע רק אחרי שסעיף i נפתר (מתחילים מ-0)
  function drawPlot(plot, stage, kVal, mini) {
    const W = mini ? 230 : 460, H = mini ? 170 : 360, PAD = mini ? 8 : 30;
    const [x0, x1] = plot.x, [y0, y1] = plot.y;
    const X = (x) => PAD + ((x - x0) / (x1 - x0)) * (W - 2 * PAD);
    const Y = (y) => H - PAD - ((y - y0) / (y1 - y0)) * (H - 2 * PAD);
    const vis = (it) => it.after == null || stage > it.after;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "plot abs-plot" + (mini ? " mini" : ""), role: "img" });
    const cid = "clip" + Math.random().toString(36).slice(2, 8);
    const defs = svgEl("defs");
    const cp = svgEl("clipPath", { id: cid });
    cp.append(svgEl("rect", { x: PAD, y: PAD, width: W - 2 * PAD, height: H - 2 * PAD }));
    defs.append(cp);
    svg.append(defs);

    // רשת וצירים
    const step = plot.step || ((x1 - x0) > 16 ? 2 : 1);
    const ystep = plot.ystep || ((y1 - y0) > 16 ? 2 : 1);
    const grid = svgEl("g", { class: "grid" });
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) grid.append(svgEl("line", { x1: X(x), y1: PAD, x2: X(x), y2: H - PAD }));
    for (let y = Math.ceil(y0 / ystep) * ystep; y <= y1; y += ystep) grid.append(svgEl("line", { x1: PAD, y1: Y(y), x2: W - PAD, y2: Y(y) }));
    svg.append(grid);

    // תחומי פתרון
    (plot.shade || []).filter(vis).forEach((s) => {
      const a = X(Math.max(s.from, x0)), b = X(Math.min(s.to, x1));
      svg.append(svgEl("rect", { x: a, y: PAD, width: Math.max(0, b - a), height: H - 2 * PAD, class: "abs-shade" }));
      if (y0 <= 0 && y1 >= 0) svg.append(svgEl("line", { x1: a, y1: Y(0), x2: b, y2: Y(0), class: "abs-shade-line" }));
    });

    const axes = svgEl("g", { class: "axes" });
    if (y0 <= 0 && y1 >= 0) axes.append(svgEl("line", { x1: PAD, y1: Y(0), x2: W - PAD, y2: Y(0) }));
    if (x0 <= 0 && x1 >= 0) axes.append(svgEl("line", { x1: X(0), y1: PAD, x2: X(0), y2: H - PAD }));
    svg.append(axes);
    if (!mini) {
      const ticks = svgEl("g", { class: "ticks" });
      const yAx = y0 <= 0 && y1 >= 0 ? Y(0) : H - PAD;
      const xAx = x0 <= 0 && x1 >= 0 ? X(0) : PAD;
      const tstep = step * ((x1 - x0) / step > 12 ? 2 : 1);
      const tystep = ystep * ((y1 - y0) / ystep > 12 ? 2 : 1);
      for (let x = Math.ceil(x0 / tstep) * tstep; x <= x1 - 0.01; x += tstep)
        if (Math.abs(x) > 1e-9 && x > x0 + 0.01) ticks.append(svgEl("text", { x: X(x), y: yAx + 15, "text-anchor": "middle" }, String(+x.toFixed(2))));
      for (let y = Math.ceil(y0 / tystep) * tystep; y <= y1 - 0.01; y += tystep)
        if (Math.abs(y) > 1e-9 && y > y0 + 0.01) ticks.append(svgEl("text", { x: xAx - 6, y: Y(y) + 5, "text-anchor": "end" }, String(+y.toFixed(2))));
      ticks.append(svgEl("text", { x: W - PAD + 4, y: yAx - 8, class: "axis-name", "text-anchor": "end" }, "x"));
      ticks.append(svgEl("text", { x: xAx + 8, y: PAD + 4, class: "axis-name" }, "y"));
      svg.append(ticks);
    }

    const inner = svgEl("g", { "clip-path": `url(#${cid})` });
    svg.append(inner);
    (plot.vlines || []).filter(vis).forEach((v) =>
      inner.append(svgEl("line", { x1: X(v.x), y1: PAD, x2: X(v.x), y2: H - PAD, class: "abs-asym" })));

    // עקומה: דוגמים נקודות ושוברים את הקו באסימפטוטות
    const curvePath = (f) => {
      const N = mini ? 300 : 900, span = y1 - y0, lo = y0 - span, hi = y1 + span;
      let d = "", pen = false, prev = null;
      for (let i = 0; i <= N; i++) {
        const x = x0 + ((x1 - x0) * i) / N;
        let y = f(x);
        if (!Number.isFinite(y) || (prev != null && Math.abs(y - prev) > span * 1.5)) { pen = false; prev = Number.isFinite(y) ? y : null; if (!Number.isFinite(y)) continue; }
        prev = y;
        y = Math.max(lo, Math.min(hi, y));
        d += (pen ? "L" : "M") + X(x).toFixed(2) + " " + Y(y).toFixed(2);
        pen = true;
      }
      return d;
    };
    const labels = [];
    (plot.curves || []).filter(vis).forEach((c) => {
      inner.append(svgEl("path", { d: curvePath(c.f), class: "abs-curve " + (c.cls || "c1") }));
      if (c.label && !mini) labels.push(c);
    });
    if (plot.k && kVal != null) {
      if (plot.k.f) inner.append(svgEl("path", { d: curvePath((x) => plot.k.f(x, kVal)), class: "abs-curve kline" }));
      else inner.append(svgEl("line", { x1: PAD, y1: Y(kVal), x2: W - PAD, y2: Y(kVal), class: "abs-curve kline" }));
    }
    (plot.points || []).filter(vis).forEach((p) => {
      svg.append(svgEl("circle", { cx: X(p.x), cy: Y(p.y), r: mini ? 3 : 4.5, class: "abs-pt" + (p.open ? " open" : "") }));
      if (p.label && !mini) {
        const right = X(p.x) < W - 90;
        svg.append(svgEl("text", { x: X(p.x) + (right ? 8 : -8), y: Y(p.y) + (p.below ? 18 : -9), class: "pt-label", "text-anchor": right ? "start" : "end" }, p.label));
      }
    });
    labels.forEach((c) => {
      const yv = Math.max(y0 + 0.5, Math.min(y1 - 0.5, c.f(c.at)));
      svg.append(svgEl("text", { x: X(c.at), y: Y(yv) - 10 + (c.dy || 0), class: "pt-label curve-label " + (c.cls || "c1"), "text-anchor": "middle" }, c.label));
    });
    return svg;
  }

  // ---------- שאלות הוראות ויזואליות (figure.puzzle) ----------
  // wheel: { n: 6, tris: [[3, 8, 1], ...], arrow: "ccw" | "cw" }   - מצולע שמחולק ל-n משולשים (המשולש הראשון למעלה, ואחריו עם כיוון השעון)
  // nodes: { "א": { at: [עמודה, שורה], nums: [2, 5], start: true } }, edges: [["א", "ב"], ["ב", "ג", "dashed"]]
  // grid: { cells: [["א\n→2", ...], ...], start: [שורה, עמודה] }
  function drawPuzzle(pz) {
    const mid = "m" + Math.random().toString(36).slice(2, 8);
    const marker = () => {
      const defs = svgEl("defs");
      const m = svgEl("marker", { id: mid, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
      m.append(svgEl("path", { d: "M0 0 L10 5 L0 10 z", class: "pz-head" }));
      defs.append(m);
      return defs;
    };

    if (pz.wheel) {
      const { n, tris, arrow } = pz.wheel;
      const W = 460, H = 390, cx = 230, cy = 220, R = 158;
      const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "geo-fig pz", role: "img" });
      svg.append(marker());
      const V = [];
      for (let i = 0; i < n; i++) {
        const a = ((-90 - 180 / n + (i * 360) / n) * Math.PI) / 180;
        V.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
      }
      svg.append(svgEl("polygon", { points: V.map((p) => p.join(",")).join(" "), class: "pz-outline" }));
      V.forEach(([x, y]) => svg.append(svgEl("line", { x1: cx, y1: cy, x2: x, y2: y, class: "pz-line" })));
      const SLOTS = [[0.19, 0.405, 0.405], [0.56, 0.22, 0.22], [0.19, 0.62, 0.19], [0.19, 0.19, 0.62], [0.38, 0.43, 0.19], [0.38, 0.19, 0.43]];
      tris.forEach((nums, i) => {
        const A = V[i], B = V[(i + 1) % n];
        nums.forEach((v, j) => {
          const [wc, w1, w2] = SLOTS[j];
          svg.append(svgEl("text", { x: wc * cx + w1 * A[0] + w2 * B[0], y: wc * cy + w1 * A[1] + w2 * B[1], class: "pz-num" }, String(v)));
        });
      });
      if (arrow) {
        const ccw = arrow === "ccw";
        const [x1, x2] = ccw ? [cx + 75, cx - 75] : [cx - 75, cx + 75];
        svg.append(svgEl("path", { d: `M${x1} 52 Q${cx} 0 ${x2} 52`, class: "pz-arrow", "marker-end": `url(#${mid})` }));
      }
      return svg;
    }

    if (pz.nodes) {
      const N = pz.nodes, r = 44, gx = 165, gy = 135, mx = 70, my = 82;
      const P = (k) => [mx + N[k].at[0] * gx, my + N[k].at[1] * gy];
      const cols = Math.max(...Object.values(N).map((v) => v.at[0])), rows = Math.max(...Object.values(N).map((v) => v.at[1]));
      const W = 2 * mx + cols * gx, H = 2 * my + rows * gy - 10;
      const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "geo-fig pz", role: "img" });
      svg.append(marker());
      const has = (a, b) => pz.edges.some((e) => e[0] === a && e[1] === b);
      pz.edges.forEach(([a, b, style]) => {
        const [x1, y1] = P(a), [x2, y2] = P(b);
        const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
        const off = has(b, a) ? 9 : 0, ox = -uy * off, oy = ux * off;
        svg.append(svgEl("line", {
          x1: x1 + ux * (r + 3) + ox, y1: y1 + uy * (r + 3) + oy, x2: x2 - ux * (r + 4) + ox, y2: y2 - uy * (r + 4) + oy,
          class: "pz-edge" + (style === "dashed" ? " dashed" : ""), "marker-end": `url(#${mid})`,
        }));
      });
      const NS_ = [[-17, 4], [8, 25], [19, 3], [-10, -19]];
      for (const k of Object.keys(N)) {
        const [x, y] = P(k), node = N[k];
        svg.append(svgEl("circle", { cx: x, cy: y, r, class: "pz-node" + (node.start ? " start" : "") }));
        svg.append(svgEl("text", { x: x + 14, y: y - 20, class: "pz-letter" }, k));
        (node.nums || []).forEach((v, j) => svg.append(svgEl("text", { x: x + NS_[j][0], y: y + NS_[j][1], class: "pz-num small" }, String(v))));
        if (node.start) svg.append(svgEl("text", { x, y: y - r - 12, class: "pz-start-label" }, "התחלה"));
      }
      return svg;
    }

    if (pz.grid) {
      const { cells, start } = pz.grid, S = 84, M = 14;
      const rows = cells.length, cols = cells[0].length;
      const svg = svgEl("svg", { viewBox: `0 0 ${cols * S + 2 * M} ${rows * S + 2 * M}`, class: "geo-fig pz", role: "img" });
      cells.forEach((row, i) => row.forEach((c, j) => {
        const x = M + j * S, y = M + i * S;
        const st = start && start[0] === i && start[1] === j;
        svg.append(svgEl("rect", { x, y, width: S, height: S, class: "pz-cell" + (st ? " start" : "") }));
        const [main, sub] = String(c).split("\n");
        svg.append(svgEl("text", { x: x + S / 2, y: y + (sub ? S * 0.38 : S / 2), class: "pz-num" }, main));
        if (sub) svg.append(svgEl("text", { x: x + S / 2, y: y + S * 0.72, class: "pz-sub" }, sub));
        if (st) svg.append(svgEl("text", { x: x + 12, y: y + 14, class: "pz-star" }, "★"));
      }));
      return svg;
    }
    return svgEl("svg");
  }

  // ---------- שאלה ----------
  function mount(root, q, ctx) {
    const { el, rich } = ctx;
    let auxShown = false;
    let current = 0;
    const plot = q.figure.plot;
    let kVal = plot && plot.k ? plot.k.value : null;
    const figWrap = el("div", { class: "geo-fig-wrap" });
    const renderFig = () => figWrap.replaceChildren(
      plot ? drawPlot(plot, current, kVal, false) : q.figure.puzzle ? drawPuzzle(q.figure.puzzle) : drawFigure(q.figure, auxShown));
    renderFig();

    // מכוון לישר y = k
    let kBox = null;
    if (plot && plot.k) {
      const kn = plot.k.name || "k";
      const kOut = el("b", { class: "k-val", dir: "ltr" }, kn + " = " + kVal);
      const range = el("input", {
        type: "range", min: plot.k.min, max: plot.k.max, step: plot.k.step || 0.5, value: kVal,
        "aria-label": kn,
        oninput: (e) => { kVal = Number(e.target.value); kOut.textContent = kn + " = " + kVal; renderFig(); },
      });
      kBox = el("div", { class: "k-box" }, el("span", {}, "הזיזו את הישר ", el("bdi", { dir: "ltr" }, plot.k.line || "y = k"), ":"), range, kOut);
    }

    const auxBtn = q.figure.aux
      ? el("button", {
          class: "btn secondary aux-btn",
          onclick: () => {
            auxShown = !auxShown;
            renderFig();
            auxBtn.textContent = auxShown ? "הסתרת בניית העזר" : "💡 רמז: בניית עזר";
          },
        }, "💡 רמז: בניית עזר")
      : null;

    const results = []; // לכל סעיף: { firstOk, attempts, first }
    const partEls = [];
    const ansText = (p) => p.graphs ? "גרף " + LETTERS[p.answer] : p.options ? p.options[p.answer]
      : Array.isArray(p.answer) ? p.answer.map(fmt).join(", ") : fmt(p.answer);

    function partDone() {
      current++;
      if (plot) renderFig();
      if (current < q.parts.length) {
        partEls[current].classList.remove("locked");
        const inp = partEls[current].querySelector("input");
        if (inp) inp.focus();
        return;
      }
      const allFirst = results.every((r) => r.firstOk);
      const firstAnswers = results.map((r, i) => `${String.fromCharCode(1488 + i)}. ${r.first}`).join(" · ");
      ctx.onSolved({
        q: q.q,
        correct: allFirst,
        attempts: allFirst ? 1 : 2,
        userAnswerText: firstAnswers,
        correctText: q.parts.map((p, i) => `${String.fromCharCode(1488 + i)}. ${ansText(p)}`).join(" · "),
      });
    }

    q.parts.forEach((p, i) => {
      const res = { firstOk: false, attempts: 0, first: null };
      results.push(res);
      const fb = el("div", { "aria-live": "polite" });
      const heb = String.fromCharCode(1488 + i); // א, ב, ג...
      let body;

      const solved = (answerText) => {
        res.attempts++;
        if (res.first === null) { res.first = answerText; res.firstOk = true; }
        fb.replaceChildren(
          el("div", { class: "feedback good" },
            el("strong", {}, res.attempts === 1 ? "✓ נכון!" : `✓ נכון! (בניסיון ה-${res.attempts})`),
            p.solution ? el("div", { class: "explain" }, rich(p.solution)) : null)
        );
        partDone();
      };
      const wrong = (answerText, msg) => {
        res.attempts++;
        if (res.first === null) res.first = answerText;
        const showSol = res.attempts >= 2 && p.solution;
        fb.replaceChildren(...[
          el("div", { class: "hint-box" }, el("strong", {}, "💡 רמז: "), rich(msg || p.hint || "בדקו שוב את החישוב.")),
          showSol ? el("button", {
            class: "btn secondary sol-btn",
            onclick: (e) => {
              e.target.remove();
              fb.append(el("div", { class: "feedback bad" }, el("strong", {}, "הפתרון:"), el("div", { class: "explain" }, rich(p.solution))));
              lock();
              partDone();
            },
          }, "הצגת הפתרון") : null
        ].filter(Boolean));
      };
      let lock = () => {};

      if (p.graphs) {
        // בחירת גרף מתוך כמה גרפים קטנים
        const order = (ctx.shuffle || ((a) => a))(p.graphs.map((_, j) => j));
        const base = p.range || plot || { x: [-5, 5], y: [-5, 5] };
        const btns = order.map((orig, j) => {
          const g = p.graphs[orig];
          const spec = { x: base.x, y: base.y, step: base.step, ystep: base.ystep, ...(typeof g === "function" ? { curves: [{ f: g }] } : g) };
          return el("button", {
            class: "option graph-opt",
            onclick: () => {
              if (btns[j].disabled) return;
              if (orig === p.answer) {
                btns[j].classList.add("correct");
                btns.forEach((b) => (b.disabled = true));
                solved("גרף " + LETTERS[j]);
              } else {
                btns[j].classList.add("wrong");
                btns[j].disabled = true;
                wrong("גרף " + LETTERS[j], (p.hints && p.hints[orig]) || p.hint);
              }
            },
          }, el("b", { class: "opt-letter" }, LETTERS[j] + "."), drawPlot(spec, 0, null, true));
        });
        lock = () => { btns.forEach((b) => (b.disabled = true)); btns[order.indexOf(p.answer)].classList.add("correct"); };
        body = el("div", { class: "opt-grid graph-grid" }, btns);
      } else if (p.options) {
        // בחירה מרובה - בדיקה מיידית
        // סדר האפשרויות מעורבב; orig = המספר המקורי של האפשרות
        const order = (ctx.shuffle || ((a) => a))(p.options.map((_, j) => j));
        const btns = order.map((orig, j) =>
          el("button", {
            class: "option formula-opt",
            onclick: () => {
              if (btns[j].disabled) return;
              if (orig === p.answer) {
                btns[j].classList.add("correct");
                btns.forEach((b) => (b.disabled = true));
                solved(p.options[orig]);
              } else {
                btns[j].classList.add("wrong");
                btns[j].disabled = true;
                wrong(p.options[orig], (p.hints && p.hints[orig]) || p.hint);
              }
            },
          }, el("b", { class: "opt-letter" }, LETTERS[j] + "."), rich(p.options[orig]))
        );
        lock = () => { btns.forEach((b) => (b.disabled = true)); btns[order.indexOf(p.answer)].classList.add("correct"); };
        body = el("div", { class: "opt-grid" }, btns);
      } else {
        // הקלדת מספר
        const many = Array.isArray(p.answer);
        const inp = el("input", {
          class: "text-answer num-answer" + (many ? " many" : ""), type: "text", inputmode: many ? "text" : "decimal", dir: "ltr",
          placeholder: many ? "למשל: 1, -2.5" : "תשובה", autocomplete: "off",
          onkeydown: (e) => { if (e.key === "Enter") check(); },
        });
        const btn = el("button", { class: "btn", onclick: () => check() }, "בדיקה");
        function check() {
          if (inp.disabled) return;
          if (many) return checkMany();
          const v = parseNum(inp.value);
          if (!Number.isFinite(v)) {
            fb.replaceChildren(el("div", { class: "hint-box" }, "הקלידו מספר (למשל 4.25)."));
            return;
          }
          if (close(v, p.answer)) {
            inp.classList.remove("wrong");
            inp.classList.add("correct");
            lock();
            solved(fmt(v));
            return;
          }
          const m = (p.mistakes || []).find(([val]) => close(v, val));
          inp.classList.add("wrong");
          wrong(fmt(v), m ? m[1] : null);
        }
        // כמה פתרונות: מפרידים בפסיק, הסדר לא חשוב
        function checkMany() {
          const vals = inp.value.replace(/[−–]/g, "-").split(/[,;\s]+/).filter(Boolean).map(Number);
          if (!vals.length || vals.some((v) => !Number.isFinite(v))) {
            fb.replaceChildren(el("div", { class: "hint-box" }, "הקלידו את הפתרונות מופרדים בפסיק (למשל: 1, -2.5). שבר עשרוני כותבים עם נקודה."));
            return;
          }
          const uniq = vals.filter((v, i) => vals.findIndex((w) => close(w, v)) === i);
          const txt = uniq.map(fmt).join(", ");
          const found = p.answer.filter((a) => uniq.some((v) => close(v, a))).length;
          const extra = uniq.filter((v) => !p.answer.some((a) => close(v, a)));
          if (found === p.answer.length && !extra.length) {
            inp.classList.remove("wrong");
            inp.classList.add("correct");
            lock();
            solved(txt);
            return;
          }
          inp.classList.add("wrong");
          const sameSet = (arr) => arr.length === uniq.length && arr.every((a) => uniq.some((v) => close(v, a)));
          const m = (p.mistakes || []).find(([val]) => Array.isArray(val) ? sameSet(val) : uniq.some((v) => close(v, val)));
          let msg = m ? m[1] : null;
          if (!msg && extra.length && found === p.answer.length)
            msg = "יש ביניהם מספר שאינו פתרון. הציבו כל מספר במשוואה המקורית ובדקו.";
          else if (!msg && !extra.length)
            msg = "כל מה שמצאתם נכון, אבל חסרים פתרונות. בדקו את שני המקרים של הערך המוחלט.";
          wrong(txt, msg);
        }
        lock = () => { inp.disabled = true; btn.disabled = true; btn.style.display = "none"; };
        body = el("div", { class: "num-row" }, inp, p.unit ? el("span", { class: "unit" }, rich(p.unit)) : null, btn);
      }

      const partEl = el("div", { class: "geo-part" + (i > 0 ? " locked" : "") },
        el("p", { class: "geo-part-q" }, el("b", {}, heb + ". "), rich(p.q)),
        body,
        fb
      );
      partEls.push(partEl);
    });

    root.replaceChildren(
      el("div", { class: "geo-head" },
        null // הרמה (level) נשמרת בקובץ לסידור השאלות, ולא מוצגת לסטודנטים
      ),
      el("p", { class: "question" }, rich(q.q)),
      el("div", { class: "geo-layout" },
        el("div", { class: "geo-fig-col" }, figWrap, kBox, auxBtn),
        el("div", { class: "geo-parts" }, partEls)
      )
    );
  }

  window.GeoQ = { mount, _internals: { parseNum, close, drawPlot, drawPuzzle } };
})();
