/*
 * 기록 저장소 검사 — apps-script/Code.js
 *
 *   node tools/store-test.mjs
 *
 * apps-script/Code.js 를 가짜 스프레드시트 위에서 돌려 본다.
 *
 * Apps Script 는 구글 서버에서만 도는 것이라 여기서 붙여 보기 전에는
 * 확인할 방법이 없다. 시트를 흉내 내는 최소한의 껍데기를 만들어
 * setup · doPost · doGet 이 규칙대로 쌓는지 값으로 본다.
 */
import fs from "node:fs";

/* ── 가짜 스프레드시트 ─────────────────────── */
class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  getName() { return this.name; }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }
  appendRow(r) { this.rows.push([...r]); }
  deleteRows(from, count) { this.rows.splice(from - 1, count); }
  setFrozenRows(n) { this.frozenRows = n; }
  setFrozenColumns(n) { this.frozenCols = n; }
  setColumnWidth(c, w) { (this.widths ||= {})[c] = w; }
  getRange(r, c, nr = 1, nc = 1) {
    const sh = this;
    return {
      getValues() {
        const out = [];
        for (let i = 0; i < nr; i++) {
          const row = sh.rows[r - 1 + i] || [];
          out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] ?? ""));
        }
        return out;
      },
      setValues(v) {
        for (let i = 0; i < v.length; i++) {
          const row = sh.rows[r - 1 + i] || (sh.rows[r - 1 + i] = []);
          for (let j = 0; j < v[i].length; j++) row[c - 1 + j] = v[i][j];
        }
      },
      setValue(v) {
        const row = sh.rows[r - 1] || (sh.rows[r - 1] = []);
        row[c - 1] = v;
      },
      getValue() { return (sh.rows[r - 1] || [])[c - 1] ?? ""; },
      setFontWeight() { return this; },
      setHorizontalAlignment() { return this; },
      setVerticalAlignment() { return this; },
      setBackground(v) { (sh.bg ||= {})[c] = v; return this; },
      setFontColor(v) { (sh.fg ||= {})[c] = v; return this; },
      setWrap(on) { (sh.wrap ||= {})[c] = on; return this; },
      clearDataValidations() { (sh.cleared ||= {})[c] = true; return this; },
    };
  }
}

const sheets = new Map();
globalThis.SpreadsheetApp = {
  getActiveSpreadsheet: () => ({
    getSheetByName: n => sheets.get(n) || null,
    insertSheet: n => { const s = new Sheet(n); sheets.set(n, s); return s; },
    getSheets: () => [...sheets.values()],
    getSpreadsheetTimeZone: () => "Asia/Seoul",
  }),
};
globalThis.Utilities = {
  formatDate: (d, tz, fmt) => {
    const p = n => String(n).padStart(2, "0");
    const s = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    return fmt.includes("HH") ? `${s} ${p(d.getHours())}:${p(d.getMinutes())}` : s;
  },
};
globalThis.ContentService = {
  MimeType: { JSON: "json" },
  createTextOutput: t => ({ setMimeType: () => t }),
};
globalThis.Logger = { log: () => {} };

/*
 * 스크립트 속성.
 *
 * 기록을 바꾸는 주소(clear·migrate·tidy)는 keyGate 가 여기서 ADMIN_KEY 를
 * 읽어 막는다. 실제 운영에서는 Apps Script 편집기의 「프로젝트 설정 →
 * 스크립트 속성」에 사람이 넣어 둔 값이다. 검사에서는 아래 열쇠를 쓴다.
 */
const 검사열쇠 = "TEST_ADMIN_KEY";
const 속성 = new Map([["ADMIN_KEY", 검사열쇠]]);
globalThis.PropertiesService = {
  getScriptProperties: () => ({
    getProperty: (k) => (속성.has(k) ? 속성.get(k) : null),
    setProperty: (k, v) => 속성.set(k, v),
    deleteProperty: (k) => 속성.delete(k),
  }),
};


