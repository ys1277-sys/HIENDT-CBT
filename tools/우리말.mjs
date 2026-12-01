/*
 * 은행 하나의 우리말만 뽑아 읽기 좋게 늘어놓는다.
 *
 *   node tools/우리말.mjs "Level II/General/ECT"
 *   node tools/우리말.mjs "Level II/General/ECT" 20 40      문항 골라서
 *
 * 영문 줄은 뜻을 견주려고 물음에만 함께 보인다.
 */
import fs from "node:fs";

const 은행 = process.argv[2];
const 부터 = Number(process.argv[3] || 0);
const 까지 = Number(process.argv[4] || 9999);

/* 은행을 안 적으면 무엇을 적을 수 있는지 보여 주고 끝낸다.
   예전에는 public/data/undefined.json 을 열다가 죽었다. */
if (!은행) {
  console.log("은행을 하나 골라 적는다.\n\n  node tools/우리말.mjs \"Level II/General/ECT\"\n");
  for (const d of ["Level II/General", "Level II/Specific", "Level III"]) {
    for (const f of fs.readdirSync("public/data/" + d).filter((x) => x.endsWith(".json")))
      console.log("  " + d + "/" + f.replace(".json", ""));
  }
  process.exit(0);
}

const 경로 = "public/data/" + 은행 + ".json";
if (!fs.existsSync(경로)) {
  console.log("그런 은행이 없다 : " + 경로);
  process.exit(1);
}

const list = JSON.parse(fs.readFileSync(경로, "utf8")).flat(Infinity);
const 한 = (s) => String(s).split("\n").filter((l) => /[가-힣]/.test(l)).join(" ");
const 영 = (s) => String(s).split("\n").filter((l) => !/[가-힣]/.test(l)).join(" ");

for (const q of list) {
  if (q.id < 부터 || q.id > 까지) continue;
  const 답 = q.answer;
  console.log("[" + String(q.id).padStart(3) + "] " + 영(q.question).slice(0, 96));
  console.log("      " + 한(q.question));
  (q.options || []).forEach((o, i) => {
    console.log("      " + (i === 답 ? "▶" : " ") + (i + 1) + ") " + 한(o) +
      (한(o) ? "" : "  《우리말 없음》 " + 영(o).slice(0, 50)));
  });
  console.log("");
}
console.log("── " + 은행 + "  " + list.length + "문항");
