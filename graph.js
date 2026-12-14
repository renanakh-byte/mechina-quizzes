// ============================================================
//  מנוע שאלות גרפים: טרנספורמציות של פונקציות
//  g(x) = a·f(b(x − h)) + k   (+ ערך מוחלט: |…| או f(|x|))
// ============================================================
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const COLORS = { f: "#2563eb", g: "#16a34a", p: "#f97316", faint: "#94a3b8" };
  const DEFAULT_VIEW = { x: [-8, 8], y: [-6, 6] };

  // ---------- פונקציות בסיס ----------
  // tmpl(u, simple) - כתיבה מפורשת של f כשבתוך הסוגריים יש u
  const paren = (u, simple) => (simple ? u : `(${u})`);
  const WAVE_A = 0.5 / Math.sin(0.6); // כך ש-f(0) = 0.5
  const BASES = {
    parabola: { label: "x²", fn: (x) => x * x, tmpl: (u, s) => paren(u, s) + "²" },
    cubic: {
      label: "x³ - 3x",
      fn: (x) => x ** 3 - 3 * x,
      compound: true,
      tmpl: (u, s) => `${paren(u, s)}³ - 3${paren(u, s)}`,
    },
    sqrt: { label: "√x", fn: (x) => (x >= 0 ? Math.sqrt(x) : NaN), tmpl: (u, s) => "√" + paren(u, s) },
    abs: { label: "|x|", fn: Math.abs, tmpl: (u) => `|${u}|` },
    sin: { label: "sin(x)", fn: Math.sin, tmpl: (u) => `sin(${u})` },
    exp: { label: "2^x", fn: (x) => 2 ** x, digitStart: true, tmpl: (u, s) => "2^" + paren(u, s) },
    wave: { label: null, fn: (x) => 0.9 * Math.sin(1.3 * x) + WAVE_A * Math.sin(0.55 * x + 0.6) },
  };

  // ---------- טרנספורמציה ----------
  const T = (o = {}) => ({ a: 1, b: 1, h: 0, k: 0, absOut: false, absIn: false, ...o });

  const fmt = (n) => {
    const r = Math.round(n * 100) / 100;
    return String(Object.is(r, -0) ? 0 : r);
  };
  const pt = (x, y) => `(${fmt(x)}, ${fmt(y)})`;
  const approx = (a, b) => Math.abs(a - b) < 1e-6;

  const evalT = (t, f) => (x) => {
    const X = t.absIn ? Math.abs(x) : x;
    const v = t.a * f(t.b * (X - t.h));
    return (t.absOut ? Math.abs(v) : v) + t.k;
  };

  function innerStr(t) {
    const X = t.absIn ? "|x|" : "x";
    const core = t.h === 0 ? X : `${X} ${t.h > 0 ? "-" : "+"} ${fmt(Math.abs(t.h))}`;
    if (t.b === 1) return { u: core, simple: t.h === 0 };
    if (t.b === -1) return { u: t.h === 0 ? `-${X}` : `-(${core})`, simple: false };
    return { u: t.h === 0 ? `${fmt(t.b)}${X}` : `${fmt(t.b)}(${core})`, simple: false };
  }

  function formula(t, baseKey, explicit) {
    const base = BASES[baseKey];
    const { u, simple } = innerStr(t);
    const useExp = explicit && base.tmpl;
    let body = useExp ? base.tmpl(u, simple) : `f(${u})`;
    let coef = t.a === 1 ? "" : t.a === -1 ? "-" : fmt(t.a);
    if (useExp && coef && base.compound) body = `(${body})`;
    if (useExp && coef && coef !== "-" && base.digitStart) coef += "·";
    let s = coef + body;
    if (t.absOut) s = `|${s}|`;
    if (t.k !== 0) s += ` ${t.k > 0 ? "+" : "-"} ${fmt(Math.abs(t.k))}`;
    return s;
  }

  // האם שתי טרנספורמציות נותנות בדיוק אותו גרף (בתחום התצוגה)
  function sameFn(t1, t2, f, view) {
    const g1 = evalT(t1, f), g2 = evalT(t2, f);
    const [x0, x1] = view.x;
    const N = 240;
    for (let i = 0; i < N; i++) {
      const x = x0 + ((i + 0.37) * (x1 - x0)) / N;
      const y1 = g1(x), y2 = g2(x);
      const ok1 = Number.isFinite(y1), ok2 = Number.isFinite(y2);
      if (!ok1 && !ok2) continue;
      if (ok1 !== ok2 || Math.abs(y1 - y2) > 1e-6) return false;
    }
    return true;
  }

  // ---------- רמזים אוטומטיים ----------
  function diffHint(c, t, f, view) {
    const checks = [
      {
        d: c.absOut !== t.absOut,
        fix: { absOut: t.absOut },
        msg: t.absOut
          ? "שימו לב: כל הגרף של $g$ נמצא **מעל ציר x או עליו** – החלקים השליליים של $f$ 'התקפלו' כלפי מעלה. איזו פעולה עושה את זה: $|f(x)|$ או $f(|x|)$?"
          : "לגרף של $g$ יש חלקים **מתחת לציר x**, ולכן לא הופעל ערך מוחלט על כל הפונקציה ($|f(x)|$).",
      },
      {
        d: c.absIn !== t.absIn,
        fix: { absIn: t.absIn },
        msg: t.absIn
          ? "שימו לב ש-$g$ **סימטרית ביחס לציר y**: הצד הימני של $f$ שוכפל גם לצד השמאלי. זה מה שעושה ערך מוחלט בתוך הסוגריים – $f(|x|)$."
          : "הגרף של $g$ **אינו סימטרי** ביחס לציר y, ולכן אין ערך מוחלט על x בתוך הסוגריים.",
      },
      {
        d: Math.sign(c.a) !== Math.sign(t.a),
        fix: { a: -c.a },
        msg: "בדקו את **השיקוף ביחס לציר x**: מינוס מחוץ לסוגריים ($-f(x)$) הופך את הגרף 'למעלה-למטה' – נקודות מקסימום הופכות למינימום.",
      },
      {
        d: Math.sign(c.b) !== Math.sign(t.b),
        fix: { b: -c.b },
        msg: "בדקו את **השיקוף ביחס לציר y**: מינוס בתוך הסוגריים ($f(-x)$) מחליף בין ימין לשמאל.",
      },
      {
        d: Math.abs(c.a) !== Math.abs(t.a),
        fix: { a: (Math.sign(c.a) || 1) * Math.abs(t.a) },
        msg:
          Math.abs(t.a) > Math.abs(c.a)
            ? "הגרף של $g$ **מתוח יותר בכיוון האנכי** (גבוה יותר). השוו את ההפרש בגובה בין נקודת מקסימום למינימום: ב-$a·f(x)$ כל ערך y מוכפל פי a."
            : "הגרף של $g$ **פחוס יותר בכיוון האנכי** (נמוך יותר). השוו את ההפרש בגובה בין נקודת מקסימום למינימום: ב-$a·f(x)$ כל ערך y מוכפל פי a.",
      },
      {
        d: Math.abs(c.b) !== Math.abs(t.b),
        fix: { b: (Math.sign(c.b) || 1) * Math.abs(t.b) },
        msg:
          Math.abs(t.b) > Math.abs(c.b)
            ? "הגרף של $g$ **צר יותר (מכווץ אופקית)**. זכרו: ב-$f(bx)$ עם b > 1 הגרף מתכווץ פי b לכיוון ציר y – ערכי x **מתחלקים** ב-b."
            : "הגרף של $g$ **רחב יותר (מתוח אופקית)**. זכרו: ב-$f(bx)$ עם 0 < b < 1 הגרף נמתח – למשל ב-$f(0.5x)$ ערכי x מוכפלים פי 2.",
      },
      {
        d: c.h !== t.h,
        fix: { h: t.h },
        msg:
          t.h !== 0 && c.h === -t.h
            ? "**כיוון ההזזה האופקית הפוך!** $f(x - h)$ מזיזה ימינה ב-h, ו-$f(x + h)$ מזיזה שמאלה. (המינוס בתוך הסוגריים 'מטעה'.)"
            : "בדקו **בכמה יחידות** זז הגרף ימינה/שמאלה: עקבו אחרי נקודה בולטת (למשל נקודת קיצון) והשוו את קואורדינטת ה-x שלה ב-$f$ וב-$g$.",
      },
      {
        d: c.k !== t.k,
        fix: { k: t.k },
        msg:
          t.k !== 0 && c.k === -t.k
            ? "**כיוון ההזזה האנכית הפוך!** $f(x) + k$ עם k חיובי מזיזה למעלה, ועם k שלילי – למטה."
            : "בדקו **בכמה יחידות** זז הגרף למעלה/למטה: השוו את קואורדינטת ה-y של נקודה בולטת ב-$f$ וב-$g$.",
      },
    ];
    for (const ch of checks) {
      if (!ch.d) continue;
      if (sameFn({ ...c, ...ch.fix }, c, f, view)) continue; // שינוי שלא משפיע על הגרף
      return ch.msg;
    }
    return "השוו נקודה בולטת (למשל נקודת קיצון) בין $f$ ל-$g$ ובדקו לאן היא זזה.";
  }

  function pointHint(c, corr, p, t) {
    const [px, py] = p;
    const msgs = [];
    if (!approx(c.x, corr.x)) {
      if (t.h !== 0 && approx(c.x, px / t.b - t.h))
        msgs.push("**כיוון ההזזה האופקית הפוך:** ב-$f(x - h)$ הגרף זז ימינה ב-h, וב-$f(x + h)$ – שמאלה.");
      else if (Math.abs(t.b) !== 1 && approx(c.x, px * t.b + t.h))
        msgs.push("במתיחה/כיווץ אופקי **מחלקים** את x ב-b (ולא כופלים): ב-$f(2x)$ כל נקודה מתקרבת לציר y פי 2.");
      else if (t.b !== 1 && approx(c.x, px + t.h))
        msgs.push("שימו לב שבתוך הסוגריים יש לא רק הזזה – יש גם מתיחה/כיווץ או שיקוף אופקי שמשנים את x.");
      else
        msgs.push(`קואורדינטת x נקבעת רק ממה שבתוך הסוגריים. שאלו: עבור איזה x הביטוי שבתוך הסוגריים שווה ל-$${fmt(px)}$?`);
    }
    if (!approx(c.y, corr.y)) {
      if (t.k !== 0 && approx(c.y, t.a * py - t.k))
        msgs.push("**כיוון ההזזה האנכית הפוך:** $+k$ מחוץ לסוגריים מזיז למעלה, $-k$ – למטה.");
      else if (t.a !== 1 && approx(c.y, py + t.k))
        msgs.push("אל תשכחו את המקדם שמחוץ לסוגריים: קודם **מכפילים** את y ב-a (כולל הסימן!), ורק אחר כך מוסיפים k.");
      else if (approx(c.y, -corr.y))
        msgs.push("בדקו את **הסימן** של y: מינוס מחוץ לסוגריים משקף ביחס לציר x.");
      else msgs.push("קואורדינטת y נקבעת רק ממה שמחוץ לסוגריים: y החדש = $a·y + k$.");
    }
    return msgs.join(" ");
  }

  function autoPoints(p, t, corr) {
    const [px, py] = p;
    const X = corr.x, Y = corr.y;
    const cands = [
      [px / t.b - t.h, Y], [X, t.a * py - t.k], [px * t.b + t.h, Y], [px / t.b - t.h, t.a * py - t.k],
      [X, py + t.k], [px + t.h, Y], [X, -Y], [-X, Y], [X + 1, Y], [X, Y + 1], [X - 1, Y - 1],
    ];
    const seen = new Set([pt(X, Y)]);
    const out = [];
    for (const [x, y] of cands) {
      const key = pt(x, y);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ x, y });
      if (out.length === 3) break;
    }
    return out;
  }

  // ---------- ציור גרף (SVG) ----------
  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  let plotCounter = 0;

  function Plot({ view, width = 640, height = 480, mini = false, hover = false }) {
    const [x0, x1] = view.x, [y0, y1] = view.y;
    const W = width, H = height;
    const sx = (x) => ((x - x0) / (x1 - x0)) * W;
    const sy = (y) => H - ((y - y0) / (y1 - y0)) * H;

    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "plot" + (mini ? " mini" : "") });
    const clipId = "plotclip" + ++plotCounter;
    const defs = svgEl("defs");
    const cp = svgEl("clipPath", { id: clipId });
    cp.append(svgEl("rect", { x: 0, y: 0, width: W, height: H }));
    defs.append(cp);
    svg.append(defs);

    const grid = svgEl("g", { class: "grid" });
    for (let x = Math.ceil(x0); x <= x1; x++) grid.append(svgEl("line", { x1: sx(x), x2: sx(x), y1: 0, y2: H }));
    for (let y = Math.ceil(y0); y <= y1; y++) grid.append(svgEl("line", { x1: 0, x2: W, y1: sy(y), y2: sy(y) }));
    svg.append(grid);

    const axes = svgEl("g", { class: "axes" });
    axes.append(
      svgEl("line", { x1: 0, x2: W, y1: sy(0), y2: sy(0) }),
      svgEl("line", { x1: sx(0), x2: sx(0), y1: 0, y2: H })
    );
    svg.append(axes);

    if (!mini) {
      const ticks = svgEl("g", { class: "ticks" });
      const stepX = x1 - x0 > 12 ? 2 : 1;
      const stepY = y1 - y0 > 12 ? 2 : 1;
      for (let x = Math.ceil(x0 / stepX) * stepX; x <= x1; x += stepX) {
        if (x === 0 || x <= x0 || x >= x1) continue;
        const t = svgEl("text", { x: sx(x), y: sy(0) + 18, "text-anchor": "middle" });
        t.textContent = fmt(x);
        ticks.append(t);
      }
      for (let y = Math.ceil(y0 / stepY) * stepY; y <= y1; y += stepY) {
        if (y === 0 || y <= y0 || y >= y1) continue;
        const t = svgEl("text", { x: sx(0) - 8, y: sy(y) + 5, "text-anchor": "end" });
        t.textContent = fmt(y);
        ticks.append(t);
      }
      const xl = svgEl("text", { x: W - 12, y: sy(0) - 10, class: "axis-name" });
      xl.textContent = "x";
      const yl = svgEl("text", { x: sx(0) + 12, y: 18, class: "axis-name" });
      yl.textContent = "y";
      ticks.append(xl, yl);
      svg.append(ticks);
    }

    const curvesG = svgEl("g", { "clip-path": `url(#${clipId})` });
    const pointsG = svgEl("g");
    const hoverG = svgEl("g");
    svg.append(curvesG, pointsG, hoverG);

    const wrap = document.createElement("div");
    wrap.className = "plot-wrap" + (mini ? " mini" : "");
    wrap.dir = "ltr";
    wrap.append(svg);

    let curves = [];

    function pathFor(fn) {
      const N = mini ? 300 : 640;
      const lim = 4 * Math.max(Math.abs(y0), Math.abs(y1));
      let d = "", pen = false, prev = null;
      for (let i = 0; i <= N; i++) {
        const x = x0 + ((x1 - x0) * i) / N;
        const y = fn(x);
        if (!Number.isFinite(y) || Math.abs(y) > lim) { pen = false; continue; }
        const X = sx(x), Y = sy(y);
        if (pen && Math.abs(Y - prev) > H * 1.2) pen = false;
        d += (pen ? "L" : "M") + X.toFixed(1) + " " + Y.toFixed(1);
        pen = true;
        prev = Y;
      }
      return d;
    }

    function setCurves(list) {
      curves = list;
      curvesG.replaceChildren(
        ...list.map((c) =>
          svgEl("path", {
            d: pathFor(c.fn),
            stroke: c.color,
            "stroke-width": c.width || (mini ? 2.5 : 3),
            "stroke-dasharray": c.dash || "none",
            fill: "none",
            opacity: c.opacity ?? 1,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
          })
        )
      );
    }

    function setPoints(list) {
      pointsG.replaceChildren();
      for (const p of list) {
        pointsG.append(
          svgEl("circle", {
            cx: sx(p.x), cy: sy(p.y), r: 6.5,
            fill: p.hollow ? "var(--card)" : p.color,
            stroke: p.color, "stroke-width": 3,
          })
        );
        if (p.label) {
          const t = svgEl("text", { x: sx(p.x) + 10, y: sy(p.y) - 12, class: "pt-label" });
          t.textContent = p.label;
          pointsG.append(t);
        }
      }
    }

    if (hover) {
      const tip = document.createElement("div");
      tip.className = "plot-tip";
      tip.hidden = true;
      wrap.append(tip);
      svg.addEventListener("pointermove", (e) => {
        const r = svg.getBoundingClientRect();
        let x = x0 + ((e.clientX - r.left) / r.width) * (x1 - x0);
        x = Math.min(x1, Math.max(x0, Math.round(x * 2) / 2));
        hoverG.replaceChildren(svgEl("line", { x1: sx(x), x2: sx(x), y1: 0, y2: H, class: "hover-line" }));
        tip.replaceChildren();
        for (const c of curves) {
          if (!c.name) continue;
          const y = c.fn(x);
          if (!Number.isFinite(y)) continue;
          if (y >= y0 && y <= y1) hoverG.append(svgEl("circle", { cx: sx(x), cy: sy(y), r: 5, fill: c.color }));
          const line = document.createElement("div");
          line.style.color = c.color;
          line.textContent = `${c.name}: ${pt(x, y)}`;
          tip.append(line);
        }
        tip.hidden = !tip.childElementCount;
        const left = (sx(x) / W) * 100;
        tip.style.left = left > 60 ? "" : `calc(${left}% + 12px)`;
        tip.style.right = left > 60 ? `calc(${100 - left}% + 12px)` : "";
      });
      svg.addEventListener("pointerleave", () => {
        hoverG.replaceChildren();
        tip.hidden = true;
      });
    }

    return { el: wrap, setCurves, setPoints };
  }

  function swatch(color, dash) {
    const s = svgEl("svg", { width: 30, height: 10, viewBox: "0 0 30 10", class: "swatch" });
    s.append(svgEl("line", { x1: 1, x2: 29, y1: 5, y2: 5, stroke: color, "stroke-width": 3, "stroke-dasharray": dash || "none" }));
    return s;
  }

  // ---------- סימולטור (מכוונים) ----------
  const SLIDERS = {
    a: { min: -4, max: 4, step: 0.25, label: "a – מתיחה/כיווץ אנכי (שלילי = שיקוף לציר x)" },
    b: { min: -4, max: 4, step: 0.25, label: "b – מתיחה/כיווץ אופקי (שלילי = שיקוף לציר y)" },
    h: { min: -7, max: 7, step: 0.5, label: "h – הזזה ימינה (+) / שמאלה (−)" },
    k: { min: -7, max: 7, step: 0.5, label: "k – הזזה למעלה (+) / למטה (−)" },
  };
  const clampKey = (key, v) => Math.min(SLIDERS[key].max, Math.max(SLIDERS[key].min, v));

  // כפתורי פעולה: כל לחיצה מפעילה טרנספורמציה אחת על הפונקציה הנוכחית
  const ACTIONS = [
    { group: "הזזה", items: [
      { icon: "⬆", label: "למעלה", key: "k", op: (t) => ({ k: t.k + 1 }) },
      { icon: "⬇", label: "למטה", key: "k", op: (t) => ({ k: t.k - 1 }) },
      { icon: "➡", label: "ימינה", key: "h", op: (t) => ({ h: t.h + 1 }) },
      { icon: "⬅", label: "שמאלה", key: "h", op: (t) => ({ h: t.h - 1 }) },
    ] },
    { group: "מתיחה וכיווץ", items: [
      { icon: "↕", label: "מתיחה אנכית ×2", key: "a", op: (t) => ({ a: t.a * 2 }) },
      { icon: "↕", label: "כיווץ אנכי ÷2", key: "a", op: (t) => ({ a: t.a / 2 }) },
      { icon: "↔", label: "מתיחה אופקית ×2", key: "b", op: (t) => ({ b: t.b / 2 }) },
      { icon: "↔", label: "כיווץ אופקי ÷2", key: "b", op: (t) => ({ b: t.b * 2 }) },
    ] },
    { group: "שיקוף", items: [
      { icon: "⇅", label: "שיקוף לציר x", key: "a", op: (t) => ({ a: -t.a }) },
      { icon: "⇄", label: "שיקוף לציר y", key: "b", op: (t) => ({ b: -t.b }) },
    ] },
  ];
  const TOGGLES = {
    absOut: "$|f(x)|$ – ערך מוחלט על כל הפונקציה",
    absIn: "$f(|x|)$ – ערך מוחלט על x",
  };

  function makeSim(ctx, { controls, baseKey, explicit, onChange }) {
    const { el, rich } = ctx;
    let t = T();
    const inputs = {}, outs = {};
    const readout = el("div", { class: "sim-readout math" });
    const rows = [];
    const toggleRows = [];
    for (const key of controls) {
      if (SLIDERS[key]) {
        const s = SLIDERS[key];
        const inp = el("input", {
          type: "range", min: s.min, max: s.max, step: s.step, value: t[key], dir: "ltr",
          "aria-label": s.label,
          oninput: () => { t = { ...t, [key]: parseFloat(inp.value) }; sync(); onChange(t); },
        });
        inputs[key] = inp;
        outs[key] = el("output", { class: "math" });
        rows.push(el("label", { class: "sim-row" }, el("span", { class: "sim-label" }, s.label), inp, outs[key]));
      } else if (TOGGLES[key]) {
        const inp = el("input", {
          type: "checkbox",
          onchange: () => { t = { ...t, [key]: inp.checked }; sync(); onChange(t); },
        });
        inputs[key] = inp;
        toggleRows.push(el("label", { class: "sim-toggle" }, inp, el("span", {}, rich(TOGGLES[key]))));
      }
    }
    // לוח כפתורים
    const actionBtns = [];
    const pad = el("div", { class: "sim-pad" },
      ACTIONS.map((grp) => {
        const items = grp.items.filter((it) => controls.includes(it.key));
        if (!items.length) return null;
        return el("div", { class: "pad-group" },
          el("div", { class: "pad-title" }, grp.group),
          el("div", { class: "pad-btns" },
            items.map((it) => {
              const btn = el("button", {
                type: "button", class: "pad-btn", title: it.label,
                onclick: () => {
                  const upd = it.op(t);
                  for (const k in upd) upd[k] = clampKey(k, upd[k]);
                  t = { ...t, ...upd };
                  sync();
                  onChange(t);
                },
              }, el("span", { class: "pad-icon" }, it.icon), el("span", {}, it.label));
              actionBtns.push(btn);
              return btn;
            })
          )
        );
      }),
      (() => {
        const btn = el("button", {
          type: "button", class: "pad-btn reset",
          onclick: () => { t = T(); sync(); onChange(t); },
        }, el("span", { class: "pad-icon" }, "↺"), el("span", {}, "איפוס"));
        actionBtns.push(btn);
        return el("div", { class: "pad-group" }, el("div", { class: "pad-title" }, " "), el("div", { class: "pad-btns" }, btn));
      })()
    );
    const fine = el("details", { class: "sim-fine" }, el("summary", {}, "כוונון עדין (מכוונים)"), rows);

    function sync() {
      for (const key in inputs) {
        if (SLIDERS[key]) { inputs[key].value = t[key]; outs[key].textContent = fmt(t[key]); }
        else inputs[key].checked = !!t[key];
      }
      readout.textContent = "g(x) = " + formula(t, baseKey, explicit);
    }
    sync();
    return {
      el: el("div", { class: "sim" },
        el("div", { class: "sim-current" }, "הפונקציה שלכם: ", readout),
        pad,
        toggleRows.length ? el("div", { class: "sim-toggles" }, el("div", { class: "pad-title" }, "ערך מוחלט"), toggleRows) : null,
        fine,
        el("div", { class: "sim-general" }, rich("הצורה הכללית: $g(x) = a·f(b(x - h)) + k$"))
      ),
      set(nt) { t = T(nt); sync(); },
      get: () => t,
      disable() {
        for (const key in inputs) inputs[key].disabled = true;
        actionBtns.forEach((b) => (b.disabled = true));
      },
    };
  }

  // ---------- הרכבת שאלה ----------
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  function mount(root, q, ctx) {
    const { el, rich, shuffle } = ctx;
    const baseKey = q.base;
    const base = BASES[baseKey];
    if (!base) throw new Error(`פונקציית בסיס לא מוכרת: "${baseKey}"`);
    const f = base.fn;
    const view = q.view || DEFAULT_VIEW;
    const target = T(q.target);
    const gFn = evalT(target, f);
    const explicit = !!q.explicit && !!base.tmpl;
    const fText = base.label ? `f(x) = ${base.label}` : "f(x)";
    const gText = `g(x) = ${formula(target, baseKey, explicit)}`;
    const p = q.point;
    const qText = q.q
      .replace(/\{f\}/g, () => `$${fText}$`)
      .replace(/\{g\}/g, () => `$${gText}$`)
      .replace(/\{p\}/g, () => (p ? `$${pt(p[0], p[1])}$` : ""));

    let attempts = 0, solved = false, firstAnswer = null, correctText = `$${gText}$`;
    const hintBox = el("div", { "aria-live": "polite" });
    const checkBtn = el("button", { class: "btn check-btn", disabled: true }, "✓ בדיקת תשובה");
    let afterSolve = () => {};

    function fail(answerText, msg) {
      attempts++;
      if (firstAnswer === null) firstAnswer = answerText;
      hintBox.replaceChildren(el("div", { class: "hint-box" }, el("strong", {}, "💡 רמז: "), rich(msg)));
    }
    function succeed(answerText, revealed = false) {
      attempts++;
      if (firstAnswer === null) firstAnswer = answerText;
      solved = true;
      checkBtn.style.display = "none";
      const title = revealed ? "זו התשובה הנכונה." : attempts === 1 ? "✓ נכון, כל הכבוד!" : `✓ נכון! (בניסיון ה-${attempts})`;
      hintBox.replaceChildren(
        el("div", { class: "feedback " + (revealed ? "bad" : "good") },
          el("strong", {}, title),
          q.explanation ? el("div", { class: "explain" }, rich(q.explanation)) : null
        )
      );
      afterSolve();
      ctx.onSolved({
        q: qText,
        correct: !revealed && attempts === 1,
        attempts,
        userAnswerText: firstAnswer,
        correctText,
      });
    }

    const legendItem = (color, dash, text) => el("span", { class: "legend-item" }, swatch(color, dash), el("span", {}, rich(text)));
    const header = [el("p", { class: "question" }, rich(qText))];

    // ===== בחירת נוסחה לפי גרף / בניית גרף במכוונים =====
    if (q.type === "graph-formula" || q.type === "graph-match") {
      const plot = Plot({ view, hover: true });
      let preview = q.type === "graph-match" ? T() : null;
      let fromSim = q.type === "graph-match";
      const matchBadge = el("div", { class: "match-badge", "aria-live": "polite" });
      const redraw = () => {
        // ההודעה מופיעה רק כשהסטודנט בנה את הגרף בעצמו בכפתורים, לא כשלחץ על תשובה
        const hit = fromSim && !solved && preview && sameFn(preview, target, f, view);
        matchBadge.replaceChildren(
          ...(hit
            ? [el("strong", {}, rich("🎯 הגרף שלכם מתלכד עם $g$! ")), q.type === "graph-match" ? "לחצו על 'בדיקת תשובה'." : "עכשיו בחרו את התשובה המתאימה."]
            : [])
        );
        matchBadge.hidden = !hit;
        plot.setCurves([
          { fn: f, color: COLORS.f, name: "f" },
          ...(preview ? [{ fn: evalT(preview, f), color: COLORS.p, width: 2.5, opacity: 0.9, name: "שלכם" }] : []),
          { fn: gFn, color: COLORS.g, dash: "10 7", name: "g" },
        ]);
      };

      const distractors = (q.distractors || []).map((d) => ({ t: T(d), hint: d.hint, ok: false }));
      const usesAbs = [target, ...distractors.map((d) => d.t)].some((t) => t.absOut || t.absIn);
      const controls = q.controls || ["a", "b", "h", "k", ...(usesAbs ? ["absOut", "absIn"] : [])];
      const sim = makeSim(ctx, {
        controls, baseKey, explicit,
        onChange: (t) => { preview = t; fromSim = true; redraw(); },
      });
      redraw();

      const legend = el("div", { class: "legend" },
        legendItem(COLORS.f, null, `$${fText}$`),
        legendItem(COLORS.g, "6 4", "$g(x)$"),
        legendItem(COLORS.p, null, q.type === "graph-match" ? "הגרף שלכם" : "הבחירה שלכם")
      );

      if (q.type === "graph-match") {
        checkBtn.disabled = false;
        const revealBtn = el("button", { class: "btn secondary" }, "הצגת התשובה");
        revealBtn.style.display = "none";
        checkBtn.addEventListener("click", () => {
          const t = sim.get();
          const ans = `$g(x) = ${formula(t, baseKey, explicit)}$`;
          if (sameFn(t, target, f, view)) succeed(ans);
          else {
            fail(ans, diffHint(t, target, f, view));
            if (attempts >= 2) revealBtn.style.display = "";
          }
        });
        revealBtn.addEventListener("click", () => {
          sim.set(target);
          preview = target;
          redraw();
          revealBtn.style.display = "none";
          succeed(`$g(x) = ${formula(sim.get(), baseKey, explicit)}$`, true);
        });
        afterSolve = () => { sim.disable(); revealBtn.style.display = "none"; matchBadge.hidden = true; };
        root.replaceChildren(
          ...header, legend, plot.el, matchBadge,
          el("p", { class: "hint" }, "השתמשו בכפתורים עד שהגרף הכתום יתלכד עם הגרף המקווקו:"),
          sim.el,
          el("div", { class: "actions" }, checkBtn, revealBtn),
          hintBox
        );
        return;
      }

      // graph-formula
      const opts = shuffle([{ t: target, ok: true }, ...distractors]);
      let selected = null;
      const buttons = opts.map((o, i) =>
        el("button", {
          class: "option formula-opt",
          onclick: () => {
            if (solved || buttons[i].disabled) return;
            selected = i;
            buttons.forEach((b, j) => b.classList.toggle("selected", j === i));
            preview = o.t;
            fromSim = false;
            sim.set(o.t);
            redraw();
            checkBtn.disabled = false;
          },
        },
          el("b", { class: "opt-letter" }, LETTERS[i] + "."),
          el("span", { class: "math" }, "g(x) = " + formula(o.t, baseKey, explicit))
        )
      );
      checkBtn.addEventListener("click", () => {
        if (selected === null) return;
        const o = opts[selected], b = buttons[selected];
        const ans = `${LETTERS[selected]}. $g(x) = ${formula(o.t, baseKey, explicit)}$`;
        b.classList.remove("selected");
        if (o.ok) {
          b.classList.add("correct");
          buttons.forEach((x) => (x.disabled = true));
          succeed(ans);
        } else {
          b.classList.add("wrong");
          b.disabled = true;
          selected = null;
          checkBtn.disabled = true;
          fail(ans, o.hint || diffHint(o.t, target, f, view));
        }
      });
      afterSolve = () => { sim.disable(); matchBadge.hidden = true; };
      // בשאלות מורכבות (או playground: true) הסימולטור פתוח מתחת לגרף
      const playOpen = q.playground ?? baseKey === "wave";
      if (playOpen) {
        root.replaceChildren(
          ...header, legend, plot.el, matchBadge,
          el("p", { class: "hint" }, rich("🎛️ שחקו עם הכפתורים: נסו להזיז ולמתוח את $f$ עד שהגרף הכתום ייראה בדיוק כמו $g$.")),
          sim.el,
          el("p", { class: "hint" }, "ועכשיו בחרו את התשובה הנכונה:"),
          el("div", { class: "opt-grid" }, buttons),
          el("div", { class: "actions" }, checkBtn),
          hintBox
        );
      } else {
        root.replaceChildren(
          ...header, legend, plot.el, matchBadge,
          el("p", { class: "hint" }, "בחרו תשובה (הסימולטור יציג מיד את הפונקציה על הגרף) או שחקו בכפתורים:"),
          el("div", { class: "opt-grid" }, buttons),
          el("details", { class: "sim-details" }, el("summary", {}, "🎛️ סימולטור – שחקו עם הפונקציה"), sim.el),
          el("div", { class: "actions" }, checkBtn),
          hintBox
        );
      }
      return;
    }

    // ===== בחירת גרף לפי נוסחה =====
    if (q.type === "graph-pick") {
      const opts = shuffle([{ t: target, ok: true }, ...(q.distractors || []).map((d) => ({ t: T(d), hint: d.hint, ok: false }))]);
      let selected = null;
      const cards = opts.map((o, i) => {
        const pl = Plot({ view, width: 320, height: 240, mini: true });
        pl.setCurves([
          { fn: f, color: COLORS.faint, width: 2 },
          { fn: evalT(o.t, f), color: COLORS.g, dash: "8 5" },
        ]);
        const card = el("button", {
          class: "pick-card",
          "aria-label": "גרף " + LETTERS[i],
          onclick: () => {
            if (solved || card.disabled) return;
            selected = i;
            cards.forEach((c, j) => c.classList.toggle("selected", j === i));
            checkBtn.disabled = false;
          },
        }, el("span", { class: "pick-letter" }, LETTERS[i]), pl.el);
        return card;
      });
      checkBtn.addEventListener("click", () => {
        if (selected === null) return;
        const o = opts[selected], c = cards[selected];
        const ans = `גרף ${LETTERS[selected]}`;
        c.classList.remove("selected");
        if (o.ok) {
          c.classList.add("correct");
          cards.forEach((x) => (x.disabled = true));
          succeed(ans);
        } else {
          c.classList.add("wrong");
          c.disabled = true;
          selected = null;
          checkBtn.disabled = true;
          fail(ans, o.hint || diffHint(o.t, target, f, view));
        }
      });
      root.replaceChildren(
        ...header,
        el("div", { class: "legend" },
          legendItem(COLORS.faint, null, `$${fText}$`),
          legendItem(COLORS.g, "6 4", "הגרף המוצע ל-$g(x)$")
        ),
        el("div", { class: "pick-grid" }, cards),
        el("div", { class: "actions" }, checkBtn),
        hintBox
      );
      return;
    }

    // ===== הזזת נקודה (קיצון / קצה) =====
    if (q.type === "graph-point") {
      if (!p) throw new Error("בשאלת graph-point חובה להגדיר point");
      const corr = { x: p[0] / target.b + target.h, y: target.a * p[1] + target.k };
      correctText = `$${pt(corr.x, corr.y)}$`;
      const others = q.options ? q.options.map(([x, y]) => ({ x, y })) : autoPoints(p, target, corr);
      const opts = shuffle([{ ...corr, ok: true }, ...others.map((o) => ({ ...o, ok: false }))]);
      const plot = Plot({ view, hover: true });
      const fPoint = { x: p[0], y: p[1], color: COLORS.f, label: pt(p[0], p[1]) };
      plot.setCurves([{ fn: f, color: COLORS.f, name: "f" }]);
      plot.setPoints([fPoint]);
      let selected = null;
      const buttons = opts.map((o, i) =>
        el("button", {
          class: "option formula-opt",
          onclick: () => {
            if (solved || buttons[i].disabled) return;
            selected = i;
            buttons.forEach((b, j) => b.classList.toggle("selected", j === i));
            plot.setPoints([fPoint, { x: o.x, y: o.y, color: COLORS.p, hollow: true }]);
            checkBtn.disabled = false;
          },
        },
          el("b", { class: "opt-letter" }, LETTERS[i] + "."),
          el("span", { class: "math" }, pt(o.x, o.y))
        )
      );
      checkBtn.addEventListener("click", () => {
        if (selected === null) return;
        const o = opts[selected], b = buttons[selected];
        const ans = `$${pt(o.x, o.y)}$`;
        b.classList.remove("selected");
        if (o.ok) {
          b.classList.add("correct");
          buttons.forEach((x) => (x.disabled = true));
          plot.setCurves([
            { fn: f, color: COLORS.f, name: "f" },
            { fn: gFn, color: COLORS.g, dash: "10 7", name: "g" },
          ]);
          plot.setPoints([fPoint, { x: corr.x, y: corr.y, color: COLORS.g, label: pt(corr.x, corr.y) }]);
          succeed(ans);
        } else {
          b.classList.add("wrong");
          b.disabled = true;
          selected = null;
          checkBtn.disabled = true;
          plot.setPoints([fPoint]);
          fail(ans, pointHint(o, corr, p, target));
        }
      });
      root.replaceChildren(
        ...header,
        el("div", { class: "legend" },
          legendItem(COLORS.f, null, `$${fText}$`),
          legendItem(COLORS.p, null, "הבחירה שלכם"),
          legendItem(COLORS.g, "6 4", "$g(x)$ (יוצג אחרי פתרון)")
        ),
        plot.el,
        el("div", { class: "opt-grid" }, buttons),
        el("div", { class: "actions" }, checkBtn),
        hintBox
      );
      return;
    }

    throw new Error(`סוג שאלה לא מוכר: "${q.type}"`);
  }

  window.GraphQ = { mount, _internals: { BASES, T, evalT, formula, sameFn, diffHint, pointHint, autoPoints, fmt } };
})();