/* ── 스크립트 싣기 ─────────────────────────── */
/*
 * 문제은행도 같이 읽는다. Code.js 의 시험지내기·채점하기 가 BANKS 를 쓴다.
 * Banks.js 는 기계가 만든 것이라 손으로 고치지 않는다 (tools/은행-저장소로.mjs).
 */
const banks = fs.readFileSync(new URL("../apps-script/Banks.js", import.meta.url), "utf8");
const src =
  banks + "\n" +
  fs.readFileSync(new URL("../apps-script/Code.js", import.meta.url), "utf8");
new Function(src + "\nglobalThis.__gs = {setup, doPost, doGet, sheetList, clearExams};")();
const gs = globalThis.__gs;

/* 열쇠를 붙여 부르는 꼴. 안 붙이면 keyGate 가 막는다 */
const 열쇠붙여 = (p) => Object.assign({ key: 검사열쇠 }, p);

const post = o => JSON.parse(gs.doPost({ postData: { contents: JSON.stringify(o) } }));
const get = q => JSON.parse(gs.doGet({ parameter: q || {} }));

/* ── 1. setup 을 안 눌러도 저절로 만들어지는가 ── */
console.log("[setup 을 누르지 않고 첫 요청]");
console.log("  요청 전   시트 " + sheets.size + "개");
get();
console.log("  GET 뒤    시트 " + sheets.size + "개");
console.log("  " + [...sheets.keys()].join(", "));

/* 두 번째 요청은 다시 훑지 않아야 한다 */
const before = sheets.size;
get();
console.log("  두 번째 GET 뒤 시트 " + sheets.size + "개" +
            (sheets.size === before ? " — 다시 훑지 않음" : " — 또 훑었다") + "\n");

/* ── 2. 응시 결과 세 건 (같은 회차 둘 + 다른 회차 하나) ── */
const exam = (name, method, subject, score, day) => ({
  type: "exam", name, level: "Level II", method, subject,
  total: subject === "General" ? 40 : 20,
  correct: Math.round(score * (subject === "General" ? 40 : 20) / 100),
  score, result: score >= 70 ? "합격" : "불합격",
  startedAt: `${day}T09:10:00+09:00`, finishedAt: `${day}T10:30:00+09:00`,
  durationSec: 4800, timestamp: `${day}T10:31:00+09:00`, date: day,
  questions: [{ id: 1 }], answers: { 0: 1 },
});

console.log("[응시 결과 넣기]");
for (const r of [
  exam("홍길동", "UT", "General", 88, "2026-05-20"),
  exam("김철수", "UT", "General", 65, "2026-05-20"),
  exam("박민수", "PT", "Specific", 80, "2026-06-11"),
]) console.log("  " + JSON.stringify(post(r)));

/* ── 3. sync ───────────────────────────────── */
console.log("\n[발급대장·만료예정 올리기]");
console.log("  " + JSON.stringify(post({
  type: "sync", asOf: "2026-08-26",
  certLog: [{
    key: "홍길동|Level II|UT", name: "홍길동", empNo: "2021-014", dept: "검사1팀",
    level: "Level II", method: "UT", certifiedAt: "2026-05-25", expiry: "2029-05-31",
    guessed: false, needsUT: false, utOk: false,
  }],
  expiry: [{
    key: "2026-08-26|자격|이영희|Level II|PT", asOf: "2026-08-26", kind: "자격",
    name: "이영희", empNo: "2019-003", dept: "검사2팀",
    level: "Level II", method: "PT", certifiedAt: "2023-09-10",
    expiry: "2026-09-30", daysLeft: 35, state: "warn",
  }],
})));

/* ── 4. 사람이 적은 칸을 지키는가 ───────────── */
const cert = sheets.get("E03-01 발급대장");
const ch = cert.rows[0];
cert.rows[1][ch.indexOf("발급일자")] = "2026-06-01";
cert.rows[1][ch.indexOf("수령확인")] = "홍길동";

