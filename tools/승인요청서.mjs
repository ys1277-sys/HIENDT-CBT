/*
 * 종목 NDE Level Ⅲ 승인 요청서를 뽑는다.
 *
 *   node tools/승인요청서.mjs
 *   → docs/NDE-LevelⅢ-승인요청.md
 *
 * HIE-QP-E02 6.1.2 · 6.3.1 에 따라 문항의 등록·수정은 해당 종목
 * NDE Level Ⅲ 의 승인 사항이다. 문제은행을 손댈 때마다 그 까닭을
 * 문항의 note 에 적어 두었으므로, 그것을 갈래별로 모아 낸다.
 *
 * 승인받을 것을 빠뜨리지 않으려고 도구로 만들었다. 문항을 또 손대면
 * 다시 돌려 새로 뽑는다.
 */
import fs from "node:fs";
import path from "node:path";

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

const 짧게 = (p) =>
  p.replace(/^public[\\/]data[\\/]/, "").replace(/\.json$/, "").split(path.sep).join("/")
    .replace("Level III/", "LⅢ/").replace("Level II/General/", "일반/")
    .replace("Level II/Specific/", "전문/");

const 한글 = (s) => String(s).split("\n").filter((l) => /[가-힣]/.test(l)).join(" ").trim();
const 까닭 = (s) => String(s).replace(/\d{4}-\d\d-\d\d\s*:\s*/g, "").replace(/\s+/g, " ").trim();

/* 갈래 나누기 — 한 문항이 여러 갈래에 들 수 있다 */
const 갈래 = {
  "답을 고친 문항": (n) => /답을 \d+번|정답을 \d+번/.test(n),
  "절차서 판(Rev.)을 맞춘 문항": (n) => /절차서 판을/.test(n),
  "보기를 더하거나 덜어낸 문항": (n) => /오답.*지어|보기를 넷으로|덜어냈다|보기가 다섯|보기가 2개|보기가 3개/.test(n),
  "새로 지은 문항": (n) => /새로 지은 문항이다/.test(n),
  "원본 영문 오타를 바로잡은 문항": (n) => /원본 시험지의 철자|원본 영문/.test(n),
};

const 모음 = {};
for (const k of Object.keys(갈래)) 모음[k] = [];

for (const p of banks) {
  const 이름 = 짧게(p);
  for (const q of JSON.parse(fs.readFileSync(p, "utf8"))) {
    if (!q.note) continue;
    for (const [k, 맞나] of Object.entries(갈래)) {
      if (맞나(q.note)) 모음[k].push({ 은행: 이름, q });
    }
  }
}

const 줄 = [];
const 오늘 = "2026-09-09";

줄.push("# 문제은행 수정 승인 요청 — 종목 NDE Level Ⅲ");
줄.push("");
줄.push("**작성** 기술부 · **일자** " + 오늘);
줄.push("");
줄.push("HIE-QP-E02 6.1.2 · 6.3.1 에 따라 문항의 등록·수정은 해당 종목 NDE Level Ⅲ 의");
줄.push("승인 사항입니다. 아래는 승인을 요청드리는 항목입니다.");
줄.push("");
줄.push("| 갈래 | 문항 수 |");
줄.push("|---|---:|");
for (const [k, v] of Object.entries(모음)) 줄.push("| " + k + " | " + v.length + " |");
줄.push("");
줄.push("---");
줄.push("");

/* ── 답을 고친 문항 : 하나씩 다 적는다 ── */
for (const k of ["답을 고친 문항", "절차서 판(Rev.)을 맞춘 문항"]) {
  줄.push("## " + k + " (" + 모음[k].length + "문항)");
  줄.push("");
  if (k.startsWith("답")) {
    줄.push("답이 바뀌는 수정이므로 문항마다 근거를 함께 적었습니다.");
    줄.push("");
    for (const { 은행, q } of 모음[k]) {
      줄.push("### " + 은행 + " " + q.id + "번 — 답 " + (q.answer + 1) + "번");
      줄.push("");
      줄.push("> " + 한글(q.question).slice(0, 140));
      줄.push("");
      (q.options || []).forEach((o, i) => {
        const t = 한글(o) || String(o).split("\n")[0];
        줄.push("- " + (i === q.answer ? "**" + (i + 1) + ") " + t + "**" : (i + 1) + ") " + t));
      });
      줄.push("");
      줄.push("**근거** " + 까닭(q.note));
      줄.push("");
    }
  } else {
    줄.push("지문에 적힌 절차서 판과 CBT 에 실린 절차서의 판이 달라, 지문에서 절차서를");
    줄.push("열면 다른 판이 나왔습니다. 실린 판으로 답을 확인했고 모두 그대로 맞아");
    줄.push("**답은 손대지 않았습니다.** 판 번호만 실린 것에 맞췄습니다.");
    줄.push("");
    줄.push("| 은행 | 문항 | 절차서 | 지문 | → 실린 판 |");
    줄.push("|---|---|---|---|---|");
    const 묶음 = new Map();
    for (const { 은행, q } of 모음[k]) {
      const m = q.note.match(/절차서 판을 (\S+) Rev\.(\d+) 에서 Rev\.(\d+)/);
      if (!m) continue;
      const key = 은행 + "|" + m[1] + "|" + m[2] + "|" + m[3];
      if (!묶음.has(key)) 묶음.set(key, []);
      묶음.get(key).push(q.id);
    }
    for (const [key, ids] of 묶음) {
      const [은행, 코드, a, b] = key.split("|");
      줄.push("| " + 은행 + " | " + ids.join(", ") + " | " + 코드 + " | Rev." + a + " | **Rev." + b + "** |");
    }
    줄.push("");
  }
  줄.push("---");
  줄.push("");
}

/* ── 나머지는 은행별 수만 ── */
for (const k of ["보기를 더하거나 덜어낸 문항", "새로 지은 문항", "원본 영문 오타를 바로잡은 문항"]) {
  줄.push("## " + k + " (" + 모음[k].length + "문항)");
  줄.push("");
  const 셈 = new Map();
  for (const { 은행, q } of 모음[k]) {
    if (!셈.has(은행)) 셈.set(은행, []);
    셈.get(은행).push(q.id);
  }
  줄.push("| 은행 | 문항 수 | 문항 번호 |");
  줄.push("|---|---:|---|");
  for (const [은행, ids] of [...셈.entries()].sort()) {
    const 표 = ids.length > 22 ? ids.slice(0, 22).join(", ") + " … 밖 " + (ids.length - 22) + "개" : ids.join(", ");
    줄.push("| " + 은행 + " | " + ids.length + " | " + 표 + " |");
  }
  줄.push("");
  줄.push("각 문항의 수정 까닭은 문제은행 JSON 의 `note` 에 적어 두었습니다.");
  줄.push("`node tools/문항보기.mjs \"<은행>#<번호>\"` 로 볼 수 있습니다.");
  줄.push("");
  줄.push("---");
  줄.push("");
}

줄.push("## 승인란");
줄.push("");
줄.push("| | 성명 | 자격번호 | 서명 | 일자 |");
줄.push("|---|---|---|---|---|");
줄.push("| 작성 | | | | |");
줄.push("| 검토 | | | | |");
줄.push("| 승인 (종목 NDE Level Ⅲ) | | | | |");
줄.push("");

fs.mkdirSync("docs", { recursive: true });
const 나올것 = "docs/NDE-LevelⅢ-승인요청.md";
fs.writeFileSync(나올것, 줄.join("\n"), "utf8");
console.log("냈다 : " + 나올것);
for (const [k, v] of Object.entries(모음)) console.log("  " + k.padEnd(30) + v.length + "문항");
