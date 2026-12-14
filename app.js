(function () {
  "use strict";

  const app = document.getElementById("app");
  const quizzes = window.QUIZZES || [];
  const STORAGE_KEY = "mechina-quiz-best";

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

  // חזקות בנוסחה: 2^x או 2^(x - 1) מוצגים כמעריך מורם (בלי הסוגריים)
  const mathNodes = (src) => {
    const out = [];
    let buf = "";
    for (let i = 0; i < src.length; i++) {
      if (src[i] !== "^") { buf += src[i]; continue; }
      let exp = "";
      if (src[i + 1] === "(") {
        let depth = 0, j = i + 1;
        for (; j < src.length; j++) {
          if (src[j] === "(") depth++;
          else if (src[j] === ")" && --depth === 0) break;
        }
        exp = src.slice(i + 2, j);
        i = j;
      } else {
        const m = /^[-]?[\w.|]+/.exec(src.slice(i + 1));
        exp = m ? m[0] : "";
        i += exp.length;
      }
      if (buf) out.push(buf), (buf = "");
      out.push(el("sup", {}, exp));
    }
    if (buf) out.push(buf);
    return out;
  };

  // טקסט עשיר: $...$ = נוסחה (משמאל לימין), **...** = הדגשה
  const rich = (text) =>
    String(text ?? "")
      .split(/(\$[^$]+\$|\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map((part) => {
        if (part.startsWith("$") && part.endsWith("$") && part.length > 1)
          return el("span", { class: "math", dir: "ltr" }, mathNodes(part.slice(1, -1)));
        if (part.startsWith("**") && part.endsWith("**")) return el("strong", {}, part.slice(2, -2));
        return document.createTextNode(part);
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

  // ---------- ניתוב פשוט לפי # ----------
  function route() {
    const id = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    const quiz = quizzes.find((q) => q.id === id);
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
    app.replaceChildren(
      el("h1", {}, "בחרו שאלון"),
      el("p", { class: "subtitle" }, `${quizzes.length} שאלונים זמינים`),
      el("div", { class: "grid" },
        quizzes.map((q) =>
          el("button", { class: "quiz-card", onclick: () => (location.hash = "/" + q.id) },
            el("div", { class: "icon" }, q.icon || "📝"),
            el("h2", {}, q.title),
            el("p", {}, q.description || ""),
            el("div", { class: "meta" },
              el("span", {}, `${q.questions.length} שאלות`),
              q.id in best ? el("span", { class: "badge" }, `שיא: ${best[q.id]}%`) : null
            )
          )
        )
      )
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

    const state = { i: 0, results: [] };
    renderQuestion(quiz, questions, state);
  }

  const progressBlock = (state, total) => [
    el("div", { class: "progress" }, el("div", { style: `width:${(state.i / total) * 100}%` })),
    el("div", { class: "progress-label" },
      el("span", {}, `שאלה ${state.i + 1} מתוך ${total}`),
      el("span", {}, `${state.results.filter((r) => r.correct).length} נכונות`)
    ),
  ];

  const exitBtn = () => el("button", { class: "btn secondary", onclick: () => (location.hash = "") }, "יציאה");

  function makeNextBtn(quiz, questions, state) {
    const btn = el("button", { class: "btn" }, state.i === questions.length - 1 ? "לתוצאות" : "לשאלה הבאה ←");
    btn.style.display = "none";
    btn.addEventListener("click", () => {
      state.i++;
      if (state.i < questions.length) renderQuestion(quiz, questions, state);
      else renderResults(quiz, state);
      window.scrollTo(0, 0);
    });
    return btn;
  }

  function renderQuestion(quiz, questions, state) {
    const q = questions[state.i];
    if (String(q.type).startsWith("graph-")) return renderGraphQuestion(quiz, questions, state);

    const total = questions.length;
    let selected = q.type === "multi" ? new Set() : null;
    let answered = false;

    const checkBtn = el("button", { class: "btn", disabled: true }, "בדיקה");
    const nextBtn = makeNextBtn(quiz, questions, state);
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

      state.results.push({ q: q.q, correct, userAnswerText, correctText, attempts: 1 });

      feedback.replaceChildren(
        el("div", { class: "feedback " + (correct ? "good" : "bad") },
          el("strong", {}, correct ? "✓ נכון, כל הכבוד!" : `✗ לא נכון. התשובה הנכונה: ${correctText}`),
          q.explanation ? el("div", { class: "explain" }, rich(q.explanation)) : null
        )
      );
      checkBtn.style.display = "none";
      nextBtn.style.display = "";
      nextBtn.focus();
    }

    checkBtn.addEventListener("click", check);

    const hint =
      q.type === "multi" ? "ייתכנו כמה תשובות נכונות" :
      q.type === "text" ? "תשובה קצרה" : null;

    app.replaceChildren(
      el("h1", {}, quiz.title),
      el("div", { class: "card" },
        progressBlock(state, total),
        el("p", { class: "question" + (isLatin(q.q) ? " ltr" : "") }, rich(q.q)),
        hint ? el("p", { class: "hint" }, hint) : null,
        inputArea,
        feedback,
        el("div", { class: "actions" }, checkBtn, nextBtn, exitBtn())
      )
    );
    if (textInput) textInput.focus();
  }

  // ---------- שאלת גרף ----------
  function renderGraphQuestion(quiz, questions, state) {
    const q = questions[state.i];
    const nextBtn = makeNextBtn(quiz, questions, state);
    const body = el("div", { class: "graph-q" });
    app.replaceChildren(
      el("h1", {}, quiz.title),
      el("div", { class: "card" },
        progressBlock(state, questions.length),
        body,
        el("div", { class: "actions nav-actions" }, nextBtn, exitBtn())
      )
    );
    try {
      window.GraphQ.mount(body, q, {
        el, rich, shuffle,
        onSolved: (r) => {
          state.results.push(r);
          nextBtn.style.display = "";
        },
      });
    } catch (err) {
      body.replaceChildren(el("div", { class: "feedback bad" }, "שגיאה בהגדרת השאלה: " + err.message));
      nextBtn.style.display = "";
    }
  }

  // ---------- תוצאות ----------
  function renderResults(quiz, state) {
    const total = state.results.length;
    const good = state.results.filter((r) => r.correct).length;
    const pct = total ? Math.round((good / total) * 100) : 0;
    const retryMode = state.results.some((r) => r.attempts > 1) || quiz.questions.some((q) => String(q.type).startsWith("graph-"));
    saveBest(quiz.id, pct);

    const msg =
      pct === 100 ? "מושלם! 🏆" :
      pct >= 80 ? "מצוין! 🎉" :
      pct >= 60 ? "יפה מאוד, יש עוד מה לחזק 👍" :
      "כדאי לחזור על החומר ולנסות שוב 💪";

    app.replaceChildren(
      el("h1", {}, quiz.title),
      el("div", { class: "card" },
        el("p", { class: "subtitle", style: "margin:0" }, "הציון שלך"),
        el("div", { class: "result-score" }, `${pct}%`),
        el("p", {}, `${good} תשובות נכונות${retryMode ? " בניסיון הראשון" : ""} מתוך ${total}. ${msg}`),
        el("div", { class: "actions" },
          el("button", { class: "btn", onclick: () => startQuiz(quiz) }, "לנסות שוב"),
          el("button", { class: "btn secondary", onclick: () => (location.hash = "") }, "לכל השאלונים")
        ),
        el("div", { class: "review" },
          state.results.map((r, i) =>
            el("div", { class: "review-item " + (r.correct ? "good" : "bad") },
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