console.log("\n[사람이 적은 칸을 지키는가]");
console.log("  사람이 적음  발급일자=2026-06-01  수령확인=홍길동");
post({
  type: "sync",
  certLog: [{
    key: "홍길동|Level II|UT", name: "홍길동", empNo: "2021-014", dept: "검사1팀",
    level: "Level II", method: "UT", certifiedAt: "2026-05-25", expiry: "2029-05-31",
    guessed: false, needsUT: false, utOk: false,
  }],
});
console.log("  다시 올린 뒤  발급일자=" + cert.rows[1][ch.indexOf("발급일자")] +
            "  수령확인=" + cert.rows[1][ch.indexOf("수령확인")] +
            "  (줄 수 " + (cert.rows.length - 1) + ")");

/* ── 5. 회차 집계 ──────────────────────────── */
console.log("\n[E02-07 채점결과]");
for (const r of get({ sheet: "E02-07 채점결과" })) {
  console.log(`  ${r["시행일자"]} ${r["등급"]} ${r["종목"]} ${r["시험"]}` +
              ` | 문항 ${r["출제문항"]} | 응시 ${r["응시인원"]} 합격 ${r["합격자"]}` +
              ` (${r["합격률"]}%) | ${r["응시자"]}`);
}

console.log("\n[시트 현황]");
for (const s of gs.sheetList()) console.log(`  ${s.name.padEnd(18)} ${s.rows}줄`);

/* ── 6. 예전 시트 옮기기 ─────────────────────── */
console.log("\n[예전 「시트1」 옮기기]");

/* 예전 스크립트가 남긴 꼴 그대로 — 머리행 없음, 아홉 칸 */
const old = new Sheet("시트1");
sheets.set("시트1", old);
[
  ["2026. 7. 23. 오후 1:01:56", "김가", "Level II", "RFT", "General", 9, "불합격", "[]", "{}"],
  ["2026. 7. 23. 오후 1:28:31", "이나", "Level II", "ECT", "General", 3, "불합격", "[]", "{}"],
  ["2026. 7. 23. 오후 1:38:07", "박다", "Level II", "ECT", "Specific", 0, "불합격", "[]", "{}"],
  ["2026. 7. 24. 오전 10:40:16", "최라", "Level II", "ECT", "General", 75, "합격", "[]", "{}"],
  ["", "", "", "", "", "", "", "", ""],
].forEach(r => old.appendRow(r));

/* 이미 응시기록에 줄이 있으면 멈춰야 한다 */
console.log("  줄이 있는 채로 : " + JSON.parse(gs.doGet({ parameter: 열쇠붙여({ do: "migrate" }) })).error);

/* 비우고 다시 */
const dest = sheets.get("응시기록");
const keepHead = dest.rows[0];
dest.rows = [keepHead];
sheets.get("E02-07 채점결과").rows = [sheets.get("E02-07 채점결과").rows[0]];

const res = JSON.parse(gs.doGet({ parameter: 열쇠붙여({ do: "migrate" }) }));
console.log("  " + res.message);

const moved = get();
console.log("\n  옮긴 줄");
for (const r of moved) {
  console.log(`    ${r.timestamp}  ${r.name}  ${r.level} ${r.method} ${r.subject}` +
              `  ${r.kind}  ${r.score}점  ${r.result}`);
}

console.log("\n  회차 집계");
for (const r of get({ sheet: "E02-07 채점결과" })) {
  console.log(`    ${r["시행일자"]}  ${r["종목"]} ${r["시험"]}  응시 ${r["응시인원"]}` +
              `  합격 ${r["합격자"]} (${r["합격률"]}%)  ${r["응시자"]}`);
}

console.log("\n  원본 「시트1」 " + old.rows.length + "줄 — 그대로 있음");

/* 요원 명부에 한 줄 — 비우기가 이걸 건드리지 않아야 한다 */
sheets.get("요원").appendRow(["홍길동", "검사1팀"]);

