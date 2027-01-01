// ============================================================
//  גיליון התוצאות של אתר השאלונים (Google Apps Script)
//  מדביקים בגיליון הראשי: תוספים (Extensions) -> Apps Script. ההוראות ב-README.md שבתיקייה הזו.
//
//  הגיליון הראשי: כל המרצים, הקבוצות והתוצאות.
//  לכל מרצה נוצר גיליון משלו (בתיקייה "תוצאות שאלונים" ב-Drive), עם התוצאות של הקבוצות שלו בלבד.
//  המרצה מקבל הרשאה לגיליון, אבל יכול לשנות בו רק את תא בחירת הקבוצה.
// ============================================================

const T = {
  STU: "סטודנטים", QS: "שאלות וסעיפים", TOP: "נושאים", MIS: "טעויות חוזרות",
  ATT: "ניסיונות", ANS: "תשובות", LECT: "מרצים", GROUPS: "קבוצות", SET: "הגדרות", LISTS: "רשימות",
};
const ANALYSIS = [T.STU, T.QS, T.TOP, T.MIS];
const LECT_HEAD = ["קוד", "שם", "מייל", "מזהה גיליון", "קישור לגיליון", "נוצר"];
const GROUP_HEAD = ["מזהה", "קוד מרצה", "שם הקבוצה", "נוצרה"];
const ATT_HEAD = ["תאריך", "מרצה", "קבוצה", "מזהה קבוצה", "שאלון", "סטודנט", "ניסיון מספר", "ציון (%)",
  "נכונות בניסיון ראשון", "מתוך", "דקות", "ציון בניסיון הראשון", "מזהה ניסיון"];
const ANS_HEAD = ["תאריך", "מרצה", "קבוצה", "מזהה קבוצה", "שאלון", "סטודנט", "ניסיון מספר", "שאלה", "כותרת השאלה",
  "סעיף", "נושא", "תת-נושא", "נכון בניסיון ראשון", "ניסיונות", "תשובה ראשונה", "טעות (הרמז שקיבל)", "הציג פתרון"];
const FOLDER = "תוצאות שאלונים";

const props = () => PropertiesService.getScriptProperties();
const master = () => SpreadsheetApp.openById(props().getProperty("MASTER_ID"));

// ---------- הפעלה ראשונה (מריצים ידנית פעם אחת מתוך עורך הסקריפט) ----------
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const p = props();
  p.setProperty("MASTER_ID", ss.getId());
  let key = p.getProperty("ADMIN_KEY");
  if (!key) { key = randId(24); p.setProperty("ADMIN_KEY", key); }
  prepare(ss, true);
  const set = tab(ss, T.SET, ["הגדרה", "ערך"]);
  set.getRange(2, 1, 1, 2).setValues([["מפתח עורך: מדביקים באתר, בדף 'מרצים ותוצאות'. לא לשתף!", key]]);
  set.setColumnWidth(1, 380); set.setColumnWidth(2, 260);
  ss.rename("תוצאות שאלונים - הגיליון הראשי");
}

// אחרי עדכון Code.gs: בונה מחדש את לשוניות הניתוח בגיליון הראשי ובגיליונות של כל המרצים (מריצים ידנית)
function refreshSheets() {
  buildAnalysis(master(), true);
  rowsOf(master().getSheetByName(T.LECT)).forEach((r) => {
    try { buildAnalysis(SpreadsheetApp.openById(r[3]), false); } catch (e) { Logger.log(r[1] + ": " + e); }
  });
}

// ---------- בקשות מהאתר ----------
function doGet() { return ContentService.createTextOutput("ok"); }

