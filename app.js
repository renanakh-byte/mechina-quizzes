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

  // טקסט עשיר: $...$ = נוסחה (משמאל לימין), **...** = הדגשה
  const rich = (text) =>
    String(text ?? "")
      .split(/(\$[^$]+\$|\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map((part) => {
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
  const onlyQuiz = (params.get("quiz") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const onlyTopic = (params.get("topic") || "").trim();
  const topicsOf = (q) => [].concat(q.topic || []);
  const limited = onlyQuiz.length > 0 || onlyTopic !== "";

  const TEACHER_KEY = "mechina-teacher";
  if (params.has("teacher")) {
    try {
      if (params.get("teacher") === "off") localStorage.removeItem(TEACHER_KEY);
      else localStorage.setItem(TEACHER_KEY, "1");
    } catch { /* אין אחסון */ }
  }
  let teacher = params.has("teacher") && params.get("teacher") !== "off";
  try { teacher = teacher || (params.get("teacher") !== "off" && localStorage.getItem(TEACHER_KEY) === "1"); } catch { }

  const visible = onlyQuiz.length ? quizzes.filter((q) => onlyQuiz.includes(q.id))
    : onlyTopic ? quizzes.filter((q) => topicsOf(q).includes(onlyTopic))
    : teacher ? quizzes
    : quizzes.filter((q) => !q.hidden);

  const siteUrl = location.origin + location.pathname;
  const shareUrl = (key, value) => `${siteUrl}?${key}=${encodeURIComponent(value)}`;

  // כפתור שמעתיק קישור (לא מפעיל את מה שמתחתיו)
  const copyBtn = (url, label = "🔗 העתקת קישור") => {
    const btn = el("button", { class: "copy-btn", type: "button", title: decodeURIComponent(url) }, label);
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      try { await navigator.clipboard.writeText(url); btn.textContent = "הועתק ✓"; }
      catch { window.prompt("העתיקו את הקישור:", url); }
      setTimeout(() => (btn.textContent = label), 1800);
    });
    return btn;
  };

  // ---------- ניתוב פשוט לפי # ----------
  function route() {
    const id = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    const quiz = visible.find((q) => q.id === id);
    if (quiz) startQuiz(quiz);
    else renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  document.getElementById("homeLink").addEventListener("click", (e) => {
    e.preventDefault();
    location.hash = "";
  });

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
    const title = onlyTopic ? `שאלונים בנושא: ${onlyTopic}` : visible.length === 1 && limited ? "השאלון שלכם" : showTeacher ? "כל השאלונים" : "בחרו שאלון";
    const topics = [...new Set(quizzes.flatMap(topicsOf))];
    const open = (q) => (location.hash = "/" + q.id);
    show(
      showTeacher ? teacherBar() : null,
      el("h1", {}, title),
      el("p", { class: "subtitle" }, visible.length === 1 ? "שאלון אחד זמין" : `${visible.length} שאלונים זמינים`),
      showTeacher && topics.length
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
            showTeacher ? el("div", { class: "card-share" }, copyBtn(shareUrl("quiz", q.id))) : null
          )
        )
      )
    );
  }

  function teacherBar() {
    return el("div", { class: "teacher-bar" },
      el("span", {}, "👩‍🏫 מצב מורה: רואים את כל השאלונים, ולכל שאלון יש כפתור להעתקת קישור. מי שמקבל את הקישור רואה רק את השאלון הזה."),
      el("a", { href: siteUrl + "?teacher=off" }, "יציאה ממצב מורה")
    );
  }

  // ---------- שאלון ----------
  function startQuiz(quiz) {
    const questions = (quiz.shuffle ? shuffle(quiz.questions) : quiz.questions).map((q) => {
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
    const state = { i: 0, results: [], views: [] };
    goTo(quiz, questions, state, 0);
  }

  // ---------- ניווט בין שאלות ----------
  function goTo(quiz, questions, state, i) {
    state.i = Math.max(0, Math.min(questions.length - 1, i));
    if (!state.views[state.i]) state.views[state.i] = renderQuestion(quiz, questions, state, state.i);
    show(
      el("div", { class: "title-row" }, el("h1", {}, quiz.title), teacher ? copyBtn(shareUrl("quiz", quiz.id)) : null),
      byline(quiz),
      quiz.note ? el("p", { class: "quiz-note" }, rich(quiz.note)) : null,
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

  function navBar(quiz, questions, state) {
    const total = questions.length;
    const answered = state.results.filter(Boolean).length;
    const good = state.results.filter((r) => r && r.correct).length;
    const allDone = answered === total;
    return el("div", { class: "quiz-nav" },
      el("div", { class: "progress" }, el("div", { style: `width:${(answered / total) * 100}%` })),
      el("div", { class: "progress-label" },
        el("span", {}, `שאלה ${state.i + 1} מתוך ${total}`),
        el("span", {}, `נענו ${answered} · ${good} נכונות בניסיון ראשון`)
      ),
      el("div", { class: "nav-row" },
        el("button", {
          class: "nav-arrow", disabled: state.i === 0, title: "השאלה הקודמת",
          onclick: () => goTo(quiz, questions, state, state.i - 1),
        }, "→ הקודמת"),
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
        state.i < total - 1
          ? el("button", { class: "nav-arrow", title: "השאלה הבאה", onclick: () => goTo(quiz, questions, state, state.i + 1) }, "הבאה ←")
          : el("button", {
              class: "nav-arrow finish" + (allDone ? " ready" : ""),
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
    const pct = total ? Math.round((good / total) * 100) : 0;
    const retryMode = results.some((r) => r.attempts > 1) || quiz.questions.some((q) => String(q.type).startsWith("graph-") || q.type === "geo");
    saveBest(quiz.id, pct);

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
        el("p", {}, `${good} תשובות נכונות${retryMode ? " בניסיון הראשון" : ""} מתוך ${total}. ${msg}`),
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
              : el("div", { class: "review-item " + (r.correct ? "good" : "bad") },
                  el("div", {}, `${i + 1}. `, rich(r.q)),
                  el("small", {}, r.attempts > 1 ? "התשובה הראשונה שלך: " : "התשובה שלך: ", rich(r.userAnswerText)),
                  r.attempts > 1 ? el("small", {}, `נפתר אחרי ${r.attempts} ניסיונות`) : null,
                  r.correct ? null : el("small", {}, "התשובה הנכונה: ", rich(r.correctText))
                )
          )
        )
      )
    );
  }

  route();
})();
