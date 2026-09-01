/*
 * 절차서에서 낱말을 찾아 앞뒤를 보여 준다.
 *
 *   node tools/절차서찾기.mjs ET 충진율
 *   node tools/절차서찾기.mjs ET "fill factor" 예열
 *
 * 절차서 문항의 답이 맞는지 절차서 본문에서 곧바로 확인하려는 것이다.
 * 코드는 ET·MT·PT·RT·UT·VT·PAUT·TOFD·E01 처럼 짧게 적어도 된다.
 */
import fs from "node:fs";
import path from "node:path";

const [, , 어느것, ...말들] = process.argv;
if (!어느것 || !말들.length) {
  console.error("쓰임 : node tools/절차서찾기.mjs <절차서> <찾을 말> [찾을 말 …]");
  process.exit(1);
}

const 방 = "public/data/procedures";
const 파일 = fs.readdirSync(방).filter((f) => f.endsWith(".json") && f !== "index.json");
const 고른것 = 파일.filter((f) => f.toUpperCase().includes(어느것.toUpperCase()));
if (!고른것.length) {
  console.error("그런 절차서가 없다. 있는 것 : " + 파일.map((f) => f.replace(".json", "")).join(", "));
  process.exit(1);
}

/* 블록을 줄로 편다. 표는 칸을 「│」로 잇는다 */
function 줄펴기(bs, o = []) {
  for (const b of bs || []) {
    if (!b) continue;
    if (b.t === "table") {
      for (const r of b.grid || []) {
        const 칸 = (r || []).map((c) => {
          if (!c || c === "covered") return "";
          if (typeof c === "string") return c;
          return 줄펴기(c.blocks || [], []).join(" ");
        });
        o.push(칸.filter(Boolean).join(" │ "));
      }
    } else if (b.s != null) o.push(String(b.s));
    else if (b.blocks) 줄펴기(b.blocks, o);
  }
  return o;
}

for (const f of 고른것) {
  const j = JSON.parse(fs.readFileSync(path.join(방, f), "utf8"));
  const 줄 = 줄펴기(j.blocks).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);

  console.log("\n════ " + f.replace(".json", "") + "  " + (j.titleKo || j.title) + " " + (j.rev || "") + " ════");
  for (const 말 of 말들) {
    const 걸린것 = 줄.filter((l) => l.toLowerCase().includes(말.toLowerCase()));
    console.log("\n  ── 「" + 말 + "」  " + 걸린것.length + "줄 ──");
    for (const l of 걸린것.slice(0, 6)) console.log("     " + l.slice(0, 150));
    if (걸린것.length > 6) console.log("     … " + (걸린것.length - 6) + "줄 더");
  }
}
