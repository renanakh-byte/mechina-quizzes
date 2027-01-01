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
//      labels: [{ on: ["A","B"], text: "10", side: [0, 1] }]  - כיתוב על קטע (side - לאיזה צד של הקטע, לא חובה)
//      angles: [..., shift: [dx, dy]]     - הזזת כיתוב הזווית בפיקסלים (לא חובה)
//      circles: [{ c: [x, y], r: 5 }]     - מעגל (מרכז ורדיוס)
//      labelDir: { M: [1, -1] }           - כיוון הכיתוב של נקודה (במקום "החוצה מהמרכז")
//      aux: { segments: [...], points: [...], right: [...] }  - בניית עזר (מוצגת בלחיצה)
//    }
//    figure אינו חובה: בלי figure השאלה מוצגת בלי שרטוט.
//    figure.atEnd: true          - השרטוט מוצג רק אחרי שכל הסעיפים נפתרו (כשאפשר לקרוא ממנו את התשובות)
//    missing: "..."              - (סעיף עם כמה פתרונות) רמז כשחסרים פתרונות
//    parts: [
//      { q, answer: 5.74, unit: "ס\"מ", hint, solution, mistakes: [[ערך שגוי, "רמז"]] }   - הקלדת מספר
//      { q, options: ["$...$", ...], answer: 0, hints: [...], solution }                   - בחירה
//      { q, expr: "m·tan(α)", mistakes: [["m·sin(α)", "רמז"]], solution }                  - הקלדת ביטוי (expr.js)
//    ]
//    בחירה שכל האפשרויות שלה ביטויים מוצגת אוטומטית כהקלדת ביטוי (ראו asExpr). keepChoice: true - נשארת בחירה.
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

  // סעיף בחירה שכל האפשרויות שלו ביטויים ("הביעו את ... באמצעות ...") מוצג כשדה הקלדה:
  // האפשרות הנכונה = expr, ושאר האפשרויות = טעויות מוכרות עם הרמזים שלהן.
  // keepChoice: true בסעיף - נשאר בחירה מרובה. משוואות, אי-שוויונות וטקסט בעברית נשארים בחירה.
  function asExpr(p) {
    if (!p.options || p.graphs || p.keepOrder || p.keepChoice || !window.Expr) return p;
    if (!p.options.every((o) => /^\$[^$]+\$$/.test(o.trim()) && !/[=<>≤≥]/.test(o))) return p;
    try {
      const trees = p.options.map((o) => Expr.parse(o));
      if (!Expr.varsOf(trees[p.answer]).size) return p;
      const { options, answer, hints, ...rest } = p;
      return { ...rest, expr: options[answer].trim().slice(1, -1),
        mistakes: [...(p.mistakes || []), ...options.map((o, j) => [o.trim().slice(1, -1), (hints && hints[j]) || p.hint || null]).filter((_, j) => j !== answer)] };
    } catch (e) { return p; }
  }

  // ---------- שרטוט ----------
  // size (לא חובה): { W, H, PAD, arc } - שרטוט קטן (דף המשפטים)
  // תוספות לא חובה: dashed: [["A","B"]] - קטע מקווקו, ticks: [["A","B",1]] - סימון קטעים שווים (מספר קווים),
  // texts: [{ at: [x, y], text }] - כיתוב חופשי, hidden: ["M"] - נקודה בלי עיגול ושם
  function drawFigure(fig, showAux, size) {
    const { W = 460, H = 320, PAD = 42, arc = 24 } = size || {};
    const pts = { ...fig.points, ...((showAux && fig.aux && fig.aux.points) || {}) };
    const circles = fig.circles || [];
    const all = Object.values(pts);
    circles.forEach(({ c, r }) => all.push([c[0] - r, c[1] - r], [c[0] + r, c[1] + r]));
    (fig.texts || []).forEach(({ at }) => all.push(at));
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
    const angleArc = ({ at, from, to, label, shift }, cls) => {
      const [vx, vy] = P(at), [ax, ay] = P(from), [bx, by] = P(to);
      let a1 = Math.atan2(ay - vy, ax - vx), a2 = Math.atan2(by - vy, bx - vx);
      let d = a2 - a1;
      while (d <= -Math.PI) d += 2 * Math.PI;
      while (d > Math.PI) d -= 2 * Math.PI;
      const r = arc;
      const sx = vx + r * Math.cos(a1), sy = vy + r * Math.sin(a1);
      const ex = vx + r * Math.cos(a1 + d), ey = vy + r * Math.sin(a1 + d);
      svg.append(svgEl("path", { d: `M${sx} ${sy} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${ex} ${ey}`, class: "geo-arc " + (cls || "") }));
      if (label) {
        const m = a1 + d / 2, R = r + (size ? 12 : 16), [sx2, sy2] = shift || [0, 0];
        svg.append(svgEl("text", { x: vx + R * Math.cos(m) + sx2, y: vy + R * Math.sin(m) - sy2, class: "geo-angle-label" }, label));
      }
    };
    const segLabel = ({ on: [a, b], text, side }, cls) => {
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
      if (side ? side[0] * nx - side[1] * ny < 0 : (mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; } // החוצה מהצורה, או לצד שנבחר
      // כיתוב ארוך ליד קטע כמעט אנכי - מרחיקים יותר, כדי שלא יחצה את הקטע
      const off = 15 + Math.abs(nx) * Math.max(0, String(text).length - 2) * 3.5;
      svg.append(svgEl("text", { x: mx + nx * off, y: my + ny * off, class: "geo-seg-label " + (cls || "") }, text));
    };

    circles.forEach(({ c, r }) => svg.append(svgEl("circle", {
      cx: offX + (c[0] - minX) * sc, cy: H - (offY + (c[1] - minY) * sc), r: r * sc, class: "geo-circle",
    })));
    (fig.segments || []).forEach(([a, b]) => line(a, b, "geo-seg"));
    if (showAux && fig.aux) {
      (fig.aux.segments || []).forEach(([a, b]) => line(a, b, "geo-aux"));
      (fig.aux.right || []).forEach((r) => rightMark(r, "aux"));
      (fig.aux.labels || []).forEach((l) => segLabel(l, "aux"));
    }
    (fig.dashed || []).forEach(([a, b]) => line(a, b, "geo-aux"));
    (fig.ticks || []).forEach(([a, b, n]) => {
      const [x1, y1] = P(a), [x2, y2] = P(b);
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      for (let k = 0; k < (n || 1); k++) {
        const t = (k - ((n || 1) - 1) / 2) * 5, mx = (x1 + x2) / 2 + ux * t, my = (y1 + y2) / 2 + uy * t;
        svg.append(svgEl("line", { x1: mx - uy * 6, y1: my + ux * 6, x2: mx + uy * 6, y2: my - ux * 6, class: "geo-tick" }));
      }
    });
    (fig.right || []).forEach((r) => rightMark(r));
    (fig.angles || []).forEach((a) => angleArc(a));
    (fig.labels || []).forEach((l) => segLabel(l));
    (fig.texts || []).forEach(({ at, text }) => svg.append(svgEl("text", {
      x: offX + (at[0] - minX) * sc, y: H - (offY + (at[1] - minY) * sc), class: "geo-seg-label",
    }, text)));
    // קודקודים ושמות
    const hidden = new Set(fig.hidden || []);
    for (const name of Object.keys(pts)) {
      if (hidden.has(name)) continue;
      const [x, y] = P(name);
      svg.append(svgEl("circle", { cx: x, cy: y, r: 3.2, class: "geo-pt" }));
      const dir = fig.labelDir && fig.labelDir[name];
      let dx = dir ? dir[0] : x - cx, dy = dir ? -dir[1] : y - cy;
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
  //   xnums: false, ynums: false                      - בלי מספרים על הצירים (כדי שלא יקראו את התשובה מהשרטוט)
  //   scaleAtEnd: true                                - רשת ומספרים על הצירים מופיעים רק אחרי שכל הסעיפים נפתרו
  // }
  // after: i - הפריט מופיע רק אחרי שסעיף i נפתר (מתחילים מ-0)
  function drawPlot(plot, stage, kVal, mini, nParts) {
    const noScale = plot.scaleAtEnd && nParts != null && stage < nParts;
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
    if (!noScale) svg.append(grid);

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
        if (!noScale && plot.xnums !== false && Math.abs(x) > 1e-9 && x > x0 + 0.01) ticks.append(svgEl("text", { x: X(x), y: yAx + 15, "text-anchor": "middle" }, String(+x.toFixed(2))));
      for (let y = Math.ceil(y0 / tystep) * tystep; y <= y1 - 0.01; y += tystep)
        if (!noScale && plot.ynums !== false && Math.abs(y) > 1e-9 && y > y0 + 0.01) ticks.append(svgEl("text", { x: xAx - 6, y: Y(y) + 5, "text-anchor": "end" }, String(+y.toFixed(2))));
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

  // ---------- שאלה ----------
  function mount(root, q, ctx) {
    const { el, rich } = ctx;
    let auxShown = false;
    let current = 0;
    const plot = q.figure && q.figure.plot;
    let kVal = plot && plot.k ? plot.k.value : null;
    const figWrap = el("div", { class: "geo-fig-wrap" });
    const renderFig = () => q.figure && figWrap.replaceChildren(
      plot ? drawPlot(plot, current, kVal, false, q.parts.length) : drawFigure(q.figure, auxShown));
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

    const auxBtn = q.figure && q.figure.aux
      ? el("button", {
          class: "btn secondary aux-btn",
          onclick: () => {
            auxShown = !auxShown;
            renderFig();
            auxBtn.textContent = auxShown ? "הסתרת בניית העזר" : "💡 רמז: בניית עזר";
          },
        }, "💡 רמז: בניית עזר")
      : null;

    let figCol = null, layout = null;
    const results = []; // לכל סעיף: { firstOk, attempts, first }
    const partEls = [];
    const ansText = (p) => p.graphs ? "גרף " + LETTERS[p.answer] : p.expr ? "$" + p.expr + "$" : p.options ? p.options[p.answer]
      : Array.isArray(p.answer) ? p.answer.map(fmt).join(", ") : fmt(p.answer);

    function partDone() {
      current++;
      if (plot) renderFig();
      if (figCol && current >= q.parts.length) { figCol.hidden = false; layout.classList.remove("nofig"); }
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
        // לכל סעיף (לשליחת תוצאות למרצה)
        parts: results.map((r, i) => ({ part: String.fromCharCode(1488 + i), firstOk: r.firstOk, attempts: r.attempts,
          first: r.first, mistake: r.mistake, revealed: r.revealed })),
      });
    }

    q.parts.forEach((p0, i) => {
      const p = asExpr(p0);
      const res = { firstOk: false, attempts: 0, first: null, mistake: null, revealed: false };
      results.push(res);
      const fb = el("div", { "aria-live": "polite" });
      const heb = String.fromCharCode(1488 + i); // א, ב, ג...
      let body;

      // note (לא חובה): הערה לתשובה נכונה, למשל ביטוי שאינו מצומצם
      const solved = (answerText, note) => {
        res.attempts++;
        if (res.first === null) { res.first = answerText; res.firstOk = true; }
        fb.replaceChildren(
          el("div", { class: "feedback good" },
            el("strong", {}, res.attempts === 1 ? "✓ נכון!" : `✓ נכון! (בניסיון ה-${res.attempts})`),
            note ? el("div", { class: "expr-note" }, rich(note)) : null,
            p.solution ? el("div", { class: "explain" }, rich(p.solution)) : null)
        );
        partDone();
      };
      const wrong = (answerText, msg) => {
        res.attempts++;
        if (res.first === null) {
          res.first = answerText;
          // הטעות: הרמז הייעודי אם יש, אחרת התשובה עצמה
          res.mistake = msg && msg !== p.hint ? msg : "תשובה: " + answerText;
        }
        const showSol = res.attempts >= 2 && p.solution;
        fb.replaceChildren(...[
          el("div", { class: "hint-box" }, el("strong", {}, "💡 רמז: "), rich(msg || p.hint || "בדקו שוב את החישוב.")),
          showSol ? el("button", {
            class: "btn secondary sol-btn",
            onclick: (e) => {
              e.target.remove();
              res.revealed = true;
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
      } else if (p.expr) {
        // הקלדת ביטוי (ראו expr.js): בדיקה לפי שקילות מספרית, הערה לביטוי שאינו מצומצם
        const E = window.Expr;
        const ref = E.parse(p.expr);
        const simplest = [ref, ...(p.alts || []).map(E.parse)];
        const mist = (p.mistakes || []).map(([s, msg]) => [E.parse(s), msg]);
        const used = new Set([ref, ...mist.map((m) => m[0])].flatMap((t) => [...E.varsOf(t)]));
        // אותיות שמותר להקליד: מהתשובה, מהטעויות ומהנוסחאות בשאלה
        const allowed = new Set(used);
        ((q.q + " " + p.q).match(/\$[^$]+\$/g) || []).forEach((m) =>
          m.replace(/sin|cos|tan/g, " ").replace(/[A-Za-zα-ω]/g, (c) => allowed.add(c)));
        const inp = el("input", {
          class: "text-answer expr-answer", type: "text", dir: "ltr", placeholder: "הקלידו ביטוי",
          autocomplete: "off", autocapitalize: "off", spellcheck: "false",
          oninput: () => preview(), onkeydown: (e) => { if (e.key === "Enter") check(); },
        });
        const prev = el("div", { class: "expr-preview" });
        function preview() {
          inp.classList.remove("wrong");
          if (!inp.value.trim()) return prev.replaceChildren();
          try {
            const t = E.parse(inp.value);
            prev.replaceChildren(el("span", { class: "expr-prev-label" }, "הביטוי שלכם: "), el("span", {}, rich("$" + E.show(t) + "$")));
          } catch (e) {
            prev.replaceChildren(el("span", { class: "expr-prev-label" }, "…"));
          }
        }
        // מקלדת כפתורים: מכניסה טקסט במקום הסמן (back = כמה תווים לחזור אחורה)
        const put = (text, back = 0) => {
          const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? s;
          inp.value = inp.value.slice(0, s) + text + inp.value.slice(e);
          const pos = s + text.length - back;
          inp.focus();
          inp.setSelectionRange(pos, pos);
          preview();
        };
        const key = (label, text, back, cls) => el("button", {
          type: "button", class: "expr-key" + (cls ? " " + cls : ""),
          onmousedown: (e) => e.preventDefault(), // הסמן נשאר בשדה
          onclick: () => (text === null ? backspace() : put(text, back)),
        }, label);
        const backspace = () => {
          const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? s;
          const from = s === e ? Math.max(0, s - 1) : s;
          inp.value = inp.value.slice(0, from) + inp.value.slice(e);
          inp.focus();
          inp.setSelectionRange(from, from);
          preview();
        };
        const vars = [...used].sort((a, b) => (E.GREEK.includes(a) - E.GREEK.includes(b)) || a.localeCompare(b));
        const fracKey = el("span", { class: "frac" }, el("span", { class: "frac-num" }, "□"), el("span", { class: "frac-den" }, "□"));
        const kb = el("div", { class: "expr-kb", dir: "ltr" },
          ...vars.map((v) => key(v, v, 0, "var")),
          key("sin", "sin(", 0), key("cos", "cos(", 0), key("tan", "tan(", 0), key("√", "√(", 0),
          key(fracKey, "()/()", 4), key("x²", "²", 0), key("·", "·", 0), key("+", "+", 0), key("−", "-", 0),
          key("(", "(", 0), key(")", ")", 0), key("°", "°", 0), key("⌫", null, 0, "del"));
        const btn = el("button", { class: "btn", onclick: () => check() }, "בדיקה");
        function check() {
          if (inp.disabled) return;
          let t;
          try { t = E.parse(inp.value); } catch (e) {
            fb.replaceChildren(el("div", { class: "hint-box" }, e.message + ". אפשר להיעזר בכפתורים."));
            return;
          }
          const stray = [...E.varsOf(t)].filter((v) => !allowed.has(v));
          if (stray.length) {
            fb.replaceChildren(el("div", { class: "hint-box" }, rich(`האות $${stray[0]}$ לא מופיעה בשאלה. הביעו בעזרת $${vars.join(", ")}$.`)));
            return;
          }
          const txt = "$" + E.show(t) + "$";
          if (E.equivalent(t, ref, p.vars)) {
            inp.classList.add("correct");
            lock();
            const why = E.unsimplified(t, simplest, p.vars);
            solved(txt, why ? `הביטוי נכון, אבל אינו מצומצם: ${why} הצורה המצומצמת: $${E.show(ref)}$` : null);
            return;
          }
          const m = mist.find(([mt]) => E.equivalent(t, mt, p.vars));
          inp.classList.add("wrong");
          wrong(txt, m ? m[1] : null);
        }
        lock = () => { inp.disabled = true; btn.style.display = "none"; kb.remove(); };
        body = el("div", { class: "expr-box" },
          el("div", { class: "num-row" }, inp, btn), prev, kb);
      } else if (p.options) {
        // בחירה מרובה - בדיקה מיידית
        // סדר האפשרויות מעורבב; orig = המספר המקורי של האפשרות
        const order = (p.keepOrder ? (a) => a : ctx.shuffle || ((a) => a))(p.options.map((_, j) => j));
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
          }, el("b", { class: "opt-letter" }, LETTERS[j] + "."),
            // עוטפים בטקסט אחד: אחרת כל חלק (עברית, x, נוסחה) הופך לעמודה נפרדת בכפתור ה-flex
            el("span", { class: "opt-text" }, rich(p.options[orig])))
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
            msg = p.missing || "כל מה שמצאתם נכון, אבל חסרים פתרונות. בדקו את שני המקרים של הערך המוחלט.";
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

    const atEnd = !!(q.figure && q.figure.atEnd);
    figCol = q.figure ? el("div", { class: "geo-fig-col", hidden: atEnd }, figWrap, kBox, auxBtn) : null;
    layout = el("div", { class: "geo-layout" + (q.figure && !atEnd ? "" : " nofig") }, figCol, el("div", { class: "geo-parts" }, partEls));
    root.replaceChildren(
      el("div", { class: "geo-head" },
        null // הרמה (level) נשמרת בקובץ לסידור השאלות, ולא מוצגת לסטודנטים
      ),
      el("p", { class: "question" }, rich(q.q)),
      layout
    );
  }

  window.GeoQ = { mount, _internals: { parseNum, close, drawPlot, drawFigure } };
})();