/* ── 7. 시험 삼아 친 기록 비우기 ─────────────── */
console.log("\n[비우기 — 뜻을 밝히기 전에는 세어만 준다]");

const dry = JSON.parse(gs.doGet({ parameter: 열쇠붙여({ do: "clear" }) }));
console.log("  " + dry.message);
console.log("  결과 : " + (dry.ok ? "★ 지워 버렸다" : "안 지웠다 (맞음)"));

const wasThere = gs.sheetList().filter(s => s.rows).map(s => `${s.name} ${s.rows}`).join(", ");
console.log("\n  비우기 전 : " + wasThere);

console.log("\n[정말 비우기 — confirm=yes]");
const done = JSON.parse(gs.doGet({ parameter: 열쇠붙여({ do: "clear", confirm: "yes" }) }));
console.log("  " + done.message);

const after = gs.sheetList().filter(s => s.rows).map(s => `${s.name} ${s.rows}`).join(", ");
console.log("\n  비운 뒤   : " + (after || "전부 비었음"));

const head = sheets.get("응시기록").rows[0] || [];
console.log("\n  응시기록 머리행 " + head.length + "칸 " + (head.length ? "남음 (맞음)" : "★ 사라졌다"));
/* 머리행 1 + 넣어 둔 1 = 2 줄이 그대로 있어야 한다 */
console.log("  요원 명부 " + sheets.get("요원").rows.length + "줄 " +
            (sheets.get("요원").rows.length === 2 ? "그대로 (맞음)" : "★ 건드렸다"));

/* ── 8. 보기 좋게 다듬기 ────────────────────── */
console.log("");
console.log("[다듬기]");

/* 값이 있어야 본문 서식도 확인된다 */
post(exam("홍길동", "UT", "General", 88, "2026-05-20"));

const tidied = JSON.parse(gs.doGet({ parameter: 열쇠붙여({ do: "tidy" }) }));
console.log("  " + tidied.message);

const ex = sheets.get("응시기록");
const exHead = ex.rows[0];

console.log("");
console.log("  응시기록 — 머리행 고정 " + ex.frozenRows + "줄 · 첫 칸 고정 " + (ex.frozenCols || 0) + "칸");
console.log("  칸 너비");
exHead.forEach((h, i) => {
  const w = ex.widths[i + 1];
  const note = ["questions", "answers"].includes(h) ? "   ← JSON. 접으면 칸이 화면을 덮는다" : "";
  console.log("    " + String(h).padEnd(14) + String(w).padStart(5) + "px" + note);
});

const wrapOff = exHead.filter((h, i) => ex.wrap[i + 1] === false);
console.log("");
console.log("  줄바꿈 끈 칸 : " + (wrapOff.join(", ") || "없음"));

const wide = exHead.map((h, i) => [h, ex.widths[i + 1]]).filter(([, w]) => w > 300);
console.log("  300px 넘는 칸 : " + (wide.length ? wide.map(([h, w]) => h + " " + w).join(", ") : "없음 (맞음)"));

const 요원 = sheets.get("요원");
console.log("  요원 첫 칸 고정 : " + (요원.frozenCols === 1 ? "예 — 옆으로 밀어도 이름이 따라온다" : "아니오"));


/* ── 9. 기록을 바꾸는 주소에 걸린 자물쇠 ───────── */
/*
 * clear·migrate·tidy 는 쌓인 기록을 지우거나 옮긴다. 주소만 알면 누구나
 * 부를 수 있어서는 안 된다 (E02 7.10.1 보존 · 7.10.4 폐기는 승인 사항).
 * 열쇠는 스크립트 속성 ADMIN_KEY 에 둔다.
 *
 * ★ 속성이 비어 있으면 잠근 채로 막아야 한다. 빈 열쇠로 열리면
 *   자물쇠가 없는 것과 같다.
 */
console.log("\n[기록을 바꾸는 주소에 걸린 자물쇠]");

