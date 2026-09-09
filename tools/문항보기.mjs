/*
 * 문항 하나를 통째로 — 묶음 지문·그림·비고까지 — 찍어 본다.
 *
 *   node tools/문항보기.mjs "Level II/Specific/RT#18" "Level III/UT#100"
 *   node tools/문항보기.mjs "Level II/Specific/RT" 18 36
 *
 * ★ 이 도구를 만든 까닭
 *   전에 쓰던 임시 도구가 question·options·answer 만 찍었다. 그래서
 *   전문/RT 18·36 을 보고 「그림을 묻는데 그림이 없다」고 잘못 적어 두었다.
 *   실은 groupNote 에 지문이 들어 있어 그림이 필요 없는 문항이었다.
 *   문항을 판단할 때는 늘 groupNote·image 까지 함께 봐야 한다.
 */
import fs from "node:fs";

const 인자 = process.argv.slice(2);
if (!인자.length) {
  console.error('쓰기 : node tools/문항보기.mjs "Level II/Specific/RT#18" …');
  console.error('       node tools/문항보기.mjs "Level II/Specific/RT" 18 36');
  process.exit(1);
}

/* 「은행#번호」 또는 「은행 번호 번호 …」 둘 다 받는다 */
const 볼것 = [];
let 마지막은행 = null;
for (const a of 인자) {
  if (a.includes("#")) {
    const [은행, id] = a.split("#");
    마지막은행 = 은행;
    볼것.push([은행, Number(id)]);
  } else if (/^\d+$/.test(a)) {
    if (!마지막은행) { console.error("번호 앞에 은행을 먼저 적어라"); process.exit(1); }
    볼것.push([마지막은행, Number(a)]);
  } else {
    마지막은행 = a;
  }
}

const 갈래 = (s) => String(s).split("\n").map((l) => l.trim()).filter(Boolean);

for (const [은행, id] of 볼것) {
  const p = "public/data/" + 은행 + ".json";
  if (!fs.existsSync(p)) { console.log("── " + 은행 + " 은행이 없다\n"); continue; }
  const list = JSON.parse(fs.readFileSync(p, "utf8"));
  const q = list.find((x) => x.id === id);
  if (!q) { console.log("── " + 은행 + " " + id + "번이 없다\n"); continue; }

  console.log("══════ " + 은행 + "  " + id + "번 ══════");
  console.log("  답 " + q.answer + " (보기 " + (q.answer + 1) + "번)" +
    (q.image ? "   그림 : " + q.image : "   그림 : 없음"));

  if (q.groupNote) {
    console.log("\n  【묶음 지문】  이 지문을 함께 쓰는 문항 : " +
      list.filter((x) => x.groupNote === q.groupNote).map((x) => x.id).join(", "));
    for (const l of 갈래(q.groupNote)) console.log("    " + l);
  }

  console.log("\n  【물음】");
  for (const l of 갈래(q.question)) console.log("    " + l);

  console.log("\n  【보기】");
  (q.options || []).forEach((o, i) => {
    const 줄 = 갈래(o);
    console.log("    " + (i === q.answer ? "▶" : " ") + (i + 1) + ") " + (줄[0] || ""));
    for (const l of 줄.slice(1)) console.log("        " + l);
  });

  if (q.note) {
    console.log("\n  【비고】");
    console.log("    " + q.note.replace(/(.{76})/g, "$1\n    "));
  }
  console.log("");
}
