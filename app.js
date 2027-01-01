(function () {
  "use strict";

  const app = document.getElementById("app");
  // מציג תוכן במסך הראשי (מדלג על null, כדי שלא יופיע הכיתוב "null")
  const show = (...nodes) => app.replaceChildren(...nodes.filter((n) => n != null && n !== false));
  const quizzes = window.QUIZZES || [];
  const STORAGE_KEY = "mechina-quiz-best";
  const authorOf = (quiz) => quiz.author || (window.SITE && window.SITE.author);
  const byline = (quiz) => (authorOf(quiz) ? el("p", { class: "byline" }, `הוכן על ידי ${authorOf(quiz)}`) : null);

  // ---------- כלים ----------
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) node.setAttribute(k, v);
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  };

  // עיצוב נוסחאות:
  //   2^x , 2^(x - 1)  -> מעריך מורם (בלי הסוגריים)
  //   √x , √(x - 2)    -> סימן שורש עם קו מעל הביטוי שבתוכו (בלי הסוגריים)
  // שבר: a / b  ->  מונה מעל מכנה עם קו שבר אופקי.
  // המונה: הביטוי שצמוד משמאל ל-/ (כולל מכפלות עם ·), המכנה: מילה/מספר/פונקציה או (...)
  const TERM_CH = /[\w.°²³⁴⁻¹₀-₉∛√^|α-ωΑ-Ω']/;
  // בשברים: קו ערך מוחלט אינו חלק מאיבר, אלא סוגר קבוצה |...|
  const FR_CH = /[\w.°²³⁴⁻¹₀-₉∛√^α-ωΑ-Ω']/;
  function findFraction(src) {
    // השבר ה"חיצוני" ביותר קודם (הכי מעט סוגריים סביבו)
    // שבר בתוך √(...) או ^(...) מטופל בתוך השורש/המעריך, ולא כאן
    let i = -1, best = Infinity, depth = 0;
    const groups = []; // לכל סוגר פתוח: האם הוא של √ או ^
    for (let m = 0; m < src.length; m++) {
      if (src[m] === "(") { depth++; groups.push(src[m - 1] === "√" || src[m - 1] === "^"); }
      else if (src[m] === ")") { depth--; groups.pop(); }
      else if (src[m] === "/" && depth < best && !groups.includes(true)) { best = depth; i = m; }
    }
    if (i < 0) return null;
    // --- מונה (סריקה אחורה) ---
    let j = i - 1;
    while (j >= 0 && src[j] === " ") j--;
    const numEnd = j + 1;
    for (;;) {
      if (src[j] === "|") {
        const open = src.lastIndexOf("|", j - 1);
        if (open < 0) break;
        j = open - 1;
        while (j >= 0 && FR_CH.test(src[j])) j--;
      } else if (src[j] === ")") {
        let d = 0;
        const close = j;
        for (; j >= 0; j--) { if (src[j] === ")") d++; else if (src[j] === "(" && --d === 0) break; }
        if (j < 0) { j = close; break; } // אין סוגר פותח מתאים - עוצרים כאן
        j--;
        while (j >= 0 && FR_CH.test(src[j])) j--;
      } else if (j >= 0 && FR_CH.test(src[j])) {
        while (j >= 0 && FR_CH.test(src[j])) j--;
        if (src[j] === ")") continue;
      } else break;
      if (src[j] === "·") { j--; continue; }
      break;
    }
    const numStart = j + 1;
    // --- מכנה (סריקה קדימה) ---
    let k = i + 1;
    while (k < src.length && src[k] === " ") k++;
    const denStart = k;
    const matchParen = (a) => { let d = 0, m = a; for (; m < src.length; m++) { if (src[m] === "(") d++; else if (src[m] === ")" && --d === 0) break; } return m; };
    if (src[k] === "(") k = matchParen(k) + 1;
    else if (src[k] === "|") { const c = src.indexOf("|", k + 1); k = c < 0 ? k : c + 1; }
    else {
      while (k < src.length && FR_CH.test(src[k])) k++;
      if (src[k] === "(") k = matchParen(k) + 1;
    }
    if (numStart >= numEnd || denStart >= k) return null;
    const unwrap = (t) => {
      if (t[0] !== "(" || t[t.length - 1] !== ")") return t;
      let d = 0;
      for (let m = 0; m < t.length; m++) { if (t[m] === "(") d++; else if (t[m] === ")" && --d === 0 && m < t.length - 1) return t; }
      return t.slice(1, -1);
    };
    return { before: src.slice(0, numStart), num: unwrap(src.slice(numStart, numEnd)), den: unwrap(src.slice(denStart, k)), after: src.slice(k) };
  }

  const mathNodes = (src) => {
    const fr = findFraction(src);
    if (fr) {
      return [
        ...mathNodes(fr.before),
        el("span", { class: "frac" }, el("span", { class: "frac-num" }, mathNodes(fr.num)), el("span", { class: "frac-den" }, mathNodes(fr.den))),
        ...mathNodes(fr.after),
      ];
    }
    const out = [];
    let buf = "";
    const flush = () => { if (buf) { out.push(buf); buf = ""; } };
    // מחזיר את הביטוי שאחרי האופרטור: (…) מאוזן, או מילה/מספר אחד
    const group = (start) => {
      if (src[start] === "(") {
        let depth = 0, j = start;
        for (; j < src.length; j++) {
          if (src[j] === "(") depth++;
          else if (src[j] === ")" && --depth === 0) break;
        }
        return [src.slice(start + 1, j), j + 1];
      }
      const m = /^-?[\w.|]+/.exec(src.slice(start));
      const s = m ? m[0] : "";
      return [s, start + s.length];
    };
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === "^" || c === "√") {
        const [inner, next] = group(i + 1);
        flush();
        out.push(
          c === "^"
            ? el("sup", {}, mathNodes(inner))
            : el("span", { class: "sqrt" + (findFraction(inner) ? " tall" : "") }, el("span", { class: "sqrt-sign" }, "√"), el("span", { class: "radicand" }, mathNodes(inner)))
        );
        i = next;
        continue;
      }
      buf += c;
      i++;
    }
    flush();
    return out;
  };

  // שמות באנגלית בתוך משפט בעברית (ABC, AD...) מבודדים זה מזה,
  // כדי שהסדר שלהם יישמר: "במשולש ABC, AD הוא..." ולא "במשולש AD ,ABC"
  const latinIsolate = (text) =>
    String(text).split(/([A-Za-z][A-Za-z0-9]*)/).filter(Boolean).map((t, i) =>
      /^[A-Za-z]/.test(t) ? el("bdi", {}, t) : document.createTextNode(t));

  // טקסט עשיר: $...$ = נוסחה (משמאל לימין), **...** = הדגשה,
  // [[מונה // מכנה]] = שבר עם קו שבר אופקי בתוך טקסט בעברית (מימין לשמאל)
  const rich = (text) =>
    String(text ?? "")
      .split(/(\[\[.+?\]\]|\$[^$]+\$|\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map((part) => {
        const tf = /^\[\[(.+?)\s*\/\/\s*(.+?)\]\]$/.exec(part);
        if (tf) return el("span", { class: "frac tfrac", dir: "rtl" }, el("span", { class: "frac-num" }, rich(tf[1])), el("span", { class: "frac-den" }, rich(tf[2])));
        if (part.startsWith("$") && part.endsWith("$") && part.length > 1)
        {
          // נוסחה של f בכחול ושל g בירוק - כמו הקווים בגרף
          const s = part.slice(1, -1);
          const fn = /^f(\(|$)/.test(s) ? " fn-f" : /^g(\(|$)/.test(s) ? " fn-g" : "";
          return el("span", { class: "math" + fn, dir: "ltr" }, mathNodes(s));
        }
        if (part.startsWith("**") && part.endsWith("**")) return el("strong", {}, latinIsolate(part.slice(2, -2)));
        return latinIsolate(part);
      });

  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // טקסט שרובו באנגלית יוצג משמאל לימין
  const isLatin = (s) => /^[\x00-\x7F\s²³·√±×÷≤≥≠]*$/.test(String(s)) && /[A-Za-z0-9]/.test(String(s));

  const normalize = (s) =>
    String(s).trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,!?;:"'״׳]/g, "");

  const loadBest = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
  };
  const saveBest = (id, pct) => {
    try {
      const best = loadBest();
      if (!(id in best) || pct > best[id]) {
        best[id] = pct;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(best));
      }
    } catch { /* אין גישה לאחסון - לא נורא */ }
  };

  // ---------- קישורים מוגבלים (לשיתוף עם סטודנטים ומרצים) ----------
  //   ?quiz=transformations        -> רק השאלון הזה (אפשר כמה: ?quiz=a,b)
  //   ?topic=פונקציות              -> רק השאלונים שה-topic שלהם "פונקציות"
  //   בלי פרמטר                    -> כל השאלונים, חוץ מאלה שסומנו hidden: true
  //   ?teacher                     -> מצב מורה: רואים הכל (גם hidden) + כפתורי העתקת קישור.
  //                                   הדפדפן זוכר את המצב; ?teacher=off מבטל.
  const params = new URLSearchParams(location.search);
  // שאלונים שפוצלו: קישורים ישנים (?quiz=abs-1, #/abs-1) מובילים לשאלונים החדשים
  const QUIZ_ALIAS = { "abs-1": ["abs-eq", "abs-ineq"], "abs-2": ["abs-eq-2", "abs-ineq-2"] };
  const onlyQuiz = [...new Set((params.get("quiz") || "").split(",").map((s) => s.trim()).filter(Boolean)
    .flatMap((s) => QUIZ_ALIAS[s] || [s]))];
  const onlyTopic = (params.get("topic") || "").trim();
  const topicsOf = (q) => [].concat(q.topic || []);
  const siteUrl = location.origin + location.pathname;

  // ---------- שאלון משולב מהמאגר (bank.js): ?mix=id1,id2&title=... ----------
  const BANK = window.BANK || { topics: [], topicNotes: {}, questions: [] };
  // המאגר לבנייה: שאלות bank.js + כל השאלות מהשאלונים הרגילים שב-BANK.fromQuizzes
  //   (מזהה: <שאלון>.<מספר שאלה>, או <שאלון>.<n> כשלשאלה יש n קבוע; נושא ותת-נושא לפי השאלון)
  const POOL = BANK.questions.slice();
  for (const [qid, [topic, sub]] of Object.entries(BANK.fromQuizzes || {})) {
    const qz = quizzes.find((z) => z.id === qid);
    if (!qz) continue;
    qz.questions.forEach((q, i) => POOL.push({ ...q, id: `${qid}.${q.n || i + 1}`, title: `${qz.title} · שאלה ${i + 1}`,
      topics: [topic], sub: [sub], src: qz.title }));
  }
  const bankById = Object.fromEntries(POOL.map((q) => [q.id, q]));
  // was: מזהה ישן (או רשימת מזהים) של השאלה (לפני פיצול שאלון), כדי שקישורי שאלון משולב ישנים ימשיכו לעבוד
  POOL.forEach((q) => [].concat(q.was || []).forEach((w) => { if (!bankById[w]) bankById[w] = q; }));
  const SUBS = BANK.subtopics || {};
  const allSubs = Object.values(SUBS).flat();
  // תתי-הנושאים שהיו בגרסה הראשונה (לשמירות ישנות בלי known)
  const OLD_SUBS = ["משולשים", "מלבן", "ריבוע", "מעוין", "מקבילית", "דלתון", "טרפז", "מעגל", "מרובע חסום במעגל", "משיקים", "מערכת משוואות"];
  const topicOfSub = (s) => Object.keys(SUBS).find((t) => SUBS[t].includes(s));
  // שאלה מתאימה: כל הנושאים שלה נבחרו, ובכל נושא - לפחות אחד מתתי-הנושאים שלה נבחר
  const fits = (q, topics, subs) => q.topics.every((t) => {
    if (!topics.includes(t)) return false;
    const mine = (q.sub || []).filter((x) => topicOfSub(x) === t);
    return !mine.length || mine.some((x) => subs.includes(x));
  });
  const mixIds = (params.get("mix") || "").split(",").map((s) => s.trim()).filter((id) => bankById[id]);
  const mixUrl = (ids, title) => `${siteUrl}?mix=${ids.join(",")}` + (title ? `&title=${encodeURIComponent(title)}` : "");
  const hashStr = (str) => { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
  function makeMixQuiz(ids, title) {
    const qs = ids.map((id) => bankById[id]).filter(Boolean);
    const topics = BANK.topics.filter((t) => qs.some((q) => q.topics.includes(t)));
    return {
      id: "mix-" + hashStr(ids.join(",")),
      title: title || "שאלון משולב",
      icon: "🧩",
      description: `${qs.length} שאלות משולבות: ${topics.join(", ")}`,
      topic: topics,
      shuffle: false,
      note: "📌 " + topics.map((t) => BANK.topicNotes[t]).filter(Boolean).join(" ") + " עגלו את התשובות ל-2 ספרות אחרי הנקודה.",
      questions: qs,
      share: mixUrl(ids, title),
    };
  }

  const limited = onlyQuiz.length > 0 || onlyTopic !== "" || mixIds.length > 0;

  const TEACHER_KEY = "mechina-teacher";
  if (params.has("teacher")) {
    try {
      if (params.get("teacher") === "off") localStorage.removeItem(TEACHER_KEY);
      else localStorage.setItem(TEACHER_KEY, "1");
    } catch { /* אין אחסון */ }
  }
  let teacher = params.has("teacher") && params.get("teacher") !== "off";
  try { teacher = teacher || (params.get("teacher") !== "off" && localStorage.getItem(TEACHER_KEY) === "1"); } catch { }

  // ?lecturer -> מצב מרצה (קישור למרצים אחרים): רק השאלונים שהודלקו "אצל המרצים" (lecturers.js), עם כפתורי העתקת קישור.
  //              הדפדפן זוכר את המצב; ?lecturer=off מבטל.
  const LECTURER_KEY = "mechina-lecturer";
  if (params.has("lecturer")) {
    try {
      if (params.get("lecturer") === "off") localStorage.removeItem(LECTURER_KEY);
      else localStorage.setItem(LECTURER_KEY, params.get("lecturer") || "1");
    } catch { /* אין אחסון */ }
  }
  let lecturer = params.has("lecturer") && params.get("lecturer") !== "off";
  try { lecturer = lecturer || (!teacher && params.get("lecturer") !== "off" && localStorage.getItem(LECTURER_KEY) === "1"); } catch { }
  if (lecturer) teacher = true;
  // קישור אישי של מרצה: ?lecturer=<קוד> (מאפשר קבוצות ואיסוף תוצאות)
  let lecCode = "";
  if (lecturer) {
    let v = params.get("lecturer") || "";
    if (!v) try { v = localStorage.getItem(LECTURER_KEY) || ""; } catch { }
    if (/^[a-z0-9]{6,}$/i.test(v)) lecCode = v;
  }

  // ---------- אילו שאלונים מופיעים אצל המרצים (lecturers.js בריפו) ----------
  //   במצב מורה: כפתור בכל שאלון מדליק/מכבה. השמירה כותבת את lecturers.js ב-GitHub
  //   בעזרת טוקן אישי שנשמר רק בדפדפן הזה. האתר מתעדכן אצל המרצים תוך כדקה-שתיים.
  const lecturerSet = new Set(window.LECTURER_QUIZZES || []);
  const GH = { repo: "renanakh-byte/mechina-quizzes", path: "lecturers.js", branch: "main" };
  const GH_TOKEN_KEY = "mechina-gh-token";
  const ghToken = () => { try { return localStorage.getItem(GH_TOKEN_KEY) || ""; } catch { return ""; } };
  const ghApi = (token, opts = {}) => fetch(`https://api.github.com/repos/${GH.repo}/contents/${GH.path}`
    + (opts.method ? "" : `?ref=${GH.branch}&t=${Date.now()}`), {
    cache: "no-store", ...opts,
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", ...(opts.headers || {}) },
  });
  const parseLecturers = (txt) => { const m = txt.match(/LECTURER_QUIZZES\s*=\s*(\[[\s\S]*?\])/); return m ? JSON.parse(m[1]) : []; };
  const lecturersFile = (ids) => "// השאלונים שמופיעים בקישור למרצים (?lecturer).\n"
    + "// הקובץ מתעדכן אוטומטית מכפתורי \"אצל המרצים\" במצב מורה. אפשר גם לערוך אותו ידנית: רשימת id של שאלונים.\n"
    + "window.LECTURER_QUIZZES = " + JSON.stringify(ids, null, 2) + ";\n";
  function askToken() {
    const t = (window.prompt("כדי שהכפתור ישמור באתר צריך טוקן של GitHub (פעם אחת בדפדפן הזה).\n"
      + "יוצרים אותו ב-github.com/settings/personal-access-tokens/new:\n"
      + "Repository access: רק mechina-quizzes. Permissions: Contents - Read and write.\n"
      + "הדביקי כאן את הטוקן:") || "").trim();
    if (t) try { localStorage.setItem(GH_TOKEN_KEY, t); } catch { }
    return t;
  }
  // שמירה: קוראים את הקובץ העדכני מ-GitHub, משנים רק את השאלון הזה, וכותבים
  async function setLecturerQuiz(id, on) {
    let token = ghToken() || askToken();
    if (!token) throw new Error("no-token");
    const cur = await ghApi(token);
    if (cur.status === 401 || cur.status === 403) { try { localStorage.removeItem(GH_TOKEN_KEY); } catch { } throw new Error("bad-token"); }
    if (!cur.ok) throw new Error("read " + cur.status);
    const data = await cur.json();
    const txt = new TextDecoder().decode(Uint8Array.from(atob(data.content.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
    const ids = parseLecturers(txt).filter((x) => x !== id);
    if (on) ids.push(id);
    const order = quizzes.map((q) => q.id);
    ids.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const body = lecturersFile(ids);
    const put = await ghApi(token, { method: "PUT", body: JSON.stringify({
      message: (on ? "Lecturers: show " : "Lecturers: hide ") + id, branch: GH.branch, sha: data.sha,
      content: btoa(String.fromCharCode(...new TextEncoder().encode(body))) }) });
    if (!put.ok) throw new Error("write " + put.status);
    lecturerSet.clear(); ids.forEach((x) => lecturerSet.add(x));
  }
  // במצב מורה עם טוקן: מסנכרנים את המצב מ-GitHub (האתר עצמו יכול לפגר כדקה אחרי שמירה)
  async function syncLecturers() {
    const token = ghToken();
    if (!token) return;
    try {
      const r = await ghApi(token, { headers: { Accept: "application/vnd.github.raw" } });
      if (!r.ok) return;
      const ids = parseLecturers(await r.text());
      lecturerSet.clear(); ids.forEach((x) => lecturerSet.add(x));
      document.querySelectorAll(".lect-toggle").forEach((b) => b._paint && b._paint());
    } catch { }
  }
  function lecturerToggle(q) {
    const btn = el("button", { class: "lect-toggle", type: "button" });
    btn._paint = () => {
      const on = lecturerSet.has(q.id);
      btn.classList.toggle("on", on);
      btn.textContent = on ? "👩‍🏫 אצל המרצים: דולק" : "👩‍🏫 אצל המרצים: כבוי";
      btn.title = on ? "לחיצה תסתיר את השאלון מהקישור למרצים" : "לחיצה תציג את השאלון בקישור למרצים";
    };
    btn._paint();
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = "שומר…";
      try {
        await setLecturerQuiz(q.id, !lecturerSet.has(q.id));
        btn._paint(); btn.textContent += " ✓";
        setTimeout(btn._paint, 2500);
      } catch (err) {
        btn._paint();
        if (err.message === "bad-token") alert("הטוקן לא עבד (אולי פג תוקפו או שאין לו הרשאת כתיבה). נסי שוב עם טוקן חדש.");
        else if (err.message !== "no-token") alert("השמירה לא הצליחה (" + err.message + "). בדקי את החיבור לאינטרנט ונסי שוב.");
      } finally { btn.disabled = false; }
    });
    return btn;
  }

  const visible = mixIds.length ? [makeMixQuiz(mixIds, (params.get("title") || "").trim())]
    : onlyQuiz.length ? quizzes.filter((q) => onlyQuiz.includes(q.id))
    : onlyTopic ? quizzes.filter((q) => topicsOf(q).includes(onlyTopic))
    : lecturer ? quizzes.filter((q) => lecturerSet.has(q.id))
    : teacher ? quizzes
    : quizzes.filter((q) => !q.hidden);

  const shareUrl = (key, value) => `${siteUrl}?${key}=${encodeURIComponent(value)}`;

  // כפתור שמעתיק קישור (לא מפעיל את מה שמתחתיו)
  const copyBtn = (url, label = "🔗 העתק קישור לסטודנטים") => {
    const btn = el("button", { class: "copy-btn", type: "button", title: decodeURIComponent(url) }, label);
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      try { await navigator.clipboard.writeText(url); btn.textContent = "הועתק ✓"; }
      catch { window.prompt("העתיקו את הקישור:", url); }
      setTimeout(() => (btn.textContent = label), 1800);
    });
    return btn;
  };


  // ============================================================
  //  תוצאות למרצים: גיליון Google דרך Apps Script (הקוד וההוראות בתיקייה apps-script)
  //   קישור לסטודנטים עם &g=<מזהה קבוצה> -> הסטודנט מקליד שם, והתוצאות נשלחות לגיליון של המרצה.
  // ============================================================
  const RESULTS_URL = (window.SITE && window.SITE.resultsUrl) || "";
  const groupParam = (params.get("g") || "").trim();
  const collect = !!(RESULTS_URL && groupParam);
  const lecResults = () => lecturer && lecCode && RESULTS_URL;
  const ADMIN_KEY = "mechina-admin-key";
  const adminKey = () => { try { return localStorage.getItem(ADMIN_KEY) || ""; } catch { return ""; } };

  async function api(action, data = {}) {
    if (!RESULTS_URL) throw new Error("האתר עוד לא מחובר לגיליון התוצאות");
    const r = await fetch(RESULTS_URL, { method: "POST", body: JSON.stringify({ action, ...data }) });
    if (!r.ok) throw new Error("שגיאת רשת " + r.status);
    const res = await r.json();
    if (res.error) throw new Error(res.error);
    return res;
  }
  // טקסט פשוט (בלי נוסחאות ועיצוב) לגיליון
  const plain = (str, n = 120) => String(str == null ? "" : str)
    .replace(/\[\[(.+?)\s*\/\/\s*(.+?)\]\]/g, "$1 / $2").replace(/\$|\*\*/g, "").replace(/\s+/g, " ").trim().slice(0, n);

  // ---------- עריכת קבוצות (למרצה, ולי בדף "מרצים ותוצאות") ----------
  function groupsEditor(auth, groups, onChange) {
    const box = el("div", { class: "groups" });
    const run = async (btn, action, data) => {
      btn.disabled = true;
      try {
        const res = await api(action, { ...auth, ...data });
        if (onChange) onChange(res.groups);
        draw(res.groups);
      } catch (e) { alert("הפעולה לא הצליחה: " + e.message); btn.disabled = false; }
    };
    const draw = (list) => {
      const inp = el("input", { class: "text-answer", type: "text", placeholder: "קבוצה חדשה, למשל: מתמטיקה · סמסטר א' תשפ״ז" });
      const add = el("button", { class: "copy-btn", type: "button" }, "➕ הוספה");
      add.addEventListener("click", () => { const name = inp.value.trim(); if (name) run(add, "group.add", { name }); });
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") add.click(); });
      box.replaceChildren(
        list.length
          ? el("ul", { class: "group-list" }, list.map((g) => {
              const ren = el("button", { class: "copy-btn", type: "button", title: "שינוי שם" }, "✏️ שינוי שם");
              ren.addEventListener("click", () => {
                const name = (window.prompt("שם חדש לקבוצה:", g.name) || "").trim();
                if (name && name !== g.name) run(ren, "group.rename", { gid: g.id, name });
              });
              const del = el("button", { class: "copy-btn danger", type: "button", title: "מחיקה" }, "🗑️ מחיקה");
              del.addEventListener("click", () => {
                if (confirm(`למחוק את הקבוצה "${g.name}"?\nכל התוצאות של הקבוצה יימחקו מהגיליון, וקישורים שנשלחו עם הקבוצה הזו יפסיקו לאסוף תוצאות.`))
                  run(del, "group.delete", { gid: g.id });
              });
              return el("li", {},
                el("span", { class: "group-name" }, g.name),
                el("small", {}, g.count ? `${g.count} הגשות` : "אין עדיין הגשות"),
                el("span", { class: "group-btns" }, ren, del));
            }))
          : el("p", { class: "hint" }, "עוד אין קבוצות."),
        el("div", { class: "group-add" }, inp, add));
    };
    draw(groups);
    return box;
  }

  // ---------- מרצה: הפרטים והקבוצות שלו ----------
  let lecInfo = null; // { name, sheetUrl, groups }
  const loadLecInfo = async () => (lecInfo = await api("lecturer.get", { lec: lecCode }));
  function lecturerPanel() {
    const box = el("div", { class: "card lect-panel" }, el("p", { class: "hint" }, "טוען את הקבוצות שלך…"));
    const fill = () => box.replaceChildren(
      el("h2", {}, `שלום ${lecInfo.name} 👋`),
      el("p", {}, "כשמעתיקים קישור לשאלון אפשר לבחור קבוצה. הסטודנטים שנכנסים דרך הקישור מקלידים שם, והתוצאות שלהם נכנסות לגיליון שלך."),
      el("div", { class: "card-share" },
        el("a", { class: "btn", href: "#/results" }, "📈 התוצאות של הסטודנטים שלי"),
        lecInfo.sheetUrl ? el("a", { class: "copy-btn", href: lecInfo.sheetUrl, target: "_blank", rel: "noopener" }, "📊 גיליון התוצאות שלי") : null),
      el("h3", {}, "הקבוצות שלי (קורסים וסמסטרים)"),
      groupsEditor({ lec: lecCode }, lecInfo.groups, (g) => (lecInfo.groups = g)));
    if (lecInfo) fill();
    else loadLecInfo().then(fill).catch((e) =>
      box.replaceChildren(el("div", { class: "feedback bad" }, "לא הצלחנו לטעון את הפרטים שלך: " + e.message)));
    return box;
  }

  // ---------- מרצה: התוצאות של הסטודנטים שלו בלבד (#/results) ----------
  //   אותו מידע כמו בגיליון, מחושב כאן מהשורות של הקבוצות של המרצה (lecturer.results ב-Code.gs)
  const RV = { g: "", quiz: "", find: "", tab: "stu", open: "", at: {} }; // הבחירות בדף, נשמרות בזמן הגלישה
  let resData = null;
  const normName = (s) => String(s).trim().replace(/\s+/g, " ").toLowerCase();
  const heCmp = (a, b) => String(a).localeCompare(String(b), "he", { numeric: true });
  const fmtDate = (t) => (t ? new Date(t).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
  const groupRows = (rows, keyFn) => {
    const m = new Map();
    rows.forEach((r) => { const k = keyFn(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
    return [...m.values()];
  };
  const pctBar = (v) => isNaN(v) ? "" : el("span", { class: "res-bar " + (v >= 75 ? "hi" : v >= 50 ? "mid" : "lo") },
    el("span", { class: "track" }, el("i", { style: `width:${Math.max(0, Math.min(100, v))}%` })), el("b", {}, Math.round(v) + "%"));

  // טבלה עם מיון בלחיצה על כותרת, ושורת פירוט שנפתחת בלחיצה על שורה (opts.detail)
  function dataTable(cols, rows, opts = {}) {
    const wrap = el("div", { class: "res-table-wrap" });
    if (!rows.length) { wrap.append(el("p", { class: "res-empty" }, "אין עדיין נתונים.")); return wrap; }
    let sortI = opts.sort == null ? -1 : opts.sort, dir = opts.dir || 1;
    const draw = () => {
      const list = rows.slice();
      if (sortI >= 0) {
        const get = cols[sortI].get;
        list.sort((a, b) => {
          const x = get(a), y = get(b);
          return (typeof x === "number" && typeof y === "number" ? x - y : heCmp(x, y)) * dir;
        });
      }
      const body = [];
      list.forEach((r) => {
        const key = opts.detail && opts.key(r);
        const open = key && RV.open === key;
        body.push(el("tr", {
          class: (opts.detail ? "clickable" : "") + (open ? " open" : ""),
          onclick: opts.detail ? () => { RV.open = open ? "" : key; draw(); } : null,
        }, cols.map((c) => el("td", { class: c.cls || "" }, c.show ? c.show(r) : c.get(r)))));
        if (open) body.push(el("tr", { class: "res-detail" }, el("td", { colspan: cols.length }, opts.detail(r, draw))));
      });
      wrap.replaceChildren(el("table", { class: "res-table" },
        el("thead", {}, el("tr", {}, cols.map((c, i) => el("th", {
          class: c.cls || "", title: "מיון",
          onclick: () => { dir = sortI === i ? -dir : 1; sortI = i; draw(); },
        }, c.label, sortI === i ? (dir > 0 ? " ▲" : " ▼") : "")))),
        el("tbody", {}, body)));
    };
    draw();
    return wrap;
  }

  function renderLecturerResults() {
    const box = el("div", {}, el("p", { class: "hint" }, "טוען את התוצאות…"));
    const reload = el("button", { class: "copy-btn", type: "button" }, "🔄 רענון");
    const load = async () => {
      reload.disabled = true;
      try { resData = await api("lecturer.results", { lec: lecCode }); draw(); }
      catch (e) {
        box.replaceChildren(el("div", { class: "feedback bad" }, "לא הצלחנו לטעון את התוצאות: " + e.message),
          /פעולה לא מוכרת/.test(e.message) ? el("p", { class: "hint" }, "צריך לעדכן את הסקריפט של הגיליון לגרסה החדשה (apps-script/README.md).") : null);
      }
      reload.disabled = false;
    };
    reload.addEventListener("click", load);
    show(
      el("div", { class: "title-row" }, el("h1", {}, "📈 התוצאות של הסטודנטים שלי"), reload),
      el("p", {}, el("a", { href: "#", class: "back-link" }, "→ חזרה לשאלונים")),
      box);

    function draw() {
      const D = resData;
      if (!D.groups.length) {
        box.replaceChildren(el("p", { class: "subtitle" }, "עוד אין לך קבוצות. יוצרים קבוצה בדף הראשי, ושולחים לסטודנטים קישור לשאלון שאוסף תוצאות לקבוצה."));
        return;
      }
      if (RV.g && !D.groups.some((g) => g.id === RV.g)) RV.g = "";
      const gName = Object.fromEntries(D.groups.map((g) => [g.id, g.name]));
      const att = D.att.map((r) => ({ t: r[0], g: r[1], quiz: String(r[2]), name: String(r[3]), n: +r[4], score: +r[5], good: +r[6], total: +r[7], min: +r[8] }));
      const ans = D.ans.map((r) => ({ g: r[0], quiz: String(r[1]), name: String(r[2]), n: +r[3], qn: +r[4] || r[4], title: String(r[5]), part: String(r[6]),
        topic: String(r[7]), sub: String(r[8]), ok: +r[9], tries: +r[10], first: String(r[11]), mistake: String(r[12]), revealed: +r[13] }));
      const quizNames = [...new Set(att.map((a) => a.quiz))].sort(heCmp);
      if (RV.quiz && !quizNames.includes(RV.quiz)) RV.quiz = "";
      const inScope = (r) => (!RV.g || r.g === RV.g) && (!RV.quiz || r.quiz === RV.quiz);
      const A = att.filter(inScope), S = ans.filter(inScope);
      const S1 = S.filter((r) => r.n === 1); // הניסיון הראשון של כל סטודנט
      const multiG = !RV.g && D.groups.length > 1;
      const gCol = multiG ? [{ label: "קבוצה", get: (r) => gName[r.g] || "" }] : [];
      const qCol = RV.quiz ? [] : [{ label: "שאלון", get: (r) => r.quiz }];

      // בחירת קבוצה ושאלון
      const select = (value, options, onPick) => {
        const s = el("select", { class: "group-select" }, options.map(([v, t]) => el("option", { value: v }, t)));
        s.value = value;
        s.addEventListener("change", () => { onPick(s.value); RV.open = ""; draw(); });
        return s;
      };
      const filters = el("div", { class: "res-filters" },
        el("label", {}, el("span", {}, "קבוצה:"), select(RV.g, [["", "כל הקבוצות"], ...D.groups.map((g) => [g.id, g.name])], (v) => (RV.g = v))),
        el("label", {}, el("span", {}, "שאלון:"), select(RV.quiz, [["", "כל השאלונים"], ...quizNames.map((q) => [q, q])], (v) => (RV.quiz = v))));

      const students = new Set(A.map((a) => a.g + "|" + normName(a.name))).size;
      const stats = el("div", { class: "res-stats" },
        el("div", {}, el("b", {}, students), el("span", {}, "סטודנטים")),
        el("div", {}, el("b", {}, A.length), el("span", {}, "הגשות")),
        el("div", {}, el("b", {}, A.some((a) => a.n === 1) ? Math.round(mean(A.filter((a) => a.n === 1).map((a) => a.score))) + "%" : "–"), el("span", {}, "ממוצע בניסיון ראשון")));

      const TABS = [["stu", "👤 סטודנטים"], ["qs", "❓ שאלות וסעיפים"], ["top", "📚 נושאים"], ["mis", "⚠️ טעויות חוזרות"]];
      const tabs = el("div", { class: "res-tabs", role: "tablist" }, TABS.map(([id, t]) =>
        el("button", { type: "button", class: "res-tab" + (RV.tab === id ? " on" : ""), role: "tab", "aria-selected": RV.tab === id ? "true" : "false",
          onclick: () => { RV.tab = id; RV.open = ""; draw(); } }, t)));

      const section = (title, note, ...content) => el("section", { class: "card res-sec" }, el("h2", {}, title), note ? el("p", { class: "hint" }, note) : null, content);
      let content;

      if (RV.tab === "stu") {
        const rows = groupRows(A, (a) => a.g + "|" + normName(a.name) + "|" + a.quiz).map((list) => {
          list.sort((a, b) => a.n - b.n || a.t - b.t);
          const first = list[0], last = list[list.length - 1], best = Math.max(...list.map((a) => a.score));
          return { key: first.g + "|" + normName(first.name) + "|" + first.quiz, g: first.g, name: last.name, quiz: first.quiz,
            first: first.score, best, imp: best - first.score, tries: list.length, last: last.t, list };
        });
        const find = el("input", { class: "text-answer res-find", type: "search", placeholder: "🔍 חיפוש סטודנט", value: RV.find });
        const detail = (r, redraw) => {
          const n = RV.at[r.key] || r.list[r.list.length - 1].n;
          const at = r.list.find((a) => a.n === n) || r.list[r.list.length - 1];
          const parts = S.filter((x) => x.g === r.g && x.quiz === r.quiz && normName(x.name) === normName(r.name) && x.n === at.n)
            .sort((a, b) => (a.qn - b.qn) || heCmp(a.part, b.part));
          return el("div", { class: "res-student" },
            r.list.length > 1 ? el("div", { class: "res-attempts" }, el("span", {}, "ניסיון:"), r.list.map((a) =>
              el("button", { type: "button", class: "nav-dot" + (a.n === at.n ? " current" : ""),
                onclick: (e) => { e.stopPropagation(); RV.at[r.key] = a.n; redraw(); } }, String(a.n)))) : null,
            el("p", { class: "res-att-head" }, `ניסיון ${at.n} · ${fmtDate(at.t)} · ציון ${Math.round(at.score)}% · ${at.good} מתוך ${at.total} נכונים בניסיון ראשון · ${at.min} דקות`),
            dataTable([
              { label: "שאלה", get: (x) => x.qn, show: (x) => x.qn + (x.part ? ` ${x.part}` : ""), cls: "num" },
              { label: "כותרת", get: (x) => x.title, cls: "wide" },
              { label: "נכון בניסיון ראשון", get: (x) => x.ok, show: (x) => (x.ok ? el("span", { class: "ok" }, "✓") : el("span", { class: "no" }, "✗")), cls: "num" },
              { label: "ניסיונות", get: (x) => x.tries, cls: "num" },
              { label: "תשובה ראשונה", get: (x) => x.first },
              { label: "טעות (הרמז שקיבל)", get: (x) => x.mistake, cls: "wide" },
              { label: "הציג פתרון", get: (x) => x.revealed, show: (x) => (x.revealed ? "כן" : ""), cls: "num" },
            ], parts));
        };
        const stuTable = () => dataTable([
          ...gCol,
          { label: "סטודנט", get: (r) => r.name },
          ...qCol,
          { label: "ציון ראשון", get: (r) => r.first, show: (r) => pctBar(r.first) },
          { label: "ציון הכי גבוה", get: (r) => r.best, show: (r) => pctBar(r.best) },
          { label: "שיפור", get: (r) => r.imp, show: (r) => (r.imp > 0 ? "+" + Math.round(r.imp) : r.imp ? Math.round(r.imp) : "–"), cls: "num" },
          { label: "ניסיונות", get: (r) => r.tries, cls: "num" },
          { label: "ניסיון אחרון", get: (r) => r.last, show: (r) => fmtDate(r.last) },
        ], rows.filter((r) => !RV.find || normName(r.name).includes(normName(RV.find))), { sort: multiG ? 1 : 0, detail, key: (r) => r.key });
        const stuBox = el("div", {}, stuTable());
        find.addEventListener("input", () => { RV.find = find.value; stuBox.replaceChildren(stuTable()); });
        const summary = groupRows(A.filter((a) => a.n === 1), (a) => a.quiz).map((list) => ({
          quiz: list[0].quiz, count: list.length, avg: mean(list.map((a) => a.score)),
          min: Math.min(...list.map((a) => a.score)), max: Math.max(...list.map((a) => a.score)) }));
        content = [
          section("ציונים לפי סטודנט ושאלון", "ציון ראשון מול ציון הכי גבוה: רואים אם יש שיפור בין הניסיונות. לחיצה על שורה מציגה את התשובות של הסטודנט.",
            find, stuBox),
          RV.quiz && summary.length <= 1 ? null : section("סיכום לפי שאלון (ניסיון ראשון)", null, dataTable([
            { label: "שאלון", get: (r) => r.quiz, cls: "wide" },
            { label: "סטודנטים", get: (r) => r.count, cls: "num" },
            { label: "ממוצע", get: (r) => r.avg, show: (r) => pctBar(r.avg) },
            { label: "הכי נמוך", get: (r) => r.min, show: (r) => Math.round(r.min) + "%", cls: "num" },
            { label: "הכי גבוה", get: (r) => r.max, show: (r) => Math.round(r.max) + "%", cls: "num" },
          ], summary, { sort: 0 })),
        ];
      } else if (RV.tab === "qs") {
        const perPart = groupRows(S1, (r) => r.quiz + "|" + r.qn + "|" + r.part).map((l) => ({ ...l[0], rate: mean(l.map((x) => x.ok)) * 100, count: l.length }));
        const mistakes = groupRows(S1.filter((r) => r.mistake), (r) => r.quiz + "|" + r.qn + "|" + r.part + "|" + r.mistake).map((l) => ({ ...l[0], count: l.length }));
        content = [
          section("הצלחה בכל שאלה וסעיף", "בלי שמות. לפי הניסיון הראשון של כל סטודנט. השאלות הקשות ביותר למעלה.", dataTable([
            ...qCol,
            { label: "שאלה", get: (r) => r.qn, cls: "num" },
            { label: "כותרת", get: (r) => r.title, cls: "wide" },
            { label: "סעיף", get: (r) => r.part, cls: "num" },
            { label: "הצליחו בניסיון ראשון", get: (r) => r.rate, show: (r) => pctBar(r.rate) },
            { label: "ענו", get: (r) => r.count, cls: "num" },
          ], perPart, { sort: qCol.length + 3 })),
          section("הטעויות הנפוצות בכל סעיף", null, dataTable([
            ...qCol,
            { label: "שאלה", get: (r) => r.qn, cls: "num" },
            { label: "סעיף", get: (r) => r.part, cls: "num" },
            { label: "טעות", get: (r) => r.mistake, cls: "wide" },
            { label: "סטודנטים", get: (r) => r.count, cls: "num" },
          ], mistakes, { sort: qCol.length + 3, dir: -1 })),
        ];
      } else if (RV.tab === "top") {
        const bySub = groupRows(S1, (r) => r.topic + "|" + r.sub).map((l) => ({ ...l[0], rate: mean(l.map((x) => x.ok)) * 100, count: l.length }));
        const byTopic = groupRows(S1, (r) => r.topic).map((l) => ({ ...l[0], rate: mean(l.map((x) => x.ok)) * 100, count: l.length }));
        content = [
          section("לפי נושא", "בלי שמות. לפי הניסיון הראשון. נושא שמופיע בכמה שאלונים נספר יחד. הנושאים הקשים ביותר למעלה.", dataTable([
            { label: "נושא", get: (r) => r.topic, cls: "wide" },
            { label: "הצלחה בניסיון ראשון", get: (r) => r.rate, show: (r) => pctBar(r.rate) },
            { label: "תשובות", get: (r) => r.count, cls: "num" },
          ], byTopic, { sort: 1 })),
          section("לפי נושא ותת-נושא", null, dataTable([
            { label: "נושא", get: (r) => r.topic },
            { label: "תת-נושא", get: (r) => r.sub, cls: "wide" },
            { label: "הצלחה בניסיון ראשון", get: (r) => r.rate, show: (r) => pctBar(r.rate) },
            { label: "תשובות", get: (r) => r.count, cls: "num" },
          ], bySub, { sort: 2 })),
        ];
      } else {
        const real = S1.filter((r) => r.mistake && !r.mistake.startsWith("תשובה:")); // טעויות שהאתר מזהה
        const top = groupRows(real, (r) => r.mistake).map((l) => ({ ...l[0], count: l.length }));
        const bySub = groupRows(real, (r) => r.sub + "|" + r.mistake).map((l) => ({ ...l[0], count: l.length }));
        content = [
          section("הטעויות שחוזרות הכי הרבה", "בלי שמות. טעויות שהאתר מזהה (והרמז שהסטודנט קיבל), כולל טעות שחוזרת בשאלות ובשאלונים שונים.", dataTable([
            { label: "טעות (הרמז)", get: (r) => r.mistake, cls: "wide" },
            { label: "כמה פעמים", get: (r) => r.count, cls: "num" },
          ], top, { sort: 1, dir: -1 })),
          section("לפי תת-נושא", null, dataTable([
            { label: "תת-נושא", get: (r) => r.sub },
            { label: "טעות (הרמז)", get: (r) => r.mistake, cls: "wide" },
            { label: "כמה פעמים", get: (r) => r.count, cls: "num" },
          ], bySub, { sort: 2, dir: -1 })),
        ];
      }
      box.replaceChildren(filters, stats, tabs, ...content.filter(Boolean));
    }
    if (resData) draw();
    load();
  }

  // ---------- מרצה: העתקת קישור לשאלון, עם או בלי איסוף תוצאות ----------
  const lecShareBtn = (q) => el("button", { class: "copy-btn", type: "button",
    onclick: (e) => { e.stopPropagation(); openShareDialog(q); } }, "🔗 העתק קישור לסטודנטים");
  async function openShareDialog(q) {
    const body = el("div", { class: "modal card", role: "dialog" }, el("p", { class: "hint" }, "טוען…"));
    const overlay = el("div", { class: "modal-bg" }, body);
    const close = () => overlay.remove();
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    document.body.append(overlay);
    try { if (!lecInfo) await loadLecInfo(); }
    catch (e) {
      body.replaceChildren(el("div", { class: "feedback bad" }, "לא הצלחנו לטעון את הקבוצות: " + e.message),
        el("div", { class: "actions" }, copyBtn(shareUrl("quiz", q.id), "🔗 קישור בלי איסוף תוצאות"), el("button", { class: "btn secondary", onclick: close }, "סגירה")));
      return;
    }
    const chk = el("input", { type: "checkbox" });
    chk.checked = lecInfo.groups.length > 0;
    const sel = el("select", { class: "group-select" });
    const fillSel = (selected) => {
      sel.replaceChildren(
        el("option", { value: "" }, "בחרו קבוצה…"),
        ...lecInfo.groups.map((g) => el("option", { value: g.id }, g.name)),
        el("option", { value: "__new" }, "➕ קבוצה חדשה…"));
      sel.value = selected || (lecInfo.groups.length === 1 ? lecInfo.groups[0].id : "");
    };
    fillSel();
    sel.addEventListener("change", async () => {
      if (sel.value !== "__new") return;
      const name = (window.prompt("שם הקבוצה החדשה (למשל: מתמטיקה · סמסטר א' תשפ״ז):") || "").trim();
      if (!name) return fillSel();
      sel.disabled = true;
      try { const res = await api("group.add", { lec: lecCode, name }); lecInfo.groups = res.groups; fillSel(res.id); }
      catch (e) { alert("לא הצלחנו ליצור את הקבוצה: " + e.message); fillSel(); }
      sel.disabled = false;
    });
    const groupRow = el("label", { class: "modal-row" }, el("span", {}, "קבוצה:"), sel);
    const sync = () => { groupRow.style.display = chk.checked ? "" : "none"; };
    chk.addEventListener("change", sync);
    sync();
    const copy = el("button", { class: "btn", type: "button" }, "🔗 העתקת הקישור");
    copy.addEventListener("click", async () => {
      let url = shareUrl("quiz", q.id);
      if (chk.checked) {
        if (!sel.value || sel.value === "__new") { alert("בחרו קבוצה."); return; }
        url += "&g=" + encodeURIComponent(sel.value);
      }
      try { await navigator.clipboard.writeText(url); copy.textContent = "הועתק ✓"; setTimeout(close, 900); }
      catch { window.prompt("העתיקו את הקישור:", url); close(); }
    });
    body.replaceChildren(
      el("h2", {}, q.title),
      el("label", { class: "modal-row" }, chk, el("span", {}, "לאסוף את התוצאות של הסטודנטים לגיליון שלי")),
      groupRow,
      el("p", { class: "hint" }, "מי שנכנס דרך קישור שאוסף תוצאות מתבקש להקליד שם פרטי ושם משפחה לפני שהוא מתחיל."),
      el("div", { class: "actions" }, copy, el("button", { class: "btn secondary", type: "button", onclick: close }, "ביטול")));
  }

  // ---------- סטודנט: שם לפני השאלון (רק בקישור שאוסף תוצאות) ----------
  let student = null; // { first, last }
  function askStudentName(quiz, then) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("mechina-student") || "{}"); } catch { }
    const first = el("input", { class: "text-answer", type: "text", autocomplete: "given-name" });
    const last = el("input", { class: "text-answer", type: "text", autocomplete: "family-name" });
    first.value = saved.first || ""; last.value = saved.last || "";
    const err = el("p", { class: "name-err", "aria-live": "polite" });
    const go = () => {
      const f = first.value.trim().replace(/\s+/g, " "), l = last.value.trim().replace(/\s+/g, " ");
      if (!f || !l) { err.textContent = "נא למלא שם פרטי ושם משפחה."; return; }
      student = { first: f, last: l };
      try { localStorage.setItem("mechina-student", JSON.stringify(student)); } catch { }
      then();
    };
    [first, last].forEach((i) => i.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }));
    show(
      el("h1", {}, quiz.title),
      byline(quiz),
      el("div", { class: "card name-card" },
        el("h2", {}, "לפני שמתחילים"),
        el("p", {}, "התוצאות שלך בשאלון יישלחו למרצה."),
        el("label", { class: "name-row" }, el("span", {}, "שם פרטי:"), first),
        el("label", { class: "name-row" }, el("span", {}, "שם משפחה:"), last),
        err,
        el("div", { class: "actions" }, el("button", { class: "btn", type: "button", onclick: go }, "התחלה ←")))
    );
    (first.value ? last : first).focus();
  }

  // ---------- שליחת התוצאות בסוף השאלון ----------
  function submitResults(quiz, questions, state, pct, good, total, box) {
    if (!state.attemptId) state.attemptId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const fq = BANK.fromQuizzes || {};
    const rows = [];
    questions.forEach((q, i) => {
      const r = state.results[i];
      if (!r) return; // שאלה שלא נענתה
      const parts = r.parts || [{ part: "", firstOk: r.correct, attempts: r.attempts, first: r.userAnswerText,
        mistake: r.correct ? "" : r.mistake || "תשובה: " + plain(r.userAnswerText, 80), revealed: r.revealed }];
      parts.forEach((pt) => rows.push({
        n: q._n || i + 1,
        title: plain(q.title || String(q.q || "").replace(/\{f\}/g, "f(x)").replace(/\{g\}/g, "g(x)").replace(/\{p\}/g, "הנקודה"), 80),
        part: pt.part || "",
        topic: [].concat(q.topics || quiz.topic || [])[0] || "",
        sub: (q.sub && q.sub[0]) || (fq[quiz.id] || [])[1] || quiz.title,
        ok: pt.firstOk ? 1 : 0,
        attempts: pt.attempts || 0,
        first: plain(pt.first, 80),
        mistake: pt.firstOk ? "" : plain(pt.mistake, 200),
        revealed: pt.revealed ? 1 : 0,
      }));
    });
    const payload = {
      g: groupParam, quiz: quiz.id, quizTitle: quiz.title, name: `${student.first} ${student.last}`,
      score: pct, good, total, minutes: Math.round((Date.now() - (state.started || Date.now())) / 6000) / 10,
      attemptId: state.attemptId, rows,
    };
    const send = async () => {
      box.replaceChildren(el("span", {}, "שולח את התוצאות למרצה…"));
      try {
        await api("submit", payload);
        box.replaceChildren(el("span", { class: "sent-ok" }, `✓ התוצאות נשלחו למרצה (${student.first} ${student.last})`));
      } catch (e) {
        box.replaceChildren(el("span", { class: "sent-bad" }, `התוצאות לא נשלחו (${e.message}). `),
          el("button", { class: "copy-btn", type: "button", onclick: send }, "לנסות שוב"));
      }
    };
    send();
  }

  // ---------- עורך: מרצים ותוצאות (#/lecturers) ----------
  function renderLecturersAdmin() {
    const box = el("div");
    show(teacherBar(), el("h1", {}, "👥 מרצים ותוצאות"), box);
    if (!RESULTS_URL) {
      box.append(el("p", { class: "subtitle" }, "האתר עוד לא מחובר לגיליון התוצאות. ההוראות בקובץ apps-script/README.md."));
      return;
    }
    let key = adminKey();
    const load = async () => {
      if (!key) {
        key = (window.prompt("הדביקי את מפתח העורך (בגיליון הראשי, בלשונית \"הגדרות\"):") || "").trim();
        if (!key) { box.replaceChildren(el("p", { class: "subtitle" }, "צריך את מפתח העורך כדי לנהל מרצים."), el("button", { class: "btn", onclick: load }, "הדבקת המפתח")); return; }
        try { localStorage.setItem(ADMIN_KEY, key); } catch { }
      }
      box.replaceChildren(el("p", { class: "hint" }, "טוען…"));
      try { draw(await api("admin.list", { key })); }
      catch (e) {
        if (/מפתח/.test(e.message)) { key = ""; try { localStorage.removeItem(ADMIN_KEY); } catch { } }
        box.replaceChildren(el("div", { class: "feedback bad" }, "לא הצלחנו לטעון: " + e.message), el("div", { class: "actions" }, el("button", { class: "btn", onclick: load }, "לנסות שוב")));
      }
    };
    const draw = (data) => {
      const name = el("input", { class: "text-answer", type: "text", placeholder: "שם המרצה" });
      const email = el("input", { class: "text-answer", type: "email", dir: "ltr", placeholder: "email@example.com" });
      const add = el("button", { class: "btn", type: "button" }, "➕ הוספת מרצה");
      add.addEventListener("click", async () => {
        if (!name.value.trim() || !/\S+@\S+\.\S+/.test(email.value)) { alert("נא למלא שם ומייל."); return; }
        add.disabled = true; add.textContent = "יוצר גיליון…";
        try { draw(await api("lecturer.add", { key, name: name.value.trim(), email: email.value.trim() })); }
        catch (e) { alert("לא הצלחנו להוסיף: " + e.message); add.disabled = false; add.textContent = "➕ הוספת מרצה"; }
      });
      box.replaceChildren(...[
        el("p", {}, el("a", { class: "copy-btn", href: data.masterUrl, target: "_blank", rel: "noopener" }, "📊 הגיליון הראשי (כל המרצים)")),
        el("div", { class: "card" },
          el("h2", {}, "הוספת מרצה"),
          el("p", { class: "hint" }, "נוצר גיליון תוצאות למרצה, והוא מקבל אליו הרשאה במייל (צריך חשבון Google עם המייל הזה)."),
          el("div", { class: "group-add" }, name, email, add)),
        data.lecturers.length ? null : el("p", { class: "subtitle" }, "עוד אין מרצים."),
        ...data.lecturers.map((L) => {
          const link = `${siteUrl}?lecturer=${L.code}`;
          const rm = el("button", { class: "copy-btn danger", type: "button" }, "הסרת המרצה");
          rm.addEventListener("click", async () => {
            if (!confirm(`להסיר את ${L.name}?\nהקבוצות שלו יימחקו, והקישורים שלו יפסיקו לאסוף תוצאות. הגיליון שלו נשאר ב-Drive שלך, והתוצאות נשארות בגיליון הראשי.`)) return;
            rm.disabled = true;
            try { draw(await api("lecturer.remove", { key, code: L.code })); }
            catch (e) { alert("לא הצליח: " + e.message); rm.disabled = false; }
          });
          return el("div", { class: "card lect-admin" },
            el("h2", {}, L.name),
            el("p", { class: "hint", dir: "ltr" }, L.email),
            el("div", { class: "card-share" },
              copyBtn(link, "🔗 הקישור האישי של המרצה"),
              el("a", { class: "copy-btn", href: L.sheetUrl, target: "_blank", rel: "noopener" }, "📊 הגיליון שלו"),
              el("a", { class: "copy-btn", href: link, target: "_blank", rel: "noopener" }, "👁️ האתר שלו"),
              rm),
            el("h3", {}, "קבוצות"),
            groupsEditor({ key, lec: L.code }, L.groups));
        }),
      ].filter(Boolean));
      if (data.warning) alert(data.warning);
    };
    load();
  }

  // ---------- ניתוב פשוט לפי # ----------
  function route() {
    if (window.THEOREMS_ONLY) { renderTheorems(); return; }
    const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    const id = QUIZ_ALIAS[raw] ? QUIZ_ALIAS[raw][0] : raw;
    const quiz = visible.find((q) => q.id === id);
    if (quiz) startQuiz(quiz);
    else if (id === "build" && teacher && !lecturer && !limited) renderBuilder();
    else if (id === "lecturers" && teacher && !lecturer && !limited) renderLecturersAdmin();
    else if (id === "results" && lecResults() && !limited) renderLecturerResults();
    else if (id === "theorems" && THEOREMS.length) location.replace(theoremsUrl); // קישורים ישנים
    else renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  if (teacher && !lecturer) syncLecturers();
  // תווית בפס העליון: "עורך" באתר שלי, "מרצים" באתר של המרצים
  if (teacher && !limited && !window.THEOREMS_ONLY) {
    document.querySelector(".topbar")?.append(el("span", { class: "mode-tag" + (lecturer ? " lect" : "") }, lecturer ? "👩‍🏫 מרצים" : "✏️ עורך"));
  }
  document.getElementById("homeLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    location.hash = "";
  });

  // ---------- דף המשפטים (theorems.html - דף נפרד, בלי קישור לאתר השאלונים) ----------
  const THEOREMS = window.THEOREMS || [];
  const theoremsUrl = new URL("theorems.html", location.href.split(/[?#]/)[0]).href;
  // קישור לדף המשפטים בלשונית חדשה (כדי לא לאבד את ההתקדמות בשאלון), עם אותם פרמטרים של הקישור הנוכחי
  const theoremsLink = (text) => THEOREMS.length
    ? el("a", { class: "theorems-link", href: theoremsUrl, target: "_blank", rel: "noopener" }, text || "📚 דף המשפטים")
    : null;
  const usesTheorems = (quiz) => topicsOf(quiz).some((t) => t === "טריגונומטריה" || t === "גאומטריה");

  // הדף כטקסט פשוט (להדבקה בהודעה או במסמך)
  const theoremsText = () => "📚 דף המשפטים - גאומטריה וטריגונומטריה\n" +
    THEOREMS.map((s) => `\n${s.icon || ""} ${s.title}\n` +
      s.items.map((it, i) => `${i + 1}. ${(it.t || it).replace(/\[\[(.+?)\s*\/\/\s*(.+?)\]\]/g, "($1) / $2").replace(/\$|\*\*/g, "")}`).join("\n")).join("\n") +
    `\n\n${theoremsUrl}`;

  function renderTheorems() {
    const textBtn = el("button", { class: "copy-btn", type: "button" }, "📋 העתקת הטקסט");
    textBtn.addEventListener("click", async () => {
      const txt = theoremsText();
      try { await navigator.clipboard.writeText(txt); textBtn.textContent = "הועתק ✓"; }
      catch { window.prompt("העתיקו את הטקסט:", txt); }
      setTimeout(() => (textBtn.textContent = "📋 העתקת הטקסט"), 1800);
    });
    show(
      el("div", { class: "title-row" }, el("h1", {}, "📚 דף המשפטים")),
      el("div", { class: "theorems-share" },
        copyBtn(theoremsUrl, "🔗 העתקת קישור לדף"),
        textBtn,
        el("button", { class: "copy-btn", type: "button", onclick: () => window.print() }, "🖨️ הדפסה / שמירה כ-PDF")),
      el("p", { class: "subtitle" }, "המשפטים שלפיהם אפשר לפתור את כל שאלוני הגאומטריה והטריגונומטריה באתר."),
      el("nav", { class: "theorems-toc" },
        THEOREMS.map((s, i) => el("a", { href: "#th-" + i, onclick: (e) => {
          e.preventDefault();
          document.getElementById("th-" + i).scrollIntoView({ behavior: "smooth", block: "start" });
        } }, `${s.icon || ""} ${s.title}`))),
      el("div", {}, THEOREMS.map((s, i) => el("section", { class: "card theorems-sec", id: "th-" + i },
        el("h2", {}, `${s.icon || ""} ${s.title}`),
        el("ol", {}, s.items.map((it) => {
          if (!it.fig) return el("li", {}, rich(it));
          const fig = window.GeoQ ? GeoQ._internals.drawFigure(it.fig, false, { W: 300, H: 210, PAD: 30, arc: 18 }) : null;
          return el("li", {}, el("div", { class: "th-item" },
            el("div", { class: "th-text" }, rich(it.t)),
            fig ? el("div", { class: "th-fig" }, fig) : null));
        })))))
    );
  }

  // ---------- מסך הבית ----------
  function renderHome() {
    const best = loadBest();
    if (limited && visible.length === 0) {
      show(
        el("h1", {}, "השאלון לא נמצא"),
        el("p", { class: "subtitle" }, "ייתכן שהקישור שגוי או שהשאלון הוסר.")
      );
      return;
    }
    const showTeacher = teacher && !limited;
    if (lecturer && !limited && visible.length === 0) {
      show(
        teacherBar(),
        lecResults() ? lecturerPanel() : null,
        el("h1", {}, "שאלונים למרצים"),
        el("p", { class: "subtitle" }, "עוד אין כאן שאלונים. הם יופיעו כאן בקרוב.")
      );
      return;
    }
    const title = onlyTopic ? `שאלונים בנושא: ${onlyTopic}` : visible.length === 1 && limited ? "השאלון שלכם" : showTeacher ? "כל השאלונים" : "בחרו שאלון";
    const topics = [...new Set(quizzes.flatMap(topicsOf))];
    const open = (q) => (location.hash = "/" + q.id);
    show(
      showTeacher ? teacherBar() : null,
      showTeacher && lecResults() ? lecturerPanel() : null,
      el("h1", {}, lecturer ? "שאלונים למרצים" : title),
      el("p", { class: "subtitle" }, visible.length === 1 ? "שאלון אחד זמין" : `${visible.length} שאלונים זמינים`),
      // דף המשפטים: מופיע אם יש שאלון שמשתמש בו; אצל המרצים גם אם הודלק "אצל המרצים" (theorems ב-lecturers.js)
      THEOREMS.length && (visible.some(usesTheorems) || (lecturer && lecturerSet.has("theorems")) || (showTeacher && !lecturer))
        ? el("div", { class: "theorems-home" },
            theoremsLink("📚 דף המשפטים בגאומטריה ובטריגונומטריה"),
            showTeacher ? copyBtn(theoremsUrl) : null,
            showTeacher && !lecturer ? lecturerToggle({ id: "theorems" }) : null)
        : null,
      showTeacher && !lecturer && topics.length
        ? el("div", { class: "topic-links" },
            el("span", {}, "קישור לנושא שלם:"),
            topics.map((t) => el("span", { class: "topic-chip" }, t, copyBtn(shareUrl("topic", t), "🔗"))))
        : null,
      el("div", { class: "grid" },
        visible.map((q) =>
          el("div", {
            class: "quiz-card", role: "button", tabindex: "0",
            onclick: () => open(q),
            onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(q); } },
          },
            el("div", { class: "icon" }, q.icon || "📝"),
            el("h2", {}, q.title),
            el("p", {}, q.description || ""),
            el("div", { class: "meta" },
              el("span", {}, `${q.questions.length} שאלות`),
              showTeacher && q.hidden ? el("span", { class: "badge muted" }, "מוסתר") : null,
              q.id in best ? el("span", { class: "badge" }, `שיא: ${best[q.id]}%`) : null
            ),
            showTeacher ? el("div", { class: "card-share" }, lecResults() ? lecShareBtn(q) : copyBtn(shareUrl("quiz", q.id)), !lecturer ? lecturerToggle(q) : null) : null
          )
        )
      )
    );
  }

  function teacherBar() {
    return el("div", { class: "teacher-bar" },
      el("span", {}, lecturer
        ? "👩‍🏫 מרצים: לכל שאלון יש כפתור להעתקת קישור. שולחים את הקישור לסטודנטים, והם רואים רק את השאלון שבקישור."
        : "✏️ עורך: רואים את כל השאלונים, ולכל שאלון יש כפתור להעתקת קישור. מי שמקבל את הקישור רואה רק את השאלון הזה. הכפתור \"אצל המרצים\" קובע אם השאלון מופיע בקישור למרצים."),
      el("span", { class: "teacher-links" },
        POOL.length && !lecturer ? el("a", { href: "#/build" }, "🧩 בניית שאלון משולב") : null,
        !lecturer ? el("a", { href: "#/lecturers" }, "👥 מרצים ותוצאות") : null,
        !lecturer ? copyBtn(siteUrl + "?lecturer", "🔗 קישור למרצים") : null,
        !lecturer ? el("a", { href: siteUrl + "?teacher=off" }, "יציאה ממצב עורך") : null)
    );
  }

  // ---------- בניית שאלון משולב מהמאגר (מצב מורה, #/build) ----------
  //   בוחרים נושאים, מספר שאלות כללי ומינימום שאלות לכל נושא.
  //   האתר מעדיף שאלות שעוד לא שימשו בבניות קודמות (המעקב נשמר בדפדפן הזה).
  //   שמירה נותנת קישור: ?mix=id1,id2,...&title=...
  const USAGE_KEY = "mechina-bank-usage", BUILDS_KEY = "mechina-bank-builds", BSET_KEY = "mechina-build-settings";
  const loadJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* אין אחסון */ } };

  // keep - שאלות שנשארות; avoid - מזהים שלא לבחור
  function pickQuestions(topics, subs, need, total, keep = [], avoid = []) {
    const usage = loadJSON(USAGE_KEY, {});
    const pool = POOL.filter((q) => fits(q, topics, subs));
    const chosen = keep.slice();
    const cov = (t) => chosen.filter((q) => q.topics.includes(t)).length;
    while (chosen.length < total) {
      const cands = pool.filter((q) => !chosen.includes(q) && !avoid.includes(q.id));
      if (!cands.length) break;
      // קודם: שאלה שמשלימה נושא שעוד חסר בו; אחר כך: שאלה שהשתמשו בה פחות פעמים; ובתיקו - אקראי
      const score = (q) => q.topics.filter((t) => cov(t) < (need[t] || 0)).length * 1000 - (usage[q.id] || 0) * 10 + Math.random();
      const s = cands.map((q) => [score(q), q]).sort((a, b) => b[0] - a[0]);
      chosen.push(s[0][1]);
    }
    return chosen;
  }

  function renderBuilder() {
    const saved = loadJSON(BSET_KEY, {});
    const st = {
      title: saved.title || "שאלון משולב",
      total: saved.total || 4,
      topics: (saved.topics || BANK.topics).filter((t) => BANK.topics.includes(t)),
      // תתי-נושאים שנוספו אחרי השמירה האחרונה - מסומנים כברירת מחדל
      subs: saved.subs
        ? [...saved.subs.filter((x) => allSubs.includes(x)), ...allSubs.filter((x) => !(saved.known || saved.subs).includes(x) && !OLD_SUBS.includes(x))]
        : allSubs.slice(),
      need: saved.need || {},
      chosen: [], skipped: [], link: null,
    };
    const remember = () => saveJSON(BSET_KEY, { title: st.title, total: st.total, topics: st.topics, subs: st.subs, known: allSubs, need: st.need });
    const usageOf = (id) => loadJSON(USAGE_KEY, {})[id] || 0;
    const poolOf = () => POOL.filter((q) => fits(q, st.topics, st.subs));

    const info = el("p", { class: "builder-info" });
    const resBox = el("div");
    const histBox = el("div");
    const updateInfo = () => {
      const pool = poolOf();
      const fresh = pool.filter((q) => !usageOf(q.id)).length;
      info.textContent = st.topics.length
        ? `שאלות מתאימות במאגר: ${pool.length} (מתוכן ${fresh} שעוד לא שימשו).`
        : "בחרו לפחות נושא אחד.";
    };

    const titleInp = el("input", { class: "text-answer builder-title", type: "text", value: st.title,
      oninput: (e) => { st.title = e.target.value; remember(); } });
    const totalInp = el("input", { class: "text-answer builder-num", type: "number", min: "1", max: "30", value: st.total,
      oninput: (e) => { st.total = Math.max(1, parseInt(e.target.value, 10) || 1); remember(); } });
    const topicRows = BANK.topics.map((t) => {
      const inBank = POOL.filter((q) => q.topics.includes(t)).length;
      const subList = SUBS[t] || [];
      const subBox = subList.length ? el("div", { class: "builder-subs" }) : null;
      const setAll = (on) => {
        st.subs = on ? [...new Set([...st.subs, ...subList])] : st.subs.filter((x) => !subList.includes(x));
        subBox.querySelectorAll("input").forEach((i) => (i.checked = on));
        remember(); updateInfo();
      };
      if (subBox) subBox.append(
        ...subList.map((x) => el("label", { class: "builder-sub" },
          el("input", { type: "checkbox", checked: st.subs.includes(x) ? "checked" : null,
            onchange: (e) => { st.subs = e.target.checked ? [...st.subs, x] : st.subs.filter((y) => y !== x); remember(); updateInfo(); } }),
          ` ${x} `, el("small", {}, `(${POOL.filter((q) => (q.sub || []).includes(x)).length})`))),
        el("span", { class: "builder-sub-all" },
          el("button", { class: "copy-btn", type: "button", onclick: () => setAll(true) }, "הכל"),
          el("button", { class: "copy-btn", type: "button", onclick: () => setAll(false) }, "ניקוי")));
      const cb = el("input", { type: "checkbox", checked: st.topics.includes(t) ? "checked" : null,
        onchange: (e) => {
          st.topics = BANK.topics.filter((x) => (x === t ? e.target.checked : st.topics.includes(x)));
          remember(); updateInfo();
        } });
      const n = el("input", { class: "text-answer builder-num", type: "number", min: "0", max: "30", value: st.need[t] || 0,
        oninput: (e) => { st.need[t] = Math.max(0, parseInt(e.target.value, 10) || 0); remember(); } });
      return el("div", { class: "builder-topic" },
        el("label", {}, cb, " ", el("b", {}, t)),
        el("span", {}, "לפחות ", n, " שאלות"),
        el("small", {}, `(${inBank} שאלות במאגר כוללות את הנושא)`),
        subBox);
    });

    const build = () => {
      st.skipped = [];
      st.link = null;
      st.chosen = pickQuestions(st.topics, st.subs, st.need, st.total);
      drawResult();
    };

    const replaceAt = (i) => {
      const old = st.chosen[i];
      st.skipped.push(old.id);
      const rest = st.chosen.filter((_, j) => j !== i);
      let res = pickQuestions(st.topics, st.subs, st.need, st.chosen.length, rest, st.skipped);
      let fresh = res.find((q) => !rest.includes(q));
      if (!fresh) { // עברנו על כל המאגר - מתחילים שוב (בלי השאלה הנוכחית)
        st.skipped = [old.id];
        res = pickQuestions(st.topics, st.subs, st.need, st.chosen.length, rest, st.skipped);
        fresh = res.find((q) => !rest.includes(q));
      }
      if (!fresh) { alert("אין במאגר שאלה אחרת שמתאימה לנושאים שנבחרו."); return; }
      st.chosen[i] = fresh;
      st.link = null;
      drawResult();
    };

    const move = (i, d) => {
      const j = i + d;
      if (j < 0 || j >= st.chosen.length) return;
      [st.chosen[i], st.chosen[j]] = [st.chosen[j], st.chosen[i]];
      st.link = null;
      drawResult();
    };

    const save = () => {
      const ids = st.chosen.map((q) => q.id);
      const usage = loadJSON(USAGE_KEY, {});
      ids.forEach((id) => (usage[id] = (usage[id] || 0) + 1));
      saveJSON(USAGE_KEY, usage);
      st.link = mixUrl(ids, st.title.trim());
      const builds = loadJSON(BUILDS_KEY, []);
      builds.unshift({ title: st.title.trim() || "שאלון משולב", ids, date: new Date().toLocaleDateString("he-IL"), url: st.link });
      saveJSON(BUILDS_KEY, builds.slice(0, 30));
      drawResult();
      drawHistory();
      updateInfo();
    };

    function drawResult() {
      if (!st.chosen.length) {
        resBox.replaceChildren(st.topics.length ? el("p", { class: "hint-box" }, "לא נמצאו שאלות מתאימות. בחרו נושאים אחרים.") : "");
        return;
      }
      const warn = [];
      if (st.chosen.length < st.total) warn.push(`במאגר יש רק ${st.chosen.length} שאלות שמתאימות לנושאים שנבחרו.`);
      st.topics.forEach((t) => {
        const c = st.chosen.filter((q) => q.topics.includes(t)).length;
        if (c < (st.need[t] || 0)) warn.push(`בנושא "${t}" נמצאו רק ${c} שאלות (ביקשת ${st.need[t]}).`);
      });
      const coverage = st.topics.map((t) => `${t}: ${st.chosen.filter((q) => q.topics.includes(t)).length}`).join(" · ");
      resBox.replaceChildren(el("div", { class: "card builder-result" },
        el("h2", {}, "השאלון שנבנה"),
        el("p", { class: "builder-info" }, `${st.chosen.length} שאלות. שאלות לפי נושא: ${coverage}`),
        warn.length ? el("div", { class: "hint-box" }, warn.join(" ")) : null,
        el("ol", { class: "builder-list" },
          st.chosen.map((q, i) => {
            const u = usageOf(q.id);
            return el("li", {},
              el("div", { class: "builder-q" },
                el("b", {}, q.title),
                el("div", { class: "builder-tags" },
                  (q.sub && q.sub.length ? q.sub : q.topics).map((t) => el("span", { class: "badge muted" }, t)),
                  q.src ? null : el("span", { class: "badge muted" }, "מהמאגר"),
                  el("span", { class: "badge" + (u ? " muted" : "") }, u ? `שימשה ${u} ${u === 1 ? "פעם" : "פעמים"}` : "חדשה ✨"))),
              el("div", { class: "builder-btns" },
                el("button", { class: "copy-btn", type: "button", title: "למעלה", onclick: () => move(i, -1) }, "▲"),
                el("button", { class: "copy-btn", type: "button", title: "למטה", onclick: () => move(i, 1) }, "▼"),
                el("button", { class: "copy-btn", type: "button", onclick: () => replaceAt(i) }, "🔄 החלפה")));
          })),
        el("div", { class: "actions" },
          el("button", { class: "btn", type: "button", onclick: save }, st.link ? "נשמר ✓ (שמירה נוספת)" : "💾 שמירה וקבלת קישור"),
          el("button", { class: "btn secondary", type: "button", onclick: () => startQuiz(makeMixQuiz(st.chosen.map((q) => q.id), st.title.trim())) }, "👁️ תצוגה מקדימה"),
          el("button", { class: "btn secondary", type: "button", onclick: build }, "🎲 בנייה מחדש")),
        st.link ? el("div", { class: "builder-link" },
          el("span", {}, "הקישור לשאלון:"),
          el("a", { href: st.link, target: "_blank", rel: "noopener" }, "פתיחה"),
          copyBtn(st.link)) : null
      ));
    }

    function drawHistory() {
      const builds = loadJSON(BUILDS_KEY, []);
      histBox.replaceChildren(el("div", { class: "builder-history" },
        el("h2", {}, "שאלונים שבנית"),
        builds.length
          ? el("ul", {}, builds.map((b) => el("li", {},
              el("span", {}, `${b.date} · ${b.title} · ${b.ids.length} שאלות`),
              el("a", { href: b.url, target: "_blank", rel: "noopener" }, "פתיחה"),
              copyBtn(b.url, "🔗"))))
          : el("p", { class: "builder-info" }, "עוד לא נשמרו שאלונים."),
        el("p", { class: "builder-info" }, "המעקב אחרי שאלות שכבר שימשו נשמר בדפדפן הזה בלבד. ",
          el("button", { class: "copy-btn", type: "button", onclick: () => {
            if (!confirm("לאפס את המעקב? כל השאלות יסומנו שוב כחדשות.")) return;
            saveJSON(USAGE_KEY, {});
            updateInfo(); drawResult();
          } }, "איפוס המעקב"))));
    }

    show(
      teacherBar(),
      el("h1", {}, "🧩 בניית שאלון משולב"),
      el("p", { class: "subtitle" }, `במאגר ${BANK.questions.length} שאלות משולבות ברמת 4 יחידות, ועוד ${POOL.length - BANK.questions.length} שאלות מהשאלונים באתר. בכל נושא אפשר לבחור תתי-נושאים.`),
      el("div", { class: "card builder-form" },
        el("label", { class: "builder-row" }, el("span", {}, "שם השאלון:"), titleInp),
        el("label", { class: "builder-row" }, el("span", {}, "מספר שאלות כללי:"), totalInp),
        el("div", { class: "builder-row" }, el("span", {}, "נושאים:")),
        topicRows,
        info,
        el("div", { class: "actions" }, el("button", { class: "btn", type: "button", onclick: build }, "בנייה"))),
      resBox,
      histBox
    );
    updateInfo();
    drawHistory();
  }

  // ---------- שאלון ----------
  function startQuiz(quiz) {
    if (collect && !student) return askStudentName(quiz, () => startQuiz(quiz));
    const numbered = quiz.questions.map((q, i) => ({ ...q, _n: q.n || i + 1 })); // מספר השאלה המקורי (לתוצאות)
    const questions = (quiz.shuffle ? shuffle(numbered) : numbered).map((q) => {
      // ערבוב אפשרויות תוך שמירה על אינדקס התשובה הנכונה
      if ((q.type === "choice" || q.type === "multi") && quiz.shuffle) {
        const order = shuffle(q.options.map((_, i) => i));
        const correct = new Set([].concat(q.answer));
        return {
          ...q,
          options: order.map((i) => q.options[i]),
          answer: q.type === "multi"
            ? order.map((orig, idx) => (correct.has(orig) ? idx : -1)).filter((i) => i >= 0)
            : order.indexOf(q.answer),
        };
      }
      return q;
    });

    // results[i] = תוצאת שאלה i (או ריק אם עוד לא נענתה); views[i] = הכרטיס השמור של השאלה
    const state = { i: 0, results: [], views: [], started: Date.now() };
    goTo(quiz, questions, state, 0);
  }

  // ---------- ניווט בין שאלות ----------
  function goTo(quiz, questions, state, i) {
    state.i = Math.max(0, Math.min(questions.length - 1, i));
    if (!state.views[state.i]) state.views[state.i] = renderQuestion(quiz, questions, state, state.i);
    show(
      el("div", { class: "title-row" }, el("h1", {}, quiz.title), teacher ? (lecResults() && !quiz.share ? lecShareBtn(quiz) : copyBtn(quiz.share || shareUrl("quiz", quiz.id))) : null),
      byline(quiz),
      quiz.note ? el("p", { class: "quiz-note" }, rich(quiz.note)) : null,
      usesTheorems(quiz) ? el("p", { class: "theorems-quiz" }, theoremsLink()) : null,
      navBar(quiz, questions, state),
      state.views[state.i]
    );
    const inp = state.views[state.i].querySelector(".text-answer:not(:disabled)");
    if (inp) inp.focus();
    window.scrollTo(0, 0);
  }

  function refreshNav(quiz, questions, state) {
    const old = app.querySelector(".quiz-nav");
    if (old) old.replaceWith(navBar(quiz, questions, state));
  }

  // ציון: כל שאלה שווה אותו משקל, והמשקל מתחלק שווה בין הסעיפים שלה (נכון בניסיון ראשון)
  const nParts = (q) => (q && q.parts && q.parts.length) || 1;
  const credit = (r) => !r ? 0 : r.parts && r.parts.length ? r.parts.filter((p) => p.firstOk).length / r.parts.length : r.correct ? 1 : 0;
  const goodParts = (r) => !r ? 0 : r.parts && r.parts.length ? r.parts.filter((p) => p.firstOk).length : r.correct ? 1 : 0;

  function navBar(quiz, questions, state) {
    const total = questions.length;
    const answered = state.results.filter(Boolean).length;
    const got = state.results.reduce((s, r) => s + credit(r), 0);
    const score = Math.round((got / total) * 100);
    const allDone = answered === total;
    return el("div", { class: "quiz-nav" },
      el("div", { class: "progress" }, el("div", { style: `width:${(answered / total) * 100}%` })),
      el("div", { class: "progress-label" },
        el("span", {}, `שאלה ${state.i + 1} מתוך ${total}`),
        el("span", {}, `נענו ${answered} · ציון עד עכשיו ${score}%`)
      ),
      el("div", { class: "nav-row" },
        el("div", { class: "nav-dots" },
          questions.map((_, j) => {
            const r = state.results[j];
            const cls = "nav-dot" + (j === state.i ? " current" : "") + (r ? (r.correct ? " good" : " bad") : "");
            return el("button", {
              class: cls,
              title: r ? (r.correct ? "נענתה נכון" : "נענתה") : "טרם נענתה",
              "aria-label": `שאלה ${j + 1}`,
              onclick: () => goTo(quiz, questions, state, j),
            }, String(j + 1));
          })
        ),
        el("button", {
          class: "nav-arrow finish" + (allDone ? " ready" : ""),
          title: "סיום הבוחן והצגת התוצאות",
          onclick: () => {
            if (!allDone && !confirm(`ענית על ${answered} מתוך ${total} שאלות. לסיים בכל זאת?`)) return;
            renderResults(quiz, questions, state);
          },
        }, "סיום ✓")
      )
    );
  }

  const exitBtn = () => el("button", { class: "btn secondary", onclick: () => (location.hash = "") }, "יציאה");

  // כפתור שמופיע אחרי שעונים: לשאלה הבאה שעוד לא נענתה, או לתוצאות
  function makeNextBtn(quiz, questions, state, idx) {
    const btn = el("button", { class: "btn" }, "לשאלה הבאה ←");
    btn.style.display = "none";
    btn.addEventListener("click", () => {
      const n = questions.length;
      for (let s = 1; s <= n; s++) {
        const j = (idx + s) % n;
        if (!state.results[j]) return goTo(quiz, questions, state, j);
      }
      renderResults(quiz, questions, state);
    });
    // הטקסט מתעדכן ברגע שהכפתור מוצג
    btn.reveal = () => {
      const left = questions.some((_, j) => j !== idx && !state.results[j]);
      btn.textContent = left ? "לשאלה הבאה ←" : "לתוצאות";
      btn.style.display = "";
    };
    return btn;
  }

  function recordResult(quiz, questions, state, idx, r) {
    state.results[idx] = r;
    refreshNav(quiz, questions, state);
  }

  function renderQuestion(quiz, questions, state, idx) {
    const q = questions[idx];
    if (String(q.type).startsWith("graph-") || q.type === "geo") return renderGraphQuestion(quiz, questions, state, idx);

    const total = questions.length;
    let selected = q.type === "multi" ? new Set() : null;
    let answered = false;

    const checkBtn = el("button", { class: "btn", disabled: true }, "בדיקה");
    // בחירה מרובה עם תשובה אחת / נכון-לא נכון: הבדיקה מיידית בלחיצה, אין צורך בכפתור
    if (q.type === "choice" || q.type === "truefalse") checkBtn.style.display = "none";
    const nextBtn = makeNextBtn(quiz, questions, state, idx);
    const feedback = el("div");
    let inputArea;
    let optionButtons = [];
    let textInput;

    const updateCheck = () => {
      if (q.type === "multi") checkBtn.disabled = selected.size === 0;
      else if (q.type === "text") checkBtn.disabled = textInput.value.trim() === "";
      else checkBtn.disabled = selected === null;
    };

    if (q.type === "text") {
      textInput = el("input", {
        class: "text-answer",
        type: "text",
        placeholder: "הקלידו תשובה...",
        autocomplete: "off",
        oninput: updateCheck,
        onkeydown: (e) => {
          if (e.key !== "Enter") return;
          if (!answered && !checkBtn.disabled) check();
          else if (answered) nextBtn.click();
        },
      });
      inputArea = textInput;
    } else {
      const opts = q.type === "truefalse" ? ["נכון", "לא נכון"] : q.options;
      optionButtons = opts.map((text, idx) =>
        el("button", {
          class: "option",
          dir: isLatin(text) ? "ltr" : null,
          onclick: () => {
            if (answered) return;
            if (q.type === "multi") {
              selected.has(idx) ? selected.delete(idx) : selected.add(idx);
            } else {
              selected = idx;
            }
            optionButtons.forEach((b, j) =>
              b.classList.toggle("selected", q.type === "multi" ? selected.has(j) : selected === j)
            );
            updateCheck();
            if (q.type !== "multi") check(); // בדיקה מיידית בלחיצה
          },
        }, text)
      );
      inputArea = el("div", { class: "options" }, optionButtons);
    }

    function check() {
      answered = true;
      let correct;
      let userAnswerText;
      let correctText;

      if (q.type === "text") {
        const accepted = [].concat(q.answer);
        correct = accepted.some((a) => normalize(a) === normalize(textInput.value));
        textInput.disabled = true;
        textInput.classList.add(correct ? "correct" : "wrong");
        userAnswerText = textInput.value;
        correctText = accepted[0];
      } else {
        const correctSet = new Set(
          q.type === "truefalse" ? [q.answer ? 0 : 1] : [].concat(q.answer)
        );
        const chosen = q.type === "multi" ? selected : new Set([selected]);
        correct = chosen.size === correctSet.size && [...chosen].every((c) => correctSet.has(c));
        const labels = q.type === "truefalse" ? ["נכון", "לא נכון"] : q.options;

        optionButtons.forEach((b, j) => {
          b.disabled = true;
          b.classList.remove("selected");
          if (correctSet.has(j)) {
            b.classList.add("correct");
            b.append(el("span", { class: "mark" }, "✓"));
          } else if (chosen.has(j)) {
            b.classList.add("wrong");
            b.append(el("span", { class: "mark" }, "✗"));
          }
        });
        userAnswerText = [...chosen].map((c) => labels[c]).join(", ");
        correctText = [...correctSet].map((c) => labels[c]).join(", ");
      }

      recordResult(quiz, questions, state, idx, { q: q.q, correct, userAnswerText, correctText, attempts: 1 });

      feedback.replaceChildren(
        el("div", { class: "feedback " + (correct ? "good" : "bad") },
          el("strong", {}, correct ? "✓ נכון, כל הכבוד!" : `✗ לא נכון. התשובה הנכונה: ${correctText}`),
          q.explanation ? el("div", { class: "explain" }, rich(q.explanation)) : null
        )
      );
      checkBtn.style.display = "none";
      nextBtn.reveal();
      nextBtn.focus();
    }

    checkBtn.addEventListener("click", check);

    const hint =
      q.type === "multi" ? "ייתכנו כמה תשובות נכונות" :
      q.type === "text" ? "תשובה קצרה" : null;

    return el("div", { class: "card" },
      el("p", { class: "question" + (isLatin(q.q) ? " ltr" : "") }, rich(q.q)),
      hint ? el("p", { class: "hint" }, hint) : null,
      inputArea,
      feedback,
      el("div", { class: "actions" }, checkBtn, nextBtn, exitBtn())
    );
  }

  // ---------- שאלת גרף ----------
  function renderGraphQuestion(quiz, questions, state, idx) {
    const q = questions[idx];
    const nextBtn = makeNextBtn(quiz, questions, state, idx);
    const body = el("div", { class: "graph-q" });
    const card = el("div", { class: "card" },
      body,
      el("div", { class: "actions nav-actions" }, nextBtn, exitBtn())
    );
    try {
      (q.type === "geo" ? window.GeoQ : window.GraphQ).mount(body, q, {
        el, rich, shuffle,
        onSolved: (r) => {
          recordResult(quiz, questions, state, idx, r);
          nextBtn.reveal();
        },
      });
    } catch (err) {
      body.replaceChildren(el("div", { class: "feedback bad" }, "שגיאה בהגדרת השאלה: " + err.message));
      nextBtn.reveal();
    }
    return card;
  }

  // ---------- תוצאות ----------
  function renderResults(quiz, questions, state) {
    window.scrollTo(0, 0);
    const total = questions.length;
    const results = questions.map((qq, i) =>
      state.results[i] || { q: qq.q, correct: false, skipped: true, attempts: 0, userAnswerText: "", correctText: "" }
    );
    const good = results.filter((r) => r.correct).length;
    const pct = total ? Math.round((results.reduce((s, r) => s + credit(r), 0) / total) * 100) : 0;
    const partsTotal = questions.reduce((s, q) => s + nParts(q), 0);
    const partsGood = results.reduce((s, r) => s + goodParts(r), 0);
    const retryMode = results.some((r) => r.attempts > 1) || quiz.questions.some((q) => String(q.type).startsWith("graph-") || q.type === "geo");
    saveBest(quiz.id, pct);
    const sendBox = collect && student ? el("div", { class: "send-status" }) : null;
    if (sendBox) submitResults(quiz, questions, state, pct, good, total, sendBox);

    const msg =
      pct === 100 ? "מושלם! 🏆" :
      pct >= 80 ? "מצוין! 🎉" :
      pct >= 60 ? "יפה מאוד, יש עוד מה לחזק 👍" :
      "כדאי לחזור על החומר ולנסות שוב 💪";

    show(
      el("h1", {}, quiz.title),
      byline(quiz),
      el("div", { class: "card" },
        el("p", { class: "subtitle", style: "margin:0" }, "הציון שלך"),
        el("div", { class: "result-score" }, `${pct}%`),
        el("p", {}, partsTotal > total
          ? `${partsGood} סעיפים נכונים${retryMode ? " בניסיון הראשון" : ""} מתוך ${partsTotal} (בכל השאלות). כל שאלה שווה ${Math.round(100 / total * 10) / 10}% מהציון, מחולק בין הסעיפים שלה. ${msg}`
          : `${good} תשובות נכונות${retryMode ? " בניסיון הראשון" : ""} מתוך ${total}. ${msg}`),
        sendBox,
        el("div", { class: "actions" },
          el("button", { class: "btn", onclick: () => startQuiz(quiz) }, "לנסות שוב"),
          el("button", { class: "btn secondary", onclick: () => (location.hash = "") }, limited && visible.length === 1 ? "חזרה למסך הפתיחה" : "לכל השאלונים")
        ),
        el("div", { class: "review" },
          results.map((r, i) =>
            r.skipped
              ? el("div", { class: "review-item skipped" },
                  el("div", {}, `${i + 1}. `, rich(r.q.replace(/\{f\}/g, "$f(x)$").replace(/\{g\}/g, "$g(x)$").replace(/\{p\}/g, "הנקודה"))),
                  el("small", {}, "לא נענתה")
                )
              : el("div", { class: "review-item " + (r.correct ? "good" : credit(r) > 0 ? "partial" : "bad") },
                  el("div", {}, `${i + 1}. `, rich(r.q)),
                  el("small", {}, r.attempts > 1 ? "התשובה הראשונה שלך: " : "התשובה שלך: ", rich(r.userAnswerText)),
                  r.parts && r.parts.length > 1 ? el("small", {}, `סעיפים נכונים בניסיון הראשון: ${goodParts(r)} מתוך ${r.parts.length}`)
                    : r.attempts > 1 ? el("small", {}, `נפתר אחרי ${r.attempts} ניסיונות`) : null,
                  r.correct ? null : el("small", {}, "התשובה הנכונה: ", rich(r.correctText))
                )
          )
        )
      )
    );
  }

  route();
})();
