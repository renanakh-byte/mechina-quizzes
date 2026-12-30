// ============================================================
//  ביטויים אלגבריים-טריגונומטריים שהסטודנט מקליד ("הביעו את ... באמצעות ...")
//  בסעיף geo:  { q, expr: "m·tan(α)", mistakes: [["m·sin(α)", "רמז"], ...], solution }
//    expr      - התשובה הנכונה בצורה המצומצמת (באותו כתיב כמו בפתרונות: ·, ², √, ½, °, a / b)
//    alts      - (לא חובה) צורות מצומצמות נוספות שמתקבלות בלי הערה, למשל ["R·sin(2α)"]
//    mistakes  - טעויות נפוצות: ביטוי שגוי + הרמז שמוצג כשהסטודנט הקליד ביטוי ששקול לו
//    vars      - (לא חובה) תחום הערכים לבדיקה, למשל { α: [5, 40] }. ברירת מחדל: אות יוונית 10°-80°, אות לטינית 1-10
//  הבדיקה מספרית: מציבים ערכים אקראיים בשני הביטויים. אם הם שווים בכל ההצבות - התשובה נכונה,
//  ולכן כל כתיבה שקולה מתקבלת (זהויות, סדר אחר, שבר אחר). הזוויות במעלות.
//  ביטוי נכון שארוך בבירור מהתשובה המצומצמת מתקבל, עם הערה שאפשר לצמצם.
// ============================================================
(function () {
  "use strict";
  const FUNCS = ["sin", "cos", "tan", "sqrt"];
  const GREEK = "αβγδθφω";
  const D = Math.PI / 180;

  // ---------- פירוק לאסימונים ----------
  function tokenize(src) {
    const s = String(src).replace(/\$/g, "").replace(/[−–]/g, "-").replace(/[×*]/g, "·").replace(/÷/g, "/").replace(/\s+/g, " ").trim();
    const t = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === " ") { i++; continue; }
      const fn = FUNCS.find((f) => s.startsWith(f, i));
      if (fn) { t.push({ k: "fn", v: fn === "sqrt" ? "√" : fn }); i += fn.length; continue; }
      if (/[0-9.]/.test(c)) {
        const m = /^[0-9]*\.?[0-9]+|^[0-9]+\.?/.exec(s.slice(i));
        t.push({ k: "num", v: parseFloat(m[0]), text: m[0] });
        i += m[0].length;
        continue;
      }
      if (c === "½" || c === "¼" || c === "¾") { t.push({ k: "num", v: { "½": 0.5, "¼": 0.25, "¾": 0.75 }[c], text: c }); i++; continue; }
      if (/[A-Za-z]/.test(c) || GREEK.includes(c)) { t.push({ k: "var", v: c }); i++; continue; }
      if (c === "√") { t.push({ k: "fn", v: "√" }); i++; continue; }
      if (c === "²" || c === "³") { t.push({ k: "sup", v: c === "²" ? 2 : 3 }); i++; continue; }
      if (c === "°") { t.push({ k: "deg" }); i++; continue; }
      if ("+-·/^()".includes(c)) { t.push({ k: "op", v: c }); i++; continue; }
      throw new Error("תו לא מוכר: " + c);
    }
    return t;
  }

  // ---------- ניתוח ----------
  // סדר קדימויות: + -  ←  · /  ←  כפל צמוד (2a, a sin(α))  ←  חזקה  ←  פונקציה ומספר.
  // כפל צמוד קושר חזק יותר מ-/, כמו בכתב יד: a / 2b = a חלקי 2b.
  function parse(src) {
    const t = tokenize(src);
    let p = 0;
    const peek = () => t[p];
    const isOp = (v) => t[p] && t[p].k === "op" && t[p].v === v;
    const fail = (msg) => { throw new Error(msg); };

    function expr() {
      let n = term();
      while (isOp("+") || isOp("-")) { const op = t[p++].v; n = { k: op, a: n, b: term() }; }
      return n;
    }
    function term() {
      let n = juxt();
      while (isOp("·") || isOp("/")) {
        const op = t[p++].v;
        if (op === "/" && isOp("(")) {
          // מכנה בסוגריים נגמר בסוגר: (1)/(2)c² = חצי c²
          n = { k: "/", a: n, b: power() };
          while (startsFactor()) n = { k: "*", a: n, b: power(), imp: true };
        } else n = { k: op === "·" ? "*" : "/", a: n, b: juxt() };
      }
      return n;
    }
    const startsFactor = () => { const x = peek(); return x && (x.k === "num" || x.k === "var" || x.k === "fn" || (x.k === "op" && x.v === "(")); };
    function juxt() {
      if (isOp("-")) { p++; return { k: "neg", a: juxt() }; }
      if (isOp("+")) { p++; return juxt(); }
      let n = power();
      while (startsFactor()) n = { k: "*", a: n, b: power(), imp: true };
      return n;
    }
    function power() {
      let n = atom();
      for (;;) {
        if (peek() && peek().k === "sup") { n = { k: "^", a: n, b: { k: "num", v: t[p++].v } }; continue; }
        if (isOp("^")) { p++; n = { k: "^", a: n, b: isOp("-") ? (p++, { k: "neg", a: atom() }) : atom() }; continue; }
        return n;
      }
    }
    function atom() {
      const x = peek();
      if (!x) fail("הביטוי לא שלם");
      if (x.k === "num") {
        p++;
        const n = { k: "num", v: x.v, text: x.text };
        if (peek() && peek().k === "deg") { p++; n.deg = true; }
        return n;
      }
      if (x.k === "var") { p++; if (peek() && peek().k === "deg") p++; return { k: "var", v: x.v }; }
      if (x.k === "op" && x.v === "(") {
        p++;
        const n = expr();
        if (!isOp(")")) fail("חסר סוגר )");
        p++;
        return { k: "()", a: n };
      }
      if (x.k === "fn") {
        p++;
        // sin²(α), sin^2 α
        let pw = null;
        if (peek() && peek().k === "sup") pw = { k: "num", v: t[p++].v };
        else if (isOp("^") && x.v !== "√") { p++; pw = atom(); }
        let arg;
        if (isOp("(")) arg = atom();
        else {
          // בלי סוגריים: sin α, sin 2α, √2 - הארגומנט הוא מכפלה צמודה של מספרים ומשתנים
          if (!peek() || !(peek().k === "num" || peek().k === "var")) fail("אחרי " + (x.v === "√" ? "√" : x.v) + " צריך ארגומנט");
          arg = atom();
          if (x.v !== "√") while (peek() && (peek().k === "num" || peek().k === "var")) arg = { k: "*", a: arg, b: atom(), imp: true };
        }
        const f = { k: "fn", f: x.v, a: arg.k === "()" ? arg.a : arg };
        return pw ? { k: "^", a: f, b: pw } : f;
      }
      if (x.k === "op" && x.v === ")") fail("סוגר ) מיותר");
      fail("הביטוי לא שלם");
    }

    if (!t.length) fail("הביטוי ריק");
    const n = expr();
    if (p < t.length) fail(isOp(")") ? "סוגר ) מיותר" : "הביטוי לא תקין");
    return n;
  }

  // ---------- חישוב ----------
  function evaluate(n, env) {
    switch (n.k) {
      case "num": return n.v;
      case "var": return env[n.v];
      case "()": return evaluate(n.a, env);
      case "neg": return -evaluate(n.a, env);
      case "+": return evaluate(n.a, env) + evaluate(n.b, env);
      case "-": return evaluate(n.a, env) - evaluate(n.b, env);
      case "*": return evaluate(n.a, env) * evaluate(n.b, env);
      case "/": return evaluate(n.a, env) / evaluate(n.b, env);
      case "^": return Math.pow(evaluate(n.a, env), evaluate(n.b, env));
      case "fn": {
        const v = evaluate(n.a, env);
        return n.f === "sin" ? Math.sin(v * D) : n.f === "cos" ? Math.cos(v * D) : n.f === "tan" ? Math.tan(v * D) : Math.sqrt(v);
      }
    }
    return NaN;
  }

  const varsOf = (n, out = new Set()) => {
    if (!n) return out;
    if (n.k === "var") out.add(n.v);
    varsOf(n.a, out); varsOf(n.b, out);
    return out;
  };

  // גודל הביטוי (מספר הצמתים) - למדידת "מצומצם"
  const size = (n) => (!n ? 0 : n.k === "()" ? size(n.a) : 1 + size(n.a) + size(n.b));

  // ---------- שקילות מספרית ----------
  // מחזיר true אם שני הביטויים שווים בכל ההצבות האקראיות
  function equivalent(a, b, ranges) {
    const names = [...new Set([...varsOf(a), ...varsOf(b)])];
    let rnd = 12345; // הצבות קבועות - תוצאה זהה בכל פעם
    const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    let good = 0;
    for (let trial = 0; trial < 40 && good < 6; trial++) {
      const env = {};
      for (const v of names) {
        const [lo, hi] = (ranges && ranges[v]) || (GREEK.includes(v) ? [10, 80] : [1, 10]);
        env[v] = lo + (hi - lo) * rand();
      }
      const x = evaluate(a, env), y = evaluate(b, env);
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e7 || Math.abs(y) > 1e7) continue;
      if (Math.abs(x - y) > 1e-7 * Math.max(1, Math.abs(x), Math.abs(y))) return false;
      good++;
    }
    return good >= 3;
  }

  // ---------- האם הביטוי מצומצם? ----------
  // מחזיר סיבה (טקסט) אם הביטוי הנכון של הסטודנט אינו מצומצם, אחרת null.
  // simplest - הצורות המצומצמות (expr ו-alts), ranges - תחומי ההצבה
  function unsimplified(n, simplest, ranges) {
    const strip = (x) => (x && x.k === "()" ? strip(x.a) : x);
    const isNum = (x) => strip(x).k === "num";
    let why = null;
    const visit = (x) => {
      if (!x || why) return;
      x = strip(x);
      const a = strip(x.a), b = strip(x.b);
      if (["+", "-", "*", "/"].includes(x.k) && a && b && isNum(a) && isNum(b) && !a.deg && !b.deg) {
        const q = a.v / b.v;
        if (x.k !== "/" || Number.isInteger(q) || (Number.isInteger(a.v) && Number.isInteger(b.v) && gcd(a.v, b.v) > 1)) why = "אפשר לחשב את הפעולה בין המספרים.";
      }
      if (!why && (x.k === "*" || x.k === "/") && b && b.k === "num" && b.v === 1) why = "כפל או חילוק ב-1 מיותרים.";
      if (!why && x.k === "*" && a && a.k === "num" && a.v === 1) why = "כפל ב-1 מיותר.";
      if (!why && (x.k === "+" || x.k === "-") && ((b && b.k === "num" && b.v === 0) || (a && a.k === "num" && a.v === 0))) why = "חיבור או חיסור של 0 מיותרים.";
      if (!why && (x.k === "+" || x.k === "-")) {
        const terms = [];
        const flat = (y, sign) => { y = strip(y); if (y.k === "+" || y.k === "-") { flat(y.a, sign); flat(y.b, y.k === "-" ? -sign : sign); } else terms.push(y); };
        flat(x, 1);
        for (let i = 0; i < terms.length && !why; i++)
          for (let j = i + 1; j < terms.length && !why; j++)
            if (proportional(terms[i], terms[j], ranges)) why = "יש בביטוי איברים דומים שאפשר לכנס.";
        if (why) return;
      }
      visit(x.a); visit(x.b);
    };
    visit(n);
    if (why) return why;
    const best = Math.min(...simplest.map(size));
    return size(n) > best + 3 ? "אפשר לכתוב אותו בצורה קצרה יותר." : null;
  }
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  // שני איברים דומים: היחס ביניהם קבוע (למשל a ו-2a, או b·cos(α) ו-3b·cos(α))
  function proportional(a, b, ranges) {
    const names = [...new Set([...varsOf(a), ...varsOf(b)])];
    let rnd = 777, ratio = null, good = 0;
    const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    for (let trial = 0; trial < 20 && good < 4; trial++) {
      const env = {};
      for (const v of names) { const [lo, hi] = (ranges && ranges[v]) || (GREEK.includes(v) ? [10, 80] : [1, 10]); env[v] = lo + (hi - lo) * rand(); }
      const r = evaluate(a, env) / evaluate(b, env);
      if (!Number.isFinite(r) || r === 0) continue;
      if (ratio === null) ratio = r;
      else if (Math.abs(r - ratio) > 1e-7 * Math.max(1, Math.abs(ratio))) return false;
      good++;
    }
    if (good < 3) return false;
    // רק יחס של שבר פשוט (a ו-2a). a ו-a·sin(60°) אינם איברים דומים.
    for (let d = 1; d <= 12; d++) if (Math.abs(ratio * d - Math.round(ratio * d)) < 1e-6) return true;
    return false;
  }

  // ---------- תצוגה בכתיב של האתר (שבר עם קו אופקי דרך rich) ----------
  const SUP = { 2: "²", 3: "³" };
  function show(n) {
    switch (n.k) {
      case "num": return (n.text || String(n.v)) + (n.deg ? "°" : "");
      case "var": return n.v;
      case "()": return "(" + show(n.a) + ")";
      case "neg": return "-" + wrap(n.a, ["+", "-"]);
      case "+": return show(n.a) + " + " + show(n.b);
      case "-": return show(n.a) + " - " + wrap(n.b, ["+", "-"]);
      case "*": {
        const L = wrap(n.a, ["+", "-", "/"]), R = wrap(n.b, ["+", "-", "/", "neg"]);
        // 2a, 2sin(α), ½a - בלי נקודת כפל אחרי מספר
        const tight = n.a.k === "num" && (n.b.k === "var" || n.b.k === "fn" || (n.b.k === "^" && n.b.a.k !== "num"));
        return L + (tight ? "" : "·") + R;
      }
      case "/": {
        const num = wrap(n.a, ["+", "-", "/"]);
        const den = ["var", "num", "fn", "^", "()"].includes(n.b.k) ? show(n.b) : "(" + show(n.b) + ")";
        return num + " / " + den;
      }
      case "^": {
        const e = n.b.k === "num" && SUP[n.b.v];
        if (n.a.k === "fn" && n.a.f !== "√" && e) return n.a.f + e + "(" + show(n.a.a) + ")";
        const base = ["var", "num", "()"].includes(n.a.k) ? show(n.a) : "(" + show(n.a) + ")";
        return base + (e || "^(" + show(n.b) + ")");
      }
      case "fn":
        if (n.f === "√") return "√" + (["var", "num"].includes(n.a.k) ? show(n.a) : "(" + show(n.a) + ")");
        return n.f + "(" + show(n.a) + ")";
    }
    return "?";
  }
  const wrap = (n, kinds) => (kinds.includes(n.k) ? "(" + show(n) + ")" : show(n));

  window.Expr = { parse, evaluate, equivalent, unsimplified, size, show, varsOf, GREEK };
})();