/*
 * keyGate 가 막았을 때만 참.
 *
 * 「지울 줄 : 없습니다 … ?do=clear&confirm=yes&key=<ADMIN_KEY> 로 다시
 * 부르세요」 같은 안내문에도 ADMIN_KEY 라는 글자가 들어 있다. 그래서
 * 아무 데나 걸리는 식으로 보면 막힌 것으로 잘못 센다. 자물쇠가 내는
 * 두 가지 말만 본다.
 */
const 막혔나 = (p) => {
  const r = JSON.parse(gs.doGet({ parameter: p }));
  if (r.ok !== false) return false;
  const m = r.message || "";
  return m.indexOf("열쇠가 맞지 않습니다") === 0 ||
         m.indexOf("스크립트 속성 ADMIN_KEY 가 비어 있어") === 0;
};

let 샘 = 0;
for (const 짓 of ["clear", "migrate", "tidy"]) {
  const 없이 = 막혔나({ do: 짓 });
  const 틀린 = 막혔나({ do: 짓, key: "아무거나" });
  const 지움 = 막혔나({ do: 짓, confirm: "yes" });
  console.log(`  ${짓.padEnd(8)} 열쇠 없이 ${없이 ? "막힘" : "★뚫림"} · ` +
              `틀린 열쇠 ${틀린 ? "막힘" : "★뚫림"} · ` +
              `confirm=yes 만 ${지움 ? "막힘" : "★뚫림"}`);
  if (!없이 || !틀린 || !지움) 샘++;
}

/* 속성이 비어 있을 때 — 잠근 채로 막아야 한다 */
속성.delete("ADMIN_KEY");
const 빈채로 = 막혔나({ do: "clear", confirm: "yes" });
const 빈열쇠로 = 막혔나({ do: "clear", confirm: "yes", key: "" });
속성.set("ADMIN_KEY", 검사열쇠);
console.log(`  ADMIN_KEY 가 비었을 때 ${빈채로 ? "막힘" : "★뚫림"} · ` +
            `빈 열쇠로 불러도 ${빈열쇠로 ? "막힘" : "★뚫림"}`);
if (!빈채로 || !빈열쇠로) 샘++;

/* 맞는 열쇠로는 열려야 한다 */
const 열림 = JSON.parse(gs.doGet({ parameter: 열쇠붙여({ do: "clear" }) }));
const 열렸나 = (열림.message || "").indexOf("열쇠가 맞지 않습니다") !== 0;
console.log("  맞는 열쇠로는 " + (열렸나 ? "열림" : "★안 열림 — 지우지도 못한다"));
if (!열렸나) 샘++;

console.log(샘 ? `\n  ★ 새는 곳 ${샘}군데` : "\n  자물쇠 샘 없음");


/* ── 10. 손으로 적기 (write) ───────────────── */
/*
 * 관리자 화면에서 사람이 채우는 칸을 적는 길이다. 열쇠가 있어야 하고,
 * CBT 가 계산해 넣는 칸은 열쇠가 있어도 못 건드려야 한다.
 */
console.log("\n[손으로 적기]");

const 적기 = (o) => post(Object.assign({ type: "write", key: 검사열쇠 }, o));
let 샘2 = 0;
const 봄 = (말, 됐나, 바람, 까닭) => {
  const 맞나 = 됐나 === 바람;
  console.log(`  ${맞나 ? " " : "★"} ${말}${맞나 || !까닭 ? "" : "  → " + 까닭}`);
  if (!맞나) 샘2++;
};

/* 열쇠 */
봄("열쇠 없이는 못 적는다",
   post({ type: "write", sheet: "E02-02 감독", op: "append", values: { 회차: "1" } }).ok,
   false);
봄("틀린 열쇠로도 못 적는다",
   post({ type: "write", key: "엉뚱", sheet: "E02-02 감독", op: "append", values: { 회차: "1" } }).ok,
   false);

