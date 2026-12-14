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
