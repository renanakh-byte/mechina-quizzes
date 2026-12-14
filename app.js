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
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  };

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

  function renderQuestion(quiz, questions, state) {
    const q = questions[state.i];
    const total = questions.length;
    let selected = q.type === "multi" ? new Set() : null;
    let answered = false;

    const checkBtn = el("button", { class: "btn", disabled: true }, "בדיקה");
    const nextBtn = el("button", { class: "btn" }, state.i === total - 1 ? "לתוצאות" : "לשאלה הבאה");
    nextBtn.style.display = "none";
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

      state.results.push({ q: q.q, correct, userAnswerText, correctText });

      feedback.replaceChildren(
        el("div", { class: "feedback " + (correct ? "good" : "bad") },
          el("strong", {}, correct ? "✓ נכון, כל הכבוד!" : `✗ לא נכון. התשובה הנכונה: ${correctText}`),
          q.explanation ? el("div", { class: "explain" }, q.explanation) : null
        )
      );
      checkBtn.style.display = "none";
      nextBtn.style.display = "";
      nextBtn.focus();
    }

    checkBtn.addEventListener("click", check);
    nextBtn.addEventListener("click", () => {
      state.i++;
      if (state.i < total) renderQuestion(quiz, questions, state);
      else renderResults(quiz, state);
      window.scrollTo(0, 0);
    });

    const hint =
      q.type === "multi" ? "ייתכנו כמה תשובות נכונות" :
      q.type === "text" ? "תשובה קצרה" : null;

    app.replaceChildren(
      el("h1", {}, quiz.title),
      el("div", { class: "card" },
        el("div", { class: "progress" }, el("div", { style: `width:${(state.i / total) * 100}%` })),
        el("div", { class: "progress-label" },
          el("span", {}, `שאלה ${state.i + 1} מתוך ${total}`),
          el("span", {}, `${state.results.filter((r) => r.correct).length} נכונות`)
        ),
        el("p", { class: "question" + (isLatin(q.q) ? " ltr" : "") }, q.q),
        hint ? el("p", { class: "hint" }, hint) : null,
        inputArea,
        feedback,
        el("div", { class: "actions" },
          checkBtn,
          nextBtn,
          el("button", { class: "btn secondary", onclick: () => (location.hash = "") }, "יציאה")
        )
      )
    );
    if (textInput) textInput.focus();
  }

  // ---------- תוצאות ----------
  function renderResults(quiz, state) {
    const total = state.results.length;
    const good = state.results.filter((r) => r.correct).length;
    const pct = Math.round((good / total) * 100);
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
        el("p", {}, `${good} תשובות נכונות מתוך ${total}. ${msg}`),
        el("div", { class: "actions" },
          el("button", { class: "btn", onclick: () => startQuiz(quiz) }, "לנסות שוב"),
          el("button", { class: "btn secondary", onclick: () => (location.hash = "") }, "לכל השאלונים")
        ),
        el("div", { class: "review" },
          state.results.map((r, i) =>
            el("div", { class: "review-item " + (r.correct ? "good" : "bad") },
              el("div", {}, `${i + 1}. ${r.q}`),
              el("small", {}, `התשובה שלך: ${r.userAnswerText}`),
              r.correct ? null : el("small", {}, `התשובה הנכונה: ${r.correctText}`)
            )
          )
        )
      )
    );
  }

  route();
})();