function doPost(e) {
  let out;
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    out = handle(JSON.parse(e.postData.contents));
  } catch (err) {
    out = { error: String((err && err.message) || err) };
  } finally {
    try { lock.releaseLock(); } catch (x) { }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle(d) {
  switch (d.action) {
    case "submit": return submit(d);
    case "lecturer.get": {
      const L = lecturerBy(d.lec);
      return { name: L.name, sheetUrl: L.url, groups: groupsOf(L.code) };
    }
    case "lecturer.results": return lecturerResults(lecturerBy(d.lec));
    case "group.add": return groupAdd(lecturerBy(d.lec), d.name);
    case "group.rename": return groupRename(lecturerBy(d.lec), d.gid, d.name);
    case "group.delete": return groupDelete(lecturerBy(d.lec), d.gid);
    case "admin.list": needAdmin(d); return adminList();
    case "lecturer.add": needAdmin(d); return lecturerAdd(d.name, d.email);
    case "lecturer.remove": needAdmin(d); return lecturerRemove(d.code);
    default: throw new Error("פעולה לא מוכרת");
  }
}

function needAdmin(d) {
  if (!d.key || d.key !== props().getProperty("ADMIN_KEY")) throw new Error("מפתח העורך שגוי");
}

// ---------- מרצים וקבוצות ----------
function rowsOf(sh) {
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, sh.getLastColumn()).getValues() : [];
}

function lecturerBy(code) {
  const rows = rowsOf(master().getSheetByName(T.LECT));
  const i = rows.findIndex((r) => r[0] && r[0] === code);
  if (i < 0) throw new Error("הקישור האישי לא מוכר. בקשו קישור חדש מרננה.");
  const r = rows[i];
  return { code: r[0], name: r[1], email: r[2], sheetId: r[3], url: r[4], row: i + 2 };
}

function groupsOf(code) {
  const ms = master();
  const counts = {};
  rowsOf(ms.getSheetByName(T.ATT)).forEach((r) => { counts[r[3]] = (counts[r[3]] || 0) + 1; });
  return rowsOf(ms.getSheetByName(T.GROUPS)).filter((r) => r[1] === code)
    .map((r) => ({ id: r[0], name: r[2], count: counts[r[0]] || 0 }));
}

function groupAdd(L, name) {
  name = clean(name, 80);
  if (!name) throw new Error("חסר שם לקבוצה");
  if (groupsOf(L.code).some((g) => g.name === name)) throw new Error("כבר יש לך קבוצה בשם הזה");
  const id = randId(8);
  master().getSheetByName(T.GROUPS).appendRow([id, L.code, name, new Date()]);
  writeLists(L);
  return { id, groups: groupsOf(L.code) };
}

function findGroup(L, gid) {
  const sh = master().getSheetByName(T.GROUPS);
  const rows = rowsOf(sh);
  const i = rows.findIndex((r) => r[0] === gid && r[1] === L.code);
  if (i < 0) throw new Error("הקבוצה לא נמצאה");
  return { sh, row: i + 2, name: rows[i][2] };
}

function groupRename(L, gid, name) {
  name = clean(name, 80);
  if (!name) throw new Error("חסר שם לקבוצה");
  const g = findGroup(L, gid);
  if (groupsOf(L.code).some((x) => x.name === name && x.id !== gid)) throw new Error("כבר יש לך קבוצה בשם הזה");
  g.sh.getRange(g.row, 3).setValue(name);
  [master(), SpreadsheetApp.openById(L.sheetId)].forEach((ss) => {
    [T.ATT, T.ANS].forEach((t) => {
      const sh = ss.getSheetByName(t);
      const n = sh.getLastRow() - 1;
      if (n < 1) return;
      const rng = sh.getRange(2, 3, n, 2); // קבוצה, מזהה קבוצה
      const v = rng.getValues();
      let changed = false;
      v.forEach((r) => { if (r[1] === gid) { r[0] = name; changed = true; } });
      if (changed) rng.setValues(v);
    });
    resetFilter(ss, g.name, name);
  });
  writeLists(L);
  return { groups: groupsOf(L.code) };
}

function groupDelete(L, gid) {
  const g = findGroup(L, gid);
  g.sh.deleteRow(g.row);
  [master(), SpreadsheetApp.openById(L.sheetId)].forEach((ss) => {
    [T.ATT, T.ANS].forEach((t) => deleteWhere(ss.getSheetByName(t), 3, gid)); // עמודה D = מזהה קבוצה
    resetFilter(ss, g.name, "הכל");
  });
  writeLists(L);
  return { groups: groupsOf(L.code) };
}