/* 응시기록은 통째로 막힌다 */
봄("응시기록은 열쇠가 있어도 못 고친다",
   적기({ sheet: "응시기록", op: "update", 행: 2, values: { score: 100 } }).ok,
   false);

/* 채점결과 — CBT 칸은 막히고 사람 칸은 열린다 */
봄("채점결과의 CBT 칸(합격률)은 못 고친다",
   적기({ sheet: "E02-07 채점결과", op: "update", 행: 2, values: { 합격률: "99%" } }).ok,
   false);

const 채점 = JSON.parse(gs.doGet({ parameter: { sheet: "E02-07 채점결과" } }));
const 첫회차 = 채점[0];
봄("readSheet 가 줄 번호(_행)를 같이 낸다", 첫회차 && 첫회차._행 >= 2, true);

const 고침1 = 적기({ sheet: "E02-07 채점결과", op: "update", 행: 첫회차._행,
                   values: { 채점장소: "본사 교육장" }, was: { 채점장소: "" } });
봄("채점결과의 사람 칸(채점장소)은 고쳐진다", 고침1.ok, true, 고침1.message || 고침1.error);

const 채점2 = JSON.parse(gs.doGet({ parameter: { sheet: "E02-07 채점결과" } }));
봄("고친 값이 실제로 들어갔다",
   채점2.find(r => r._행 === 첫회차._행).채점장소 === "본사 교육장", true);

/* 먼저 고친 사람 막기 */
봄("옛 값이 다르면 덮지 않는다",
   적기({ sheet: "E02-07 채점결과", op: "update", 행: 첫회차._행,
          values: { 채점장소: "울산" }, was: { 채점장소: "" } }).ok,
   false);
봄("옛 값이 맞으면 다시 고쳐진다",
   적기({ sheet: "E02-07 채점결과", op: "update", 행: 첫회차._행,
          values: { 채점장소: "울산" }, was: { 채점장소: "본사 교육장" } }).ok,
   true);

/* 없는 칸 */
봄("없는 칸은 거절한다",
   적기({ sheet: "E02-07 채점결과", op: "update", 행: 첫회차._행, values: { 없는칸: "x" } }).ok,
   false);

/* 줄 붙이기 — 사람이 채우는 시트 */
const 감독전 = JSON.parse(gs.doGet({ parameter: { sheet: "E02-02 감독" } })).length;
봄("감독 기록에 줄을 붙인다",
   적기({ sheet: "E02-02 감독", op: "append",
          values: { 시행일자: "2026-12-01", 회차: "2026-01", 시험장소: "본사",
                    시험감독책임자: "서영하" } }).ok,
   true);
const 감독후 = JSON.parse(gs.doGet({ parameter: { sheet: "E02-02 감독" } }));
봄("붙인 줄이 읽힌다",
   감독후.length === 감독전 + 1 && 감독후[감독후.length - 1].시험감독책임자 === "서영하",
   true);

/* 요원 명부는 통째로 열린다 */
const 요원들 = JSON.parse(gs.doGet({ parameter: { sheet: "요원" } }));
if (요원들.length) {
    const 고침2 = 적기({ sheet: "요원", op: "update", 행: 요원들[0]._행,
                     values: { eyeExamDate: "2026-12-01" },
                     was: { eyeExamDate: 요원들[0].eyeExamDate ?? "" } });
  봄("요원 명부는 아무 칸이나 고쳐진다", 고침2.ok, true, 고침2.message || 고침2.error);
}

/* 지우는 길은 없어야 한다 (E02 7.10.4) */
봄("지우는 짓(op:delete)은 없다",
   적기({ sheet: "E02-02 감독", op: "delete", 행: 2, values: { 회차: "" } }).message
     === "고쳤습니다.",
   false);

console.log(샘2 ? `\n  ★ 어긋난 곳 ${샘2}군데` : "\n  적기 어긋남 없음");


