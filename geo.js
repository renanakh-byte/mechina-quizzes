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

  // ---------- שאלה ----------
  function mount(root, q, ctx) {
    const { el, rich } = ctx;
    let auxShown = false;
    const figWrap = el("div", { class: "geo-fig-wrap" });
    const renderFig = () => figWrap.replaceChildren(drawFigure(q.figure, auxShown));
    renderFig();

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
    let current = 0;

    function partDone() {
      current++;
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
        correctText: q.parts.map((p, i) => `${String.fromCharCode(1488 + i)}. ${p.options ? p.options[p.answer] : fmt(p.answer)}`).join(" · "),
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

      if (p.options) {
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
        const inp = el("input", {
          class: "text-answer num-answer", type: "text", inputmode: "decimal", dir: "ltr",
          placeholder: "תשובה", autocomplete: "off",
          onkeydown: (e) => { if (e.key === "Enter") check(); },
        });
        const btn = el("button", { class: "btn", onclick: () => check() }, "בדיקה");
        function check() {
          if (inp.disabled) return;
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
        el("div", { class: "geo-fig-col" }, figWrap, auxBtn),
        el("div", { class: "geo-parts" }, partEls)
      )
    );
  }

  window.GeoQ = { mount, _internals: { parseNum, close } };
})();