// מוחק שורות שבהן העמודה col (מתחילה ב-0) שווה ל-val
function deleteWhere(sh, col, val) {
  const rows = rowsOf(sh);
  const keep = rows.filter((r) => r[col] !== val);
  if (keep.length === rows.length) return;
  sh.getRange(2, 1, rows.length, sh.getLastColumn()).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, keep[0].length).setValues(keep);
}

// אם בתא הבחירה של הקבוצה נבחרה קבוצה ששמה השתנה או שנמחקה
function resetFilter(ss, oldName, newName) {
  ANALYSIS.forEach((t) => {
    const sh = ss.getSheetByName(t);
    if (!sh) return;
    const cell = sh.getRange(ss.getId() === props().getProperty("MASTER_ID") ? "D1" : "B1");
    if (cell.getValue() === oldName) cell.setValue(newName);
  });
}

// רשימת הקבוצות לתא הבחירה בגיליון של המרצה
function writeLists(L) {
  const sh = SpreadsheetApp.openById(L.sheetId).getSheetByName(T.LISTS);
  const names = ["הכל"].concat(groupsOf(L.code).map((g) => g.name));
  sh.getRange("B:B").clearContent();
  sh.getRange(1, 2, names.length, 1).setValues(names.map((n) => [n]));
}

// התוצאות של הקבוצות של המרצה בלבד (לדף "התוצאות שלי" באתר)
function lecturerResults(L) {
  const ms = master();
  const gname = {};
  rowsOf(ms.getSheetByName(T.GROUPS)).forEach((r) => { if (r[1] === L.code) gname[r[0]] = r[2]; });
  const time = (v) => (v instanceof Date ? v.getTime() : 0);
  // ניסיונות: [זמן, מזהה קבוצה, שאלון, סטודנט, ניסיון מספר, ציון, נכונות, מתוך, דקות, מזהה ניסיון]
  const att = rowsOf(ms.getSheetByName(T.ATT)).filter((r) => gname[r[3]])
    .map((r) => [time(r[0]), r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[12]]);
  // תשובות: [מזהה קבוצה, שאלון, סטודנט, ניסיון מספר, שאלה, כותרת, סעיף, נושא, תת-נושא, נכון, ניסיונות, תשובה ראשונה, טעות, הציג פתרון]
  const ans = rowsOf(ms.getSheetByName(T.ANS)).filter((r) => gname[r[3]])
    .map((r) => [r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12], r[13], r[14], r[15], r[16] ? 1 : 0]);
  return { groups: Object.keys(gname).map((id) => ({ id, name: gname[id] })), att, ans };
}

// ---------- ניהול מרצים (רק עם מפתח העורך) ----------
function adminList() {
  const lecturers = rowsOf(master().getSheetByName(T.LECT)).filter((r) => r[0])
    .map((r) => ({ code: r[0], name: r[1], email: r[2], sheetUrl: r[4], groups: groupsOf(r[0]) }));
  return { lecturers, masterUrl: master().getUrl() };
}

function lecturerAdd(name, email) {
  name = clean(name, 60);
  email = String(email || "").trim();
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("חסר שם או מייל");
  const code = randId(10);
  const ss = SpreadsheetApp.create("תוצאות שאלונים - " + name);
  prepare(ss, false);
  const file = DriveApp.getFileById(ss.getId());
  const folders = DriveApp.getFoldersByName(FOLDER);
  file.moveTo(folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER));
  file.setShareableByEditors(false);
  master().getSheetByName(T.LECT).appendRow([code, name, email, ss.getId(), ss.getUrl(), new Date()]);
  writeLists(lecturerBy(code));
  protectAll(ss);
  let warning = "";
  try { file.addEditor(email); } catch (err) { warning = "לא הצלחנו לשתף את הגיליון עם " + email + ". שתפי אותו ידנית מ-Drive."; }
  const res = adminList();
  res.warning = warning;
  return res;
}

function lecturerRemove(code) {
  const L = lecturerBy(code);
  const ms = master();
  deleteWhere(ms.getSheetByName(T.GROUPS), 1, code);
  ms.getSheetByName(T.LECT).deleteRow(L.row);
  return adminList();
}

