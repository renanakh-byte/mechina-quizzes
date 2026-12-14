// ============================================================
//  כאן מגדירים את השאלונים.
//  כדי להוסיף שאלון חדש - מעתיקים בלוק { ... } של שאלון קיים,
//  משנים את ה-id, הכותרת והשאלות, ושומרים. זהו.
//
//  סוגי שאלות נתמכים:
//    type: "choice"   - בחירה מרובה, תשובה נכונה אחת. answer = מספר האפשרות (מתחיל מ-0)
//    type: "multi"    - כמה תשובות נכונות. answer = [0, 2] (רשימת מספרים)
//    type: "truefalse"- נכון / לא נכון. answer = true או false
//    type: "text"     - תשובה פתוחה קצרה (מילה או מספר). answer = ["תשובה", "תשובה חלופית"]
//
//  explanation (לא חובה) - הסבר שמוצג אחרי שעונים.
// ============================================================

window.QUIZZES = [
  // ==========================================================
  //  שאלון גרפים: טרנספורמציות של פונקציות
  //  התבנית: g(x) = a·f(b(x - h)) + k
  //    a - מתיחה/כיווץ אנכי (a שלילי = שיקוף לציר x)
  //    b - מתיחה/כיווץ אופקי (b שלילי = שיקוף לציר y)
  //    h - הזזה ימינה (חיובי) / שמאלה (שלילי)
  //    k - הזזה למעלה (חיובי) / למטה (שלילי)
  //    absOut: true  ->  |f(x)|      absIn: true  ->  f(|x|)
  //  פונקציות בסיס: parabola, cubic, sqrt, abs, sin, exp, wave
  //
  //  סוגי שאלות גרפים:
  //    graph-formula - רואים את f ואת g, בוחרים נוסחה (target + distractors)
  //    graph-pick    - רואים נוסחה, בוחרים גרף מתוך 4
  //    graph-point   - נקודה (point) על f, לאן היא עוברת ב-g
  //    graph-match   - בונים את g בעזרת מכוונים
  //  בטקסט השאלה: {f} = הנוסחה של f, {g} = הנוסחה של g, {p} = הנקודה.
  //  explicit: true -> הנוסחאות נכתבות במפורש (x - 3)² במקום f(x - 3).
  //  לכל תשובה שגויה נוצר רמז אוטומטי; אפשר גם לכתוב רמז משלכם: { h: -3, hint: "..." }
  // ==========================================================
  {
    id: "transformations",
    title: "טרנספורמציות של פונקציות",
    description: "הזזות, שיקופים, מתיחות וכיווצים וערך מוחלט, על גרפים אינטראקטיביים",
    icon: "📈",
    shuffle: false,
    questions: [
      {
        type: "graph-formula",
        base: "parabola",
        explicit: true,
        q: "לפניכם הגרף של {f} והגרף של $g(x)$ (מקווקו). מהי הפונקציה $g$?",
        target: { h: 3, k: -2 },
        distractors: [{ h: -3, k: -2 }, { h: 3, k: 2 }, { h: -3, k: 2 }],
        explanation: "קודקוד הפרבולה עבר מ-$(0, 0)$ ל-$(3, -2)$, כלומר 3 ימינה ו-2 למטה. הזזה ימינה ב-3 נכתבת $(x - 3)$, עם מינוס!"
      },
      {
        type: "graph-point",
        base: "cubic",
        q: "לפונקציה {f} יש נקודת מקסימום ב-{p}. מהי נקודת המקסימום של {g}?",
        point: [-1, 2],
        target: { h: 4, k: 1 },
        explanation: "x: הזזה ימינה ב-4, כלומר $-1 + 4 = 3$. y: הזזה למעלה ב-1, כלומר $2 + 1 = 3$. המקסימום החדש: $(3, 3)$."
      },
      {
        type: "graph-formula",
        base: "wave",
        q: "כיצד השתנתה פונקציית הבסיס $f(x)$ לקבלת הפונקציה החדשה $g(x)$?",
        target: { a: 2, h: 1, k: -1 },
        distractors: [{ a: 0.5, h: -1, k: -1 }, { a: 2, h: -1, k: 1 }, { a: -2, h: 1, k: -1 }],
        explanation: "הגרף זז ימינה ב-1 ($x - 1$), נמתח אנכית פי 2 ($2f$) וירד ב-1 ($-1$). למשל, הנקודה $(0, 0.5)$ על $f$ עברה ל-$(1, 0)$ על $g$: x גדל ב-1, ו-y הפך ל-$2·0.5 - 1 = 0$."
      },
      {
        type: "graph-formula",
        base: "exp",
        explicit: true,
        q: "נתונה {f}. מהי הפונקציה $g$ (מקווקו)?",
        target: { a: -1, k: 2 },
        distractors: [{ b: -1, k: 2 }, { a: -1, k: -2 }, { b: -1, k: -2 }],
        explanation: "הגרף התהפך ביחס לציר x (ערכים חיוביים הפכו לשליליים), כלומר $-2^x$, ואז עלה ב-2. האסימפטוטה $y = 0$ עברה ל-$y = 2$."
      },
      {
        type: "graph-pick",
        base: "sqrt",
        explicit: true,
        q: "איזה מהגרפים מתאר את {g}? (הגרף האפור הוא {f})",
        target: { b: -1 },
        distractors: [{ a: -1 }, { a: -1, b: -1 }, { h: -1 }],
        explanation: "מינוס **בתוך** השורש ($-x$) הוא שיקוף ביחס לציר y: הגרף 'פונה' שמאלה, והתחום הופך ל-$x ≤ 0$."
      },
      {
        type: "graph-point",
        base: "cubic",
        q: "לפונקציה {f} יש נקודת מינימום ב-{p}. לאיזו נקודה היא עוברת בגרף של {g}?",
        point: [1, -2],
        target: { a: -1, h: -2 },
        explanation: "x: $(x + 2)$ היא הזזה **שמאלה** ב-2, כלומר $1 - 2 = -1$. y: המינוס שמחוץ לסוגריים משקף ביחס לציר x, כלומר $-(-2) = 2$. נקודת המינימום הפכה לנקודת מקסימום $(-1, 2)$."
      },
      {
        type: "graph-formula",
        base: "sin",
        explicit: true,
        q: "איזו טרנספורמציה הופעלה על {f}?",
        target: { a: 3 },
        distractors: [{ b: 3 }, { b: 0.5 }, { a: 0.5 }],
        explanation: "המרחק בין שני מקסימומים (המחזור) לא השתנה, אבל הגובה גדל פי 3. זו מתיחה **אנכית**: $3sin(x)$."
      },
      {
        type: "graph-formula",
        base: "cubic",
        view: { x: [-4, 4], y: [-4, 4] },
        q: "נתונה {f}. איך מתקבלת $g$ (מקווקו)?",
        target: { b: 2 },
        distractors: [{ b: 0.5 }, { a: 2 }, { a: 0.5 }],
        explanation: "נקודות הקיצון $(-1, 2)$ ו-$(1, -2)$ עברו ל-$(-0.5, 2)$ ו-$(0.5, -2)$. ערכי y לא השתנו, ו-x התקרב לציר y פי 2. זה כיווץ **אופקי**: $f(2x)$."
      },
      {
        type: "graph-point",
        base: "cubic",
        q: "לפונקציה {f} יש נקודת מקסימום ב-{p}. מהי נקודת המקסימום של {g}?",
        point: [-1, 2],
        target: { a: 2, b: 0.5 },
        explanation: "$0.5x$ מותח אופקית פי 2, כלומר $x = -1·2 = -2$. $2f$ מותח אנכית פי 2, כלומר $y = 2·2 = 4$. התשובה: $(-2, 4)$."
      },
      {
        type: "graph-formula",
        base: "cubic",
        view: { x: [-4, 4], y: [-4, 4] },
        q: "נתונה {f}. איזו פעולה הופעלה על $f$ כדי לקבל את $g$?",
        target: { absOut: true },
        distractors: [{ absIn: true }, { a: -1 }, { a: -1, absIn: true }],
        explanation: "החלקים של $f$ שמתחת לציר x שוקפו כלפי מעלה, והחלקים שמעליו לא השתנו. זה $|f(x)|$: ערך מוחלט על כל הפונקציה."
      },
      {
        type: "graph-pick",
        base: "sin",
        explicit: true,
        q: "איזה גרף מתאר את {g}? (הגרף האפור הוא {f})",
        target: { absIn: true },
        distractors: [{ absOut: true }, { b: -1 }, { a: -1, absIn: true }],
        explanation: "$f(|x|)$: הצד הימני ($x ≥ 0$) לא משתנה, והצד השמאלי מוחלף בשיקוף של הצד הימני ביחס לציר y."
      },
      {
        type: "graph-formula",
        base: "abs",
        explicit: true,
        playground: true,
        q: "נתונה {f}. מהי $g$?",
        target: { a: -2, h: -1, k: 3 },
        distractors: [{ a: -2, h: 1, k: 3 }, { a: -0.5, h: -1, k: 3 }, { a: 2, h: -1, k: 3 }],
        explanation: "הקודקוד עבר מ-$(0, 0)$ ל-$(-1, 3)$. ה-V הפוך (מינוס) ותלול פי 2, ולכן $g(x) = -2|x + 1| + 3$."
      },
      {
        type: "graph-point",
        base: "sqrt",
        explicit: true,
        q: "נקודת הקצה של {f} היא {p}. לאן היא עוברת בגרף של {g}?",
        point: [0, 0],
        target: { a: -1, h: 2, k: 1 },
        explanation: "$x - 2$ מזיז 2 ימינה. המינוס שמחוץ לשורש משקף ביחס לציר x, ולנקודה עם $y = 0$ זה לא משנה דבר. $+1$ מזיז אחת למעלה. התשובה: $(2, 1)$."
      },
      {
        type: "graph-match",
        base: "parabola",
        explicit: true,
        q: "בנו את $g$ (מקווקו) בעזרת המכוונים. {f}",
        target: { a: -1, h: 2, k: 3 },
        explanation: "$g(x) = -(x - 2)² + 3$: הקודקוד ב-$(2, 3)$ והפרבולה הפוכה."
      },
      {
        type: "graph-match",
        base: "wave",
        q: "בנו את $g$ (מקווקו) מתוך $f$ בעזרת המכוונים.",
        target: { a: 0.5, h: -2 },
        explanation: "$g(x) = 0.5f(x + 2)$: הזזה שמאלה ב-2 וכיווץ אנכי פי 2."
      },
      {
        type: "graph-match",
        base: "cubic",
        view: { x: [-4, 4], y: [-4, 4] },
        controls: ["a", "b", "h", "k", "absOut", "absIn"],
        q: "בנו את $g$ בעזרת המכוונים. הפעם אפשר להשתמש גם בערך מוחלט. {f}",
        target: { absIn: true, k: -1 },
        explanation: "$g(x) = f(|x|) - 1$: הצד הימני של $f$ שוקף לצד השמאלי (סימטריה לציר y), ואז כל הגרף ירד ב-1."
      }
    ]
  },
  {
    id: "math-basics",
    title: "מתמטיקה - אלגברה בסיסית",
    description: "משוואות, חזקות ושברים",
    icon: "➗",
    shuffle: true,
    questions: [
      {
        type: "choice",
        q: "מהו הפתרון של המשוואה 2x + 6 = 14 ?",
        options: ["x = 3", "x = 4", "x = 10", "x = 7"],
        answer: 1,
        explanation: "מחסרים 6 משני האגפים: 2x = 8, ומחלקים ב-2: x = 4."
      },
      {
        type: "text",
        q: "כמה זה 2 בחזקת 5?",
        answer: ["32"],
        explanation: "2·2·2·2·2 = 32"
      },
      {
        type: "truefalse",
        q: "השבר 3/4 גדול מהשבר 2/3.",
        answer: true,
        explanation: "3/4 = 9/12 ו-2/3 = 8/12, ולכן 3/4 גדול יותר."
      },
      {
        type: "multi",
        q: "אילו מהמספרים הבאים הם מספרים ראשוניים? (סמנו את כל התשובות הנכונות)",
        options: ["2", "9", "13", "21", "17"],
        answer: [0, 2, 4],
        explanation: "9 = 3·3 ו-21 = 3·7 אינם ראשוניים. 2, 13 ו-17 מתחלקים רק בעצמם וב-1."
      },
      {
        type: "choice",
        q: "מהו (a + b)² ?",
        options: ["a² + b²", "a² + 2ab + b²", "2a + 2b", "a² - 2ab + b²"],
        answer: 1,
        explanation: "נוסחת הכפל המקוצר: (a+b)² = a² + 2ab + b²."
      }
    ]
  },
  {
    id: "english-vocab",
    title: "אנגלית - אוצר מילים",
    description: "מילים נפוצות מתוך טקסטים אקדמיים",
    icon: "🔤",
    shuffle: true,
    questions: [
      {
        type: "choice",
        q: "What is the meaning of the word \"significant\"?",
        options: ["משמעותי", "חתימה", "מהיר", "פשוט"],
        answer: 0
      },
      {
        type: "choice",
        q: "Choose the synonym of \"however\":",
        options: ["therefore", "nevertheless", "because", "moreover"],
        answer: 1,
        explanation: "\"however\" ו-\"nevertheless\" מביעות שתיהן ניגוד (אולם, למרות זאת)."
      },
      {
        type: "text",
        q: "תרגמו לאנגלית: \"מחקר\"",
        answer: ["research", "study"]
      },
      {
        type: "truefalse",
        q: "The word \"decrease\" means \"to become larger\".",
        answer: false,
        explanation: "decrease = לרדת / להפחית. ההפך הוא increase."
      }
    ]
  },
  {
    id: "physics-motion",
    title: "פיזיקה - תנועה",
    description: "מהירות, תאוצה וחוקי ניוטון",
    icon: "🚀",
    shuffle: false,
    questions: [
      {
        type: "choice",
        q: "מכונית נוסעת 120 ק\"מ ב-2 שעות. מהי מהירותה הממוצעת?",
        options: ["240 קמ\"ש", "60 קמ\"ש", "120 קמ\"ש", "30 קמ\"ש"],
        answer: 1,
        explanation: "מהירות = דרך / זמן = 120 / 2 = 60 קמ\"ש."
      },
      {
        type: "truefalse",
        q: "לפי החוק הראשון של ניוטון, גוף שאין עליו כוח שקול ימשיך לנוע במהירות קבועה.",
        answer: true
      },
      {
        type: "text",
        q: "מהי יחידת המידה של כוח במערכת SI? (באנגלית)",
        answer: ["newton", "N", "ניוטון"],
        explanation: "ניוטון (N) = kg·m/s²"
      }
    ]
  }
];
