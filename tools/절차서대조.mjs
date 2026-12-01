/*
 * 절차서를 근거로 하는 문항을 절차서 본문과 나란히 놓고 본다.
 *
 *   node tools/절차서대조.mjs MT            문항만 추려 찍는다
 *   node tools/절차서대조.mjs MT --절차서    그 절차서 본문을 글로 찍는다
 *   node tools/절차서대조.mjs MT --찾기 요크  절차서에서 낱말이 든 줄만 찍는다
 *
 * 사람이 읽고 가리라고 만든 것이다. 기계로 맞다 틀리다를 내지 않는다.
 * 절차서 값과 보기 값이 같은지는 눈으로 봐야 한다 — 같은 값을 다른
 * 말로 적은 것(「최소 100 mm」 ↔ 「100~150 mm」)이 많아서다.
 */
import fs from "node:fs";
import path from "node:path";

const 과목 = (process.argv[2] || "").toUpperCase();
const 절차서보기 = process.argv.includes("--절차서");
const 찾기 = process.argv.includes("--찾기")
  ? process.argv[process.argv.indexOf("--찾기") + 1]
  : null;

if (!과목) {
  console.log("과목을 적는다 : MT PT RT UT VT ET RFT PAUT TOFD E01");
  process.exit(0);
}

/* 과목 → 절차서 파일 */
const 코드 = 과목 === "E01" ? "HIE-QP-E01"
  : 과목 === "ECT" ? "HIE-NDT-ET-P11"
  : "HIE-NDT-" + 과목 + "-P11";
const 절차서 = "public/data/procedures/" + 코드 + ".json";

/* 절차서 본문을 글줄로 편다 */
function 글줄(파일) {
  const out = [];
  (function walk(n) {
    if (typeof n === "string") { if (n.trim()) out.push(n.trim()); }
    else if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === "object") Object.values(n).forEach(walk);
  })(JSON.parse(fs.readFileSync(파일, "utf8")));
  /* "p" "h" "img" 같은 꼬리표와 그림 이름은 걷어낸다 */
  return out.filter((l) => !/^(p|h|img|table|covered|x)$/.test(l) && !/\.(png|jpg|gif)$/i.test(l));
}

if (절차서보기 || 찾기) {
  if (!fs.existsSync(절차서)) { console.log("그런 절차서가 없다 : " + 절차서); process.exit(1); }
  const 줄 = 글줄(절차서);
  const 볼것 = 찾기 ? 줄.filter((l) => l.includes(찾기)) : 줄;
  console.log("══ " + 코드 + (찾기 ? "  「" + 찾기 + "」 든 줄 " + 볼것.length + "개" : "  " + 줄.length + "줄") + " ══\n");
  볼것.forEach((l) => console.log(l));
  process.exit(0);
}

/* 그 절차서를 근거로 하는 문항을 추린다 */
const R = "public/data";
const 짧게 = (d) => d.replace("Level II/General", "일반").replace("Level II/Specific", "전문").replace("Level III", "LⅢ");
let n = 0;
for (const d of ["Level II/General", "Level II/Specific", "Level III"]) {
  for (const f of fs.readdirSync(path.join(R, d)).filter((x) => x.endsWith(".json"))) {
    const 이름 = 짧게(d) + "/" + f.replace(".json", "");
    for (const q of JSON.parse(fs.readFileSync(path.join(R, d, f), "utf8")).flat(Infinity)) {
      const t = [q.question, q.groupNote || "", ...(q.options || [])].join(" ");
      if (!t.includes(코드)) continue;
      n++;
      console.log("\n━━ " + 이름 + " " + q.id + "번   답 " + (Array.isArray(q.answer) ? q.answer.map((x) => x + 1).join("·") : q.answer + 1) + "번");
      console.log(q.question.split("\n").map((l) => "   " + l).join("\n"));
      (q.options || []).forEach((o, i) => {
        const 표 = i === q.answer ? "▶" : " ";
        console.log("   " + 표 + (i + 1) + ") " + String(o).replace(/\n/g, "   │   "));
      });
      if (q.note) console.log("   〔메모〕 " + q.note.replace(/\s+/g, " ").slice(0, 150));
    }
  }
}
console.log("\n" + 코드 + " 를 근거로 하는 문항 " + n + "개");