/* ── 11. 시험지 내주기 · 채점 ────────────── */
/*
 * 예전에는 은행 24벌이 GitHub Pages 에 그대로 올라가 있어 주소만 알면
 * 1,378문항이 정답째 받혔다 (E01 7.4.7). 이제 저장소가 시험 코드를 받고
 * 정답을 뗀 시험지를 내준다. 채점도 저장소가 한다.
 */
console.log("\n[시험지 내주기 · 채점]");

const 시험코드 = "TEST_EXAM_CODE";
속성.set("EXAM_CODE", 시험코드);

let 샘3 = 0;
const 봄3 = (말, 됐나, 바람, 까닭) => {
  const 맞나 = 됐나 === 바람;
  console.log(`  ${맞나 ? " " : "★"} ${말}${맞나 || !까닭 ? "" : "  → " + 까닭}`);
  if (!맞나) 샘3++;
};

const 시험지 = (키, 코드) =>
  JSON.parse(gs.doGet({ parameter: { bank: 키, code: 코드 } }));

/* 코드 */
봄3("코드 없이는 시험지를 안 준다", 시험지("Level II/Specific/VT", "").ok, false);
봄3("틀린 코드로도 안 준다", 시험지("Level II/Specific/VT", "엉뚱").ok, false);

const 받음 = 시험지("Level II/Specific/VT", 시험코드);
봄3("맞는 코드로는 준다", 받음.ok, true, 받음.message);
봄3("전문/VT 39문항이 온다", 받음.questions && 받음.questions.length === 39, true,
   받음.questions ? 받음.questions.length + "문항" : "없음");

/* ★ 정답이 실려 오면 안 된다 */
const 답실림 = (받음.questions || []).filter((q) => "answer" in q).length;
봄3("시험지에 정답이 없다", 답실림, 0, 답실림 + "문항에 answer 가 있다");

/* 물음·보기·묶음은 그대로 와야 한다 */
const 첫문항 = (받음.questions || [])[0] || {};
봄3("물음과 보기는 그대로 온다",
   !!(첫문항.question && 첫문항.options && 첫문항.options.length >= 2), true);
봄3("묶음 지문도 온다",
   (받음.questions || []).some((q) => q.groupNote), true);

/* 없는 은행 */
봄3("없는 은행은 거절한다", 시험지("Level II/Specific/없음", 시험코드).ok, false);

/*
 * 코드를 안 정해 두면 잠그지 않는다 (2026-12-02 사용자 지시).
 * 평소에는 없던 대로 쓰고, 잠그고 싶은 회차에만 정한다.
 */
속성.delete("EXAM_CODE");
봄3("코드를 안 정해 두면 그냥 받는다", 시험지("Level II/Specific/VT", "").ok, true);
속성.set("EXAM_CODE", 시험코드);
봄3("정해 두면 그때부터 코드가 있어야 한다", 시험지("Level II/Specific/VT", "").ok, false);

/* ── 채점 ── */
const 은행원본 = JSON.parse(
  fs.readFileSync(new URL("../public/data/Level II/Specific/VT.json", import.meta.url), "utf8")
);
const 스무개 = 은행원본.slice(0, 20);

/* 전부 맞게 */
const 다맞음 = post({
  type: "채점", bank: "Level II/Specific/VT",
  picks: 스무개.map((q) => ({ id: q.id, ["고른"]: q.answer })),
});
봄3("다 맞으면 100점", 다맞음.score, 100, JSON.stringify(다맞음).slice(0, 80));
봄3("다 맞으면 합격", 다맞음.result, "합격");

/* 전부 틀리게 — 정답이 아닌 자리를 고른다 */
const 다틀림 = post({
  type: "채점", bank: "Level II/Specific/VT",
  picks: 스무개.map((q) => ({ id: q.id, ["고른"]: (q.answer + 1) % q.options.length })),
});
봄3("다 틀리면 0점", 다틀림.score, 0);
봄3("다 틀리면 불합격", 다틀림.result, "불합격");