// ---------- הגשת שאלון ----------
function submit(d) {
  const ms = master();
  const grp = rowsOf(ms.getSheetByName(T.GROUPS)).find((r) => r[0] === d.g);
  if (!grp) throw new Error("הקבוצה לא קיימת (אולי נמחקה). בקשו מהמרצה קישור חדש");
  const L = lecturerBy(grp[1]);
  const name = clean(d.name, 80);
  if (!name) throw new Error("חסר שם");
  const quiz = clean(d.quizTitle || d.quiz, 120);
  const attemptId = clean(d.attemptId, 40);
  const att = ms.getSheetByName(T.ATT);
  const prev = rowsOf(att);
  if (attemptId && prev.some((r) => r[12] === attemptId)) return { ok: true, duplicate: true };
  const same = (s) => String(s).trim().toLowerCase();
  const n = prev.filter((r) => r[3] === grp[0] && r[4] === quiz && same(r[5]) === same(name)).length + 1;
  const now = new Date();
  const score = num(d.score);
  const head = [now, L.name, grp[2], grp[0], quiz, name, n];
  const attRow = head.concat([score, num(d.good), num(d.total), num(d.minutes), n === 1 ? score : "", attemptId]);
  const ansRows = (d.rows || []).slice(0, 400).map((r) => head.concat([
    num(r.n), clean(r.title, 120), clean(r.part, 4), clean(r.topic, 60), clean(r.sub, 80),
    r.ok ? 1 : 0, num(r.attempts), clean(r.first, 100), clean(r.mistake, 250), r.revealed ? "כן" : "",
  ]));
  [ms, SpreadsheetApp.openById(L.sheetId)].forEach((ss) => {
    append(ss.getSheetByName(T.ATT), [attRow]);
    append(ss.getSheetByName(T.ANS), ansRows);
  });
  return { ok: true };
}

