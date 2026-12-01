/*
 * 은행 하나를 한눈에 훑도록 간결하게 찍는다.
 *
 *   node tools/훑기.mjs "Level II/General/VT"
 *   node tools/훑기.mjs "Level II/General/VT" 1 30      문항 골라서
 *   node tools/훑기.mjs "Level II/General/VT" --절차서   절차서를 부르는 문항만
 *   node tools/훑기.mjs "Level II/General/VT" --나머지   절차서를 안 부르는 문항만
 *
 * 문항을 하나하나 풀어 보려고 만든 것이다. 영문만 찍고, 우리말은 물음에만
 * 붙인다. 그림이 있으면 파일 이름을 적어 따로 열어 볼 수 있게 한다.
 */
import fs from "node:fs";

const 은행 = process.argv[2];
const 수 = process.argv.slice(3).filter((a) => /^\d+$/.test(a)).map(Number);
const [부터 = 0, 까지 = 99999] = 수;
const 절차서만 = process.argv.includes("--절차서");
const 나머지만 = process.argv.includes("--나머지");

if (!은행) {
  console.log('은행을 적는다 : node tools/훑기.mjs "Level II/General/VT"');
  process.exit(0);
}

const 경로 = "public/data/" + 은행 + ".json";
if (!fs.existsSync(경로)) { console.log("그런 은행이 없다 : " + 경로); process.exit(1); }

const 영 = (s) => String(s).split("\n").filter((l) => !/[가-힣]/.test(l)).join(" ").trim();
const 한 = (s) => String(s).split("\n").filter((l) => /[가-힣]/.test(l)).join(" ").trim();
const 절차서든 = (q) =>
  /HIE-(NDT-[A-Z]+-P11|QP-E01)/.test([q.question, q.groupNote || "", ...(q.options || [])].join(" "));

const list = JSON.parse(fs.readFileSync(경로, "utf8")).flat(Infinity);
let n = 0;
for (const q of list) {
  if (q.id < 부터 || q.id > 까지) continue;
  if (절차서만 && !절차서든(q)) continue;
  if (나머지만 && 절차서든(q)) continue;
  n++;

  const 답 = Array.isArray(q.answer) ? q.answer.map((x) => x + 1).join("·") : q.answer + 1;
  console.log(
    "\n[" + String(q.id).padStart(3) + "] 답" + 답 +
    (q.image ? "  〈그림 " + q.image + "〉" : "") +
    (q.groupNote ? "  〈묶음〉" : ""));
  console.log("  " + 영(q.question).slice(0, 190));
  const k = 한(q.question);
  if (k) console.log("  " + k.slice(0, 150));
  (q.options || []).forEach((o, i) => {
    const 표 = i === q.answer || (Array.isArray(q.answer) && q.answer.includes(i)) ? "▶" : " ";
    console.log("   " + 표 + (i + 1) + ") " + (영(o) || 한(o)).slice(0, 130));
  });
}
console.log("\n── " + 은행 + "  " + n + "문항" +
  (절차서만 ? " (절차서를 부르는 것만)" : 나머지만 ? " (절차서를 안 부르는 것만)" : ""));
