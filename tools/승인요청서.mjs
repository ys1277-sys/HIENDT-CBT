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

/*
 * 갈래 나누기 — 한 문항이 여러 갈래에 들 수 있다.
 *
 * 2026-12-01 : 갈래가 다섯뿐이라 2026-11-30 에 절차서를 새 판으로 갈며
 * 손댄 문항이 통째로 빠져 있었다 (72문항). 승인 문서에서 빠지면 승인을
 * 안 받은 수정이 된다. 갈래를 늘리고, 어느 갈래에도 안 드는 것은
 * 「그 밖에 손댄 문항」으로 반드시 끌어오게 했다. ★ 갈래를 더할 때도
 * 마지막 그물은 그대로 둘 것 — 빠지는 문항이 0 이어야 한다.
 */
const 갈래 = {
  /*
   * 2026-12-02 : 「답을 1번으로」처럼 보기 번호를 바꾼 것만 잡고 있었다.
   * 보기 번호는 그대로인데 그 보기의 값을 바로잡는 일도 있다 —
   * 전문/VT 1 의 조도가 1000Lx 에서 1,076 lx 로 바뀐 것이 그렇다.
   * 응시자가 고르는 답이 달라지므로 똑같이 승인 사항이다.
   */
  "답을 고친 문항": (n) =>
    /답을 \d+번|정답을 \d+번|답지.*바로잡|은행이 맞고 원본|답이 바뀌었다|정답 보기를 .{0,30}바로잡/.test(n),
  "절차서 판(Rev.)을 맞춘 문항": (n) => /절차서 판을/.test(n),
  "절차서가 새 판으로 바뀌어 묻는 조항을 갈아낸 문항": (n) =>
    /절차서가 .{0,80}(바뀌|갈았|갈아)/.test(n),
  "CBT 에 없는 절차서를 부르던 것을 우리 절차서로 옮긴 문항": (n) =>
    /CBT 에 없는 절차서|절차서를 열 수 없었다/.test(n),
  "복수정답을 조합형 단일정답으로 바꾼 문항": (n) => /조합형/.test(n),
  "원본에서 빠졌거나 깨졌던 보기를 되살린 문항": (n) => /되살렸다|되돌렸다/.test(n),
  "보기를 더하거나 덜어낸 문항": (n) => /오답.*지어|보기를 넷으로|덜어냈다|보기가 다섯|보기가 2개|보기가 3개/.test(n),
  "새로 지은 문항": (n) => /새로 지은 문항이다/.test(n),
  "원본 영문 오타를 바로잡은 문항": (n) => /원본 시험지의 철자|원본 영문|오타/.test(n),
  "원본 시험지가 잘못 적어 둔 것을 바로잡은 문항": (n) =>
    /원본 시험지가 .{0,30}잘못|원본 .{0,10}가 틀|글자까지 같다/.test(n),
  "답을 그대로 두고 근거만 확인한 문항": (n) => /유지\.|유지 |절차서로 확정했다|은행이 맞다/.test(n),
};

const 모음 = {};
for (const k of Object.keys(갈래)) 모음[k] = [];
모음["그 밖에 손댄 문항"] = [];

for (const p of banks) {
  const 이름 = 짧게(p);
  for (const q of JSON.parse(fs.readFileSync(p, "utf8")).flat(Infinity)) {
    if (!q.note) continue;
    let 들었나 = false;
    for (const [k, 맞나] of Object.entries(갈래)) {
      if (맞나(q.note)) { 모음[k].push({ 은행: 이름, q }); 들었나 = true; }
    }
    /* 마지막 그물 — 여기서 새면 승인 못 받은 수정이 남는다 */
    if (!들었나) 모음["그 밖에 손댄 문항"].push({ 은행: 이름, q });
  }
}

const 줄 = [];
/* 날짜를 박아 두면 다시 뽑아도 옛 날짜가 남는다. 오늘로 적되,
   따로 적고 싶으면 node tools/승인요청서.mjs 2026-12-01 처럼 준다. */
const 오늘 = process.argv[2] && /^\d{4}-\d\d-\d\d$/.test(process.argv[2])
  ? process.argv[2]
  : new Date().toISOString().slice(0, 10);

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

/* ── 나머지는 은행별 수만 ──
   갈래를 이름으로 적어 두면 갈래를 더할 때 빠뜨린다. 위에서 이미
   적은 둘만 빼고 나머지를 전부 돈다. */
const 이미 = new Set(["답을 고친 문항", "절차서 판(Rev.)을 맞춘 문항"]);
for (const k of Object.keys(모음)) {
  if (이미.has(k)) continue;
  if (!모음[k].length) continue;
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
    /* 승인 문서라 줄이면 안 된다. 번호를 하나도 빠뜨리지 않고 다 적는다.
       예전에는 22개까지만 적고 「… 밖 N개」로 접어 26문항이 안 보였다. */
    const 표 = ids.join(", ");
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