function append(sh, rows) {
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

// ---------- בניית הגיליון: לשוניות, כותרות ונוסחאות ----------
function tab(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.setRightToLeft(true);
  if (head && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold").setBackground("#e8eaf6");
    sh.setFrozenRows(1);
  }
  return sh;
}

function prepare(ss, isMaster) {
  const att = tab(ss, T.ATT, ATT_HEAD);
  att.getRange("A:A").setNumberFormat("dd/MM/yyyy HH:mm");
  ["B:F", "M:M"].forEach((r) => att.getRange(r).setNumberFormat("@"));
  const ans = tab(ss, T.ANS, ANS_HEAD);
  ans.getRange("A:A").setNumberFormat("dd/MM/yyyy HH:mm");
  ["B:F", "I:L", "O:Q"].forEach((r) => ans.getRange(r).setNumberFormat("@"));
  if (isMaster) {
    tab(ss, T.LECT, LECT_HEAD);
    tab(ss, T.GROUPS, GROUP_HEAD);
  } else {
    [2, 4, 13].forEach((c) => att.hideColumns(c)); // מרצה, מזהה קבוצה, מזהה ניסיון
    [2, 4].forEach((c) => ans.hideColumns(c));
  }
  const lists = tab(ss, T.LISTS);
  lists.getRange("A1:B1").setValues([["הכל", "הכל"]]);
  if (isMaster) {
    lists.getRange("A2").setFormula(`=IFERROR(FILTER('${T.LECT}'!B2:B, '${T.LECT}'!B2:B<>""), "")`);
    lists.getRange("B2").setFormula(`=IFERROR(UNIQUE(FILTER('${T.GROUPS}'!C2:C, '${T.GROUPS}'!C2:C<>"")), "")`);
  }
  lists.hideSheet();
  buildAnalysis(ss, isMaster);
  // סדר הלשוניות: הניתוחים קודם
  ANALYSIS.concat([T.ATT, T.ANS]).forEach((t, i) => { ss.setActiveSheet(ss.getSheetByName(t)); ss.moveActiveSheet(i + 1); });
  ss.getSheets().forEach((sh) => {
    if (!Object.values(T).includes(sh.getName()) && sh.getLastRow() === 0) ss.deleteSheet(sh);
  });
  ss.setActiveSheet(ss.getSheetByName(T.STU));
}

// FILTER לפי הקבוצה (ובגיליון הראשי גם לפי המרצה) + QUERY
function q(src, last, isMaster, extra, query) {
  const col = (c) => `'${src}'!${c}2:${c}`;
  const g = isMaster ? "$D$1" : "$B$1";
  const conds = [`${col("A")}<>""`, `(${col("C")}=${g})+(${g}="הכל")`];
  if (isMaster) conds.push(`(${col("B")}=$B$1)+($B$1="הכל")`);
  if (extra) conds.push(extra);
  return `=IFERROR(QUERY(FILTER('${src}'!A2:${last}, ${conds.join(", ")}), "${query}", 0), "אין עדיין נתונים")`;
}

function buildAnalysis(ss, isMaster) {
  const lists = ss.getSheetByName(T.LISTS);
  const rule = (r) => SpreadsheetApp.newDataValidation().requireValueInRange(lists.getRange(r), true).setAllowInvalid(false).build();
  const first = (src) => `'${src}'!G2:G=1`; // הניסיון הראשון של כל סטודנט
  const lec = isMaster ? "Col2, " : "";
  const lecL = isMaster ? "Col2 'מרצה', " : "";

  const sheets = {
    [T.STU]: {
      note: "ציון ראשון מול ציון הכי גבוה: אפשר לראות אם יש שיפור בין הניסיונות.",
      tables: [
        ["A", "ציונים לפי סטודנט ושאלון", q(T.ATT, "M", isMaster, null,
          `select ${lec}Col3, Col6, Col5, max(Col12), max(Col8), max(Col8)-max(Col12), max(Col7), max(Col1) ` +
          `group by ${lec}Col3, Col6, Col5 order by ${lec}Col3, Col6, Col5 ` +
          `label ${lecL}Col3 'קבוצה', Col6 'סטודנט', Col5 'שאלון', max(Col12) 'ציון ראשון', max(Col8) 'ציון הכי גבוה', ` +
          `max(Col8)-max(Col12) 'שיפור', max(Col7) 'ניסיונות', max(Col1) 'ניסיון אחרון'`),
          isMaster ? "I" : "H"], // עמודת התאריך: QUERY מחזיר מספר, הפורמט נקבע על התאים
        [isMaster ? "L" : "K", "סיכום לפי שאלון (ניסיון ראשון)", q(T.ATT, "M", isMaster, first(T.ATT),
          "select Col5, count(Col6), avg(Col8), min(Col8), max(Col8) group by Col5 order by Col5 " +
          "label Col5 'שאלון', count(Col6) 'סטודנטים', avg(Col8) 'ממוצע', min(Col8) 'הכי נמוך', max(Col8) 'הכי גבוה' format avg(Col8) '0'")],
      ],
    },
    [T.QS]: {
      note: "בלי שמות. לפי הניסיון הראשון של כל סטודנט. השאלות הקשות ביותר למעלה.",
      tables: [
        ["A", "הצלחה בכל שאלה וסעיף", q(T.ANS, "Q", isMaster, first(T.ANS),
          "select Col5, Col8, Col9, Col10, avg(Col13), count(Col13) group by Col5, Col8, Col9, Col10 order by avg(Col13), Col5, Col8 " +
          "label Col5 'שאלון', Col8 'שאלה', Col9 'כותרת', Col10 'סעיף', avg(Col13) 'הצליחו בניסיון ראשון', count(Col13) 'ענו' format avg(Col13) '0%'")],
        ["H", "הטעויות הנפוצות בכל סעיף", q(T.ANS, "Q", isMaster, first(T.ANS),
          "select Col5, Col8, Col10, Col16, count(Col13) where Col16 is not null group by Col5, Col8, Col10, Col16 order by count(Col13) desc " +
          "label Col5 'שאלון', Col8 'שאלה', Col10 'סעיף', Col16 'טעות', count(Col13) 'סטודנטים'")],
      ],
    },
    [T.TOP]: {
      note: "בלי שמות. נושא שמופיע בכמה שאלונים נספר יחד. הנושאים הקשים ביותר למעלה.",
      tables: [
        ["A", "לפי נושא ותת-נושא", q(T.ANS, "Q", isMaster, first(T.ANS),
          "select Col11, Col12, avg(Col13), count(Col13) group by Col11, Col12 order by avg(Col13) " +
          "label Col11 'נושא', Col12 'תת-נושא', avg(Col13) 'הצלחה בניסיון ראשון', count(Col13) 'תשובות' format avg(Col13) '0%'")],
        ["F", "לפי נושא", q(T.ANS, "Q", isMaster, first(T.ANS),
          "select Col11, avg(Col13), count(Col13) group by Col11 order by avg(Col13) " +
          "label Col11 'נושא', avg(Col13) 'הצלחה בניסיון ראשון', count(Col13) 'תשובות' format avg(Col13) '0%'")],
      ],
    },
    [T.MIS]: {
      note: "בלי שמות. טעויות שהאתר מזהה (והרמז שהסטודנט קיבל), כולל טעות שחוזרת בשאלות ובשאלונים שונים.",
      tables: [
        ["A", "הטעויות שחוזרות הכי הרבה", q(T.ANS, "Q", isMaster, first(T.ANS),
          "select Col16, count(Col13) where Col16 is not null and not Col16 starts with 'תשובה:' group by Col16 order by count(Col13) desc " +
          "label Col16 'טעות (הרמז)', count(Col13) 'כמה פעמים'")],
        ["D", "לפי תת-נושא", q(T.ANS, "Q", isMaster, first(T.ANS),
          "select Col12, Col16, count(Col13) where Col16 is not null and not Col16 starts with 'תשובה:' group by Col12, Col16 order by count(Col13) desc " +
          "label Col12 'תת-נושא', Col16 'טעות (הרמז)', count(Col13) 'כמה פעמים'")],
      ],
    },
  };

  Object.keys(sheets).forEach((name) => {
    const sh = tab(ss, name);
    sh.clear();
    const conf = sheets[name];
    if (isMaster) {
      sh.getRange("A1:D1").setValues([["מרצה:", "הכל", "קבוצה:", "הכל"]]);
      sh.getRange("B1").setDataValidation(rule("A1:A"));
      sh.getRange("D1").setDataValidation(rule("B1:B"));
      sh.getRange("B1").setBackground("#fff8e1");
      sh.getRange("D1").setBackground("#fff8e1");
    } else {
      sh.getRange("A1:B1").setValues([["קבוצה:", "הכל"]]);
      sh.getRange("B1").setDataValidation(rule("B1:B")).setBackground("#fff8e1");
    }
    sh.getRange("A1:D1").setFontWeight("bold");
    sh.getRange("A2").setValue("בוחרים קבוצה בתא הצהוב. " + conf.note).setFontColor("#666");
    conf.tables.forEach(([c, title, formula, dateCol]) => {
      sh.getRange(c + "3").setValue(title).setFontWeight("bold").setFontSize(12);
      sh.getRange(c + "4").setFormula(formula);
      if (dateCol) sh.getRange(`${dateCol}5:${dateCol}`).setNumberFormat("dd/MM/yyyy HH:mm");
    });
    sh.setFrozenRows(4);
    sh.setColumnWidths(1, 18, 130);
  });
}

// גיליון המרצה: רק תא בחירת הקבוצה פתוח לעריכה
function protectAll(ss) {
  const me = Session.getEffectiveUser();
  ss.getSheets().forEach((sh) => {
    const pr = sh.protect().setDescription("מתעדכן אוטומטית מהאתר");
    pr.addEditor(me);
    pr.removeEditors(pr.getEditors().filter((u) => u.getEmail() !== me.getEmail()));
    if (pr.canDomainEdit()) pr.setDomainEdit(false);
    if (ANALYSIS.includes(sh.getName())) pr.setUnprotectedRanges([sh.getRange("B1")]);
  });
}

// ---------- כלים ----------
function randId(n) {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < n; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}
function num(x) { const v = Number(x); return isFinite(v) ? v : 0; }
// טקסט מהאתר: מקצרים, ומונעים שיתפרש כנוסחה
function clean(s, n) {
  s = String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n || 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