/* 과락 — 14/20 = 70% 는 합격, 13/20 = 65% 는 불합격 (E01 7.4.5) */
const 몇개만 = (맞출수) =>
  post({
    type: "채점", bank: "Level II/Specific/VT",
    picks: 스무개.map((q, i) => ({
      id: q.id,
      ["고른"]: i < 맞출수 ? q.answer : (q.answer + 1) % q.options.length,
    })),
  });
봄3("14/20 은 70점 합격", 몇개만(14).score + "/" + 몇개만(14).result, "70/합격");
봄3("13/20 은 65점 불합격", 몇개만(13).score + "/" + 몇개만(13).result, "65/불합격");

/* 안 고른 것은 틀린 것으로 센다 */
const 안품 = post({
  type: "채점", bank: "Level II/Specific/VT",
  picks: 스무개.map((q, i) => ({ id: q.id, ["고른"]: i < 10 ? q.answer : null })),
});
봄3("안 고른 문항은 틀린 것으로 센다", 안품.correct, 10);

/* 채점 뒤에는 정답을 돌려준다 — 결과지에 쓴다 */
봄3("채점 결과에 정답이 들어 있다",
   다맞음["정답"] && Object.keys(다맞음["정답"]).length === 20, true);

console.log(샘3 ? `\n  ★ 어긋난 곳 ${샘3}군데` : "\n  시험지·채점 어긋남 없음");


/* ── 12. 시험 코드 정하기 ────────────────── */
/*
 * 회차마다 시험감독책임자가 바꾼다. Apps Script 편집기를 열지 않고
 * 관리자 화면에서 한다. 관리 열쇠가 있어야 한다.
 */
console.log("\n[시험 코드 정하기]");

let 샘4 = 0;
const 봄4 = (말, 됐나, 바람, 까닭) => {
  const 맞나 = 됐나 === 바람;
  console.log(`  ${맞나 ? " " : "★"} ${말}${맞나 || !까닭 ? "" : "  → " + 까닭}`);
  if (!맞나) 샘4++;
};

const 코드정하기 = (코드, 열쇠) =>
  post({ type: "시험코드", key: 열쇠, ["코드"]: 코드 });
const 코드상태 = () => JSON.parse(gs.doGet({ parameter: { do: "시험코드" } }));

봄4("열쇠 없이는 못 정한다", post({ type: "시험코드", ["코드"]: "9999" }).ok, false);
봄4("틀린 열쇠로도 못 정한다", 코드정하기("9999", "엉뚱").ok, false);
봄4("네 글자보다 짧으면 거절한다", 코드정하기("12", 검사열쇠).ok, false);

const 정함 = 코드정하기("2612-01", 검사열쇠);
봄4("맞는 열쇠로는 정해진다", 정함.ok, true, 정함.message);
봄4("정한 코드로 시험지가 나온다",
   JSON.parse(gs.doGet({ parameter: { bank: "Level II/Specific/VT", code: "2612-01" } })).ok,
   true);
봄4("옛 코드로는 안 나온다",
   JSON.parse(gs.doGet({ parameter: { bank: "Level II/Specific/VT", code: "TEST_EXAM_CODE" } })).ok,
   false);

const 상태 = 코드상태();
봄4("정해졌는지 물을 수 있다", 상태["정해짐"], true);
봄4("코드 자체는 알려 주지 않는다",
   JSON.stringify(상태).indexOf("2612-01") < 0, true, JSON.stringify(상태));

봄4("빈 값을 주면 지운다", 코드정하기("", 검사열쇠)["정해짐"], false);
봄4("지운 뒤에는 코드 없이도 받는다",
   JSON.parse(gs.doGet({ parameter: { bank: "Level II/Specific/VT" } })).ok,
   true);

/* 뒤 검사를 위해 되돌린다 */
코드정하기("TEST_EXAM_CODE", 검사열쇠);

console.log(샘4 ? `\n  ★ 어긋난 곳 ${샘4}군데` : "\n  시험 코드 어긋남 없음");
