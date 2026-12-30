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
    hyper: { label: "1/x", fn: (x) => 1 / x },
    log: { label: "log₂(x)", fn: (x) => (x > 0 ? Math.log2(x) : NaN) },
    quartic: { label: "x⁴ - 2x²", fn: (x) => x ** 4 - 2 * x * x },
    semi: { label: "√(4 - x²)", fn: (x) => (4 - x * x >= 0 ? Math.sqrt(4 - x * x) : NaN) },
    cos: { label: "cos(x)", fn: Math.cos },
    cube: { label: "x³", fn: (x) => x ** 3 },
    cbrt: { label: "∛x", fn: Math.cbrt },
    recip2: { label: "1/x²", fn: (x) => 1 / (x * x) },
    bell: { label: "1/(x² + 1)", fn: (x) => 1 / (x * x + 1) },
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
          // שם ונקודה מבודדים זה מזה, כדי שהנקודה תמיד תוצג (x, y) גם ליד שם בעברית
          const nm = document.createElement("bdi");
          nm.textContent = c.name;
          const co = document.createElement("bdi");
          co.dir = "ltr";
          co.textContent = pt(x, y);
          line.append(nm, ": ", co);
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

  // ---------- סימולטור: ידיות על צירים ----------
  // מקדמי מתיחה/כיווץ אפשריים (גם אנכי וגם אופקי)
  const FACTORS = [0.25, 1 / 3, 0.5, 1, 2, 3, 4];
  const FACTOR_LABELS = ["÷4", "÷3", "÷2", "1", "×2", "×3", "×4"];
  const nearestFactor = (v) => {
    let best = 0;
    FACTORS.forEach((f, i) => { if (Math.abs(f - v) < Math.abs(FACTORS[best] - v)) best = i; });
    return best;
  };
  const factorText = (m) =>
    approx(m, 1) ? "ללא שינוי" : m > 1 ? `מתיחה פי ${fmt(m)}` : `כיווץ פי ${fmt(1 / m)}`;
  const shiftText = (v, pos, neg) =>
    v === 0 ? "ללא הזזה" : `${fmt(Math.abs(v))} ${v > 0 ? pos : neg}`;

  const SHIFT = { min: -6, max: 6, step: 0.5 };

  const TOGGLES = {
    reflX: { icon: "⇅", text: "שיקוף לציר x", need: "a" },
    reflY: { icon: "⇄", text: "שיקוף לציר y", need: "b" },
    absOut: { icon: "|f|", text: "$|f(x)|$ – ערך מוחלט על כל הפונקציה", need: "absOut" },
    absIn: { icon: "|x|", text: "$f(|x|)$ – ערך מוחלט על x", need: "absIn" },
  };

  function makeSim(ctx, { controls, baseKey, explicit, onChange }) {
    const { el, rich } = ctx;
    // מצב פנימי: הזזות, אינדקס מקדם, ושיקופים
    let s = { h: 0, k: 0, ai: 3, bi: 3, reflX: false, reflY: false, absOut: false, absIn: false };

    const toT = () =>
      T({
        a: (s.reflX ? -1 : 1) * FACTORS[s.ai],
        b: (s.reflY ? -1 : 1) / FACTORS[s.bi],
        h: s.h, k: s.k, absOut: s.absOut, absIn: s.absIn,
      });

    const readout = el("div", { class: "sim-readout math" });
    const updaters = [];
    const inputs = [];
    const changed = () => { sync(); onChange(toT()); };

    // ציר עם ידית: מספרים מתחת, כיתובי כיוון בקצוות, וערך נוכחי
    function axisSlider({ title, icon, min, max, step, ticks, get, set, valueText, ends, vertical }) {
      const inp = el("input", {
        type: "range", min, max, step, dir: "ltr", "aria-label": title,
        oninput: () => { set(parseFloat(inp.value)); changed(); },
      });
      inputs.push(inp);
      const val = el("span", { class: "axis-value" });
      const tickRow = el("div", { class: "axis-ticks", dir: "ltr" },
        ticks.map(({ v, label }) => {
          const p = ((v - min) / (max - min)) * 100;
          return el("span", { class: "axis-tick" + (label === "0" || label === "1" ? " zero" : ""), style: `left: calc(${p}% + ${(0.5 - p / 100) * 18}px)` }, label);
        })
      );
      updaters.push(() => { inp.value = get(); val.textContent = valueText(); });
      return el("div", { class: "axis-ctl" + (vertical ? " vertical-shift" : "") },
        el("div", { class: "axis-head" }, el("span", { class: "axis-title" }, el("span", { class: "pad-icon" }, icon), " ", title), val),
        el("div", { class: "axis-track", dir: "ltr" },
          el("span", { class: "axis-end" }, ends[0]),
          el("div", { class: "axis-mid" }, inp, tickRow),
          el("span", { class: "axis-end" }, ends[1])
        )
      );
    }

    const shiftTicks = [];
    for (let v = SHIFT.min; v <= SHIFT.max; v++) shiftTicks.push({ v, label: v % 2 === 0 ? String(v) : "·" });
    const factorTicks = FACTORS.map((_, i) => ({ v: i, label: FACTOR_LABELS[i] }));

    const blocks = [];
    if (controls.includes("h"))
      blocks.push(axisSlider({
        title: "הזזה אופקית", icon: "↔", ...SHIFT, ticks: shiftTicks,
        get: () => s.h, set: (v) => (s.h = v),
        valueText: () => shiftText(s.h, "ימינה ➡", "⬅ שמאלה"), ends: ["⬅", "➡"],
      }));
    if (controls.includes("k"))
      blocks.push(axisSlider({
        title: "הזזה אנכית", icon: "↕", ...SHIFT, ticks: shiftTicks,
        get: () => s.k, set: (v) => (s.k = v),
        valueText: () => shiftText(s.k, "למעלה ⬆", "למטה ⬇"), ends: ["⬇", "⬆"],
      }));
    if (controls.includes("a"))
      blocks.push(axisSlider({
        title: "מתיחה / כיווץ אנכי", icon: "↕", min: 0, max: FACTORS.length - 1, step: 1, ticks: factorTicks,
        get: () => s.ai, set: (v) => (s.ai = v),
        valueText: () => factorText(FACTORS[s.ai]), ends: ["כיווץ", "מתיחה"],
      }));
    if (controls.includes("b"))
      blocks.push(axisSlider({
        title: "מתיחה / כיווץ אופקי", icon: "↔", min: 0, max: FACTORS.length - 1, step: 1, ticks: factorTicks,
        get: () => s.bi, set: (v) => (s.bi = v),
        valueText: () => factorText(FACTORS[s.bi]), ends: ["כיווץ", "מתיחה"],
      }));

    const toggleEls = [];
    for (const [key, tg] of Object.entries(TOGGLES)) {
      if (!controls.includes(tg.need)) continue;
      const inp = el("input", { type: "checkbox", onchange: () => { s[key] = inp.checked; changed(); } });
      inputs.push(inp);
      updaters.push(() => (inp.checked = s[key]));
      toggleEls.push(el("label", { class: "sim-switch" }, inp, el("span", { class: "pad-icon" }, tg.icon), el("span", {}, rich(tg.text))));
    }

    const resetBtn = el("button", {
      type: "button", class: "pad-btn reset",
      onclick: () => { s = { h: 0, k: 0, ai: 3, bi: 3, reflX: false, reflY: false, absOut: false, absIn: false }; changed(); },
    }, el("span", { class: "pad-icon" }, "↺"), el("span", {}, "איפוס"));
    inputs.push(resetBtn);

    function sync() {
      updaters.forEach((u) => u());
      readout.textContent = "g(x) = " + formula(toT(), baseKey, explicit);
    }
    sync();

    return {
      el: el("div", { class: "sim" },
        el("div", { class: "axis-grid" }, blocks),
        el("div", { class: "sim-switches" }, toggleEls, resetBtn),
        el("div", { class: "sim-general" }, rich("הצורה הכללית: $g(x) = a·f(b(x - h)) + k$"))
      ),
      set(t) {
        t = T(t);
        s = {
          h: Math.min(SHIFT.max, Math.max(SHIFT.min, t.h)),
          k: Math.min(SHIFT.max, Math.max(SHIFT.min, t.k)),
          ai: nearestFactor(Math.abs(t.a)),
          bi: nearestFactor(1 / Math.abs(t.b || 1)),
          reflX: t.a < 0, reflY: t.b < 0, absOut: t.absOut, absIn: t.absIn,
        };
        sync();
      },
      get: toT,
      disable() { inputs.forEach((i) => (i.disabled = true)); },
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

    let attempts = 0, solved = false, firstAnswer = null, firstMistake = null, correctText = `$${gText}$`;
    const hintBox = el("div", { "aria-live": "polite" });
    const checkBtn = el("button", { class: "btn check-btn", disabled: true }, "✓ בדיקת תשובה");
    // בשאלות בחירה הבדיקה מיידית בלחיצה על תשובה, ולכן אין צורך בכפתור
    if (q.type !== "graph-match") checkBtn.style.display = "none";
    let afterSolve = () => {};

    function fail(answerText, msg) {
      attempts++;
      if (firstAnswer === null) { firstAnswer = answerText; firstMistake = msg || "תשובה: " + answerText; }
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
        mistake: firstMistake,
        revealed,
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
      const search = { on: false }; // מחפשים תשובה נכונה נוספת
      const redraw = () => {
        // ההודעה מופיעה רק כשהסטודנט בנה את הגרף בעצמו בכפתורים, לא כשלחץ על תשובה
        const hit = fromSim && (!solved || search.on) && preview && sameFn(preview, target, f, view);
        matchBadge.replaceChildren(
          ...(hit
            ? [el("strong", {}, rich("🎯 הגרף שלכם מתלכד עם $g$! ")), q.type === "graph-match" ? "לחצו על 'בדיקת תשובה'." : search.on ? "האם הנוסחה שבניתם מופיעה בין התשובות?" : "עכשיו בחרו את התשובה המתאימה."]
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

      // הגרף והידיות זה לצד זה (בטלפון - אחד מתחת לשני)
      const stage = (title) =>
        el("div", { class: "graph-stage" },
          el("div", { class: "stage-plot" }, plot.el),
          el("aside", { class: "stage-side" },
            el("div", { class: "stage-title" }, "🎛️ ", title),
            sim.el
          )
        );

      const legend = el("div", { class: "legend" },
        legendItem(COLORS.f, null, `$${fText}$`),
        legendItem(COLORS.g, "6 4", "$g(x)$"),
        legendItem(COLORS.p, null, "הגרף שלכם")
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
          ...header, legend, stage("גררו את הידיות עד שהגרף הכתום יתלכד עם המקווקו"), matchBadge,
          el("div", { class: "actions" }, checkBtn, revealBtn),
          hintBox
        );
        return;
      }

      // graph-formula
      // alternatives: תשובות נכונות נוספות (כתיבה אחרת של אותה פונקציה)
      const alts = (q.alternatives || []).map((d) => ({ t: T(d), note: d.note, ok: true }));
      const opts = shuffle([{ t: target, ok: true }, ...alts, ...distractors]);
      let selected = null;
      // אחרי תשובה נכונה, אם יש עוד תשובות נכונות - הסטודנט מחפש אותן בעצמו
      const searchBox = el("div", { "aria-live": "polite" });
      const remaining = () => opts.map((o, j) => j).filter((j) => opts[j].ok && !buttons[j].classList.contains("correct"));
      const optText = (j) => `${LETTERS[j]}. $g(x) = ${formula(opts[j].t, baseKey, explicit)}$`;
      const revealOthersBtn = el("button", { class: "btn secondary" }, "הצגת התשובה הנוספת");
      revealOthersBtn.style.display = "none";

      const buttons = opts.map((o, i) =>
        el("button", {
          class: "option formula-opt",
          onclick: () => {
            if (buttons[i].disabled) return;
            if (search.on) return searchPick(i);
            if (solved) return;
            selected = i;
            buttons.forEach((b, j) => b.classList.toggle("selected", j === i));
            // בחירת תשובה לא מציירת אותה על הגרף (כדי לא לגלות את התשובה) -
            // הגרף הכתום זז רק מהידיות
            checkBtn.disabled = false;
            checkBtn.click(); // בדיקה מיידית בלחיצה
          },
        },
          el("b", { class: "opt-letter" }, LETTERS[i] + "."),
          rich(`$g(x) = ${formula(o.t, baseKey, explicit)}$`)
        )
      );

      const markFound = (j, label) => {
        buttons[j].classList.add("correct");
        buttons[j].disabled = true;
        if (label) buttons[j].append(el("span", { class: "mark also-mark" }, label));
      };
      const finishSearch = (foundJs, revealed) => {
        search.on = false;
        buttons.forEach((x) => (x.disabled = true));
        revealOthersBtn.style.display = "none";
        sim.disable();
        matchBadge.hidden = true;
        hintBox.querySelectorAll(".explain").forEach((e) => (e.hidden = false));
        const notes = opts.filter((o) => o.ok && o.note).map((o) => o.note);
        searchBox.replaceChildren(
          el("div", { class: "feedback good also-note-box" },
            el("strong", {}, revealed ? "✨ זו התשובה הנכונה הנוספת: " : "✨ מצוין, מצאתם גם את התשובה הנוספת! "),
            foundJs.map((j, n) => [n ? ", " : "", rich(optText(j))]),
            notes.map((t) => el("div", { class: "explain" }, rich(t)))
          )
        );
      };
      function searchPick(i) {
        const o = opts[i];
        if (o.ok) {
          markFound(i, "✓ גם נכון");
          if (!remaining().length) finishSearch([i], false);
          else searchBox.replaceChildren(el("div", { class: "hint-box" }, "✓ נכון! ויש עוד תשובה נכונה. המשיכו לחפש."));
        } else {
          buttons[i].classList.add("wrong");
          buttons[i].disabled = true;
          revealOthersBtn.style.display = "";
          searchBox.replaceChildren(
            el("div", { class: "hint-box" }, el("strong", {}, "✗ זו לא אותה פונקציה. 💡 "), rich(o.hint || diffHint(o.t, target, f, view)))
          );
        }
      }
      revealOthersBtn.addEventListener("click", () => {
        const left = remaining();
        left.forEach((j) => markFound(j, "✓ גם נכון"));
        finishSearch(left, true);
      });

      checkBtn.addEventListener("click", () => {
        if (selected === null) return;
        const o = opts[selected], b = buttons[selected];
        const ans = optText(selected);
        b.classList.remove("selected");
        if (o.ok) {
          markFound(selected);
          search.on = remaining().length > 0;
          if (!search.on) buttons.forEach((x) => (x.disabled = true));
          succeed(ans);
        } else {
          b.classList.add("wrong");
          b.disabled = true;
          selected = null;
          checkBtn.disabled = true;
          fail(ans, o.hint || diffHint(o.t, target, f, view));
        }
      });
      afterSolve = () => {
        matchBadge.hidden = true;
        if (!search.on) { sim.disable(); return; }
        // יש עוד תשובה נכונה: לא מגלים אותה - רק מספרים שהיא קיימת.
        // גם ההסבר מחכה לסוף החיפוש, כי הוא עלול לחשוף את התשובה האחרת
        hintBox.querySelectorAll(".explain").forEach((e) => (e.hidden = true));
        const n = remaining().length;
        searchBox.replaceChildren(
          el("div", { class: "hint-box search-box" },
            el("strong", {}, "✨ אתגר: "),
            n === 1
              ? "יש עוד תשובה נכונה אחת! אותה פונקציה אפשר לכתוב גם בדרך אחרת. נסו למצוא אותה לבד."
              : `יש עוד ${n} תשובות נכונות! נסו למצוא אותן לבד.`,
            el("div", { class: "search-tip" }, "🎛️ הידיות פתוחות: לחצו 'איפוס' ונסו להגיע לגרף המקווקו בדרך אחרת. כשהגרף שלכם יתלכד איתו, חפשו את הנוסחה המתאימה בין התשובות.")
          )
        );
      };
      // בשאלות מורכבות (או playground: true) הסימולטור פתוח מתחת לגרף
      root.replaceChildren(
        ...header, legend, stage("אפשר להזיז ולמתוח את f עד שהגרף הכתום ייראה כמו g"), matchBadge,
        el("p", { class: "hint" }, "בחרו את התשובה הנכונה:"),
        el("div", { class: "opt-grid" }, buttons),
        el("div", { class: "actions" }, checkBtn),
        hintBox,
        searchBox,
        el("div", { class: "actions" }, revealOthersBtn)
      );
      return;
    }

    // ===== בחירת גרף לפי נוסחה =====
    if (q.type === "graph-pick") {
      const opts = shuffle([{ t: target, ok: true }, ...(q.distractors || []).map((d) => ({ t: T(d), hint: d.hint, ok: false }))]);
      let selected = null;
      const cards = opts.map((o, i) => {
        const pl = Plot({ view, width: 320, height: 240, mini: true });
        pl.setCurves([
          { fn: f, color: COLORS.f, width: 2, opacity: 0.55 },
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
            checkBtn.click();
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
          legendItem(COLORS.f, null, `$${fText}$`),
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
      // sim: true -> ידיות עזר: הסטודנט בונה את g בעצמו (בכתום) כדי לראות לאן הנקודה זזה
      let simT = null;
      const drawCurves = () => {
        const list = [{ fn: f, color: COLORS.f, name: "f" }];
        if (solved) list.push({ fn: gFn, color: COLORS.g, dash: "10 7", name: "g" });
        else if (simT && !sameFn(simT, T(), f, view)) list.push({ fn: evalT(simT, f), color: COLORS.p, name: "הגרף שלכם" });
        plot.setCurves(list);
      };
      const sim = q.sim
        ? makeSim(ctx, {
            controls: q.controls || ["a", "b", "h", "k", ...(target.absOut || target.absIn ? ["absOut", "absIn"] : [])],
            baseKey, explicit,
            onChange: (t) => { simT = t; drawCurves(); },
          })
        : null;
      drawCurves();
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
            checkBtn.click();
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
          solved = true;
          if (sim) sim.disable();
          drawCurves();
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
          legendItem(COLORS.p, null, sim ? "הבחירה / הגרף שלכם" : "הבחירה שלכם"),
          legendItem(COLORS.g, "6 4", "$g(x)$ (יוצג אחרי פתרון)")
        ),
        sim
          ? el("div", { class: "graph-stage" },
              el("div", { class: "stage-plot" }, plot.el),
              el("aside", { class: "stage-side" },
                el("div", { class: "stage-title" }, "🎛️ ", rich("לעזרה: בנו את $g$ בעזרת הידיות וראו לאן הנקודה עוברת")),
                sim.el))
          : plot.el,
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
