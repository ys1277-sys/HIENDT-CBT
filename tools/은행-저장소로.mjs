/*
 * 문제은행을 기록 저장소(Apps Script)로 옮긴다.
 *
 *   node tools/은행-저장소로.mjs
 *
 * 왜 옮기나
 *   지금은 은행 24벌이 GitHub Pages 에 그대로 올라가 있어, 주소만 알면
 *   로그인 없이 1,378문항이 정답째 받힌다. E01 7.4.7 이 「시건 장치가 있는
 *   보관함에 보관하여 다른 사람의 열람을 방지」하라고 한 바로 그 대상이다.
 *
 *   저장소로 옮기면
 *     - 시험 코드를 아는 사람만 시험지를 받는다
 *     - 시험지에 정답을 싣지 않는다 (채점은 저장소가 한다)
 *
 * 만드는 것
 *   apps-script/Banks.js   var BANKS = { "Level II/General/UT": [...], ... }
 *
 * 이 파일은 사람이 고치지 않는다. 은행을 고친 뒤 이것을 다시 돌린다.
 */
import fs from "node:fs";
import path from "node:path";

const 뿌리 = "public/data";
const 낼곳 = "apps-script/Banks.js";

/* 은행 파일 모으기 — procedures·images 는 뺀다 */
const 은행들 = [];
(function 걷기(d) {
  for (const f of fs.readdirSync(d).sort()) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) {
      if (f === "procedures" || f === "images") continue;
      걷기(p);
    } else if (f.endsWith(".json")) {
      은행들.push(p);
    }
  }
})(뿌리);

const 통 = {};
let 문항수 = 0;

for (const p of 은행들) {
  /* "public/data/Level II/General/UT.json" -> "Level II/General/UT" */
  const 키 = p
    .replace(/\\/g, "/")
    .replace(/^public\/data\//, "")
    .replace(/\.json$/, "");
  const 은행 = JSON.parse(fs.readFileSync(p, "utf8"));
  통[키] = 은행;
  문항수 += 은행.length;
}

/*
 * Apps Script 는 ES5 다. const·화살표·템플릿 문자열을 쓰지 않는다.
 * JSON 을 그대로 박아 넣는다 — 사람이 읽을 일이 없으니 들여쓰기도 없앤다.
 */
const 머리 = [
  "/*",
  " * 문제은행 — 기계가 만든다. 손으로 고치지 말 것.",
  " *",
  " *   node tools/은행-저장소로.mjs",
  " *",
  " * 원본은 public/data/<등급>/<구분>/<종목>.json 이다. 거기를 고친 뒤",
  " * 위 명령을 다시 돌린다.",
  " *",
  " * 이 파일에는 정답(answer)이 들어 있다. 시험지를 내보낼 때는",
  " * Code.js 의 시험지내기() 가 정답을 떼어 낸다.",
  " *",
  " * 은행 " + 은행들.length + "벌 · " + 문항수 + "문항",
  " */",
  "",
  "var BANKS = " + JSON.stringify(통) + ";",
  "",
].join("\n");

fs.writeFileSync(낼곳, 머리);

const 크기 = fs.statSync(낼곳).size;
console.log("냈다 : " + 낼곳);
console.log("  은행 " + 은행들.length + "벌 · " + 문항수 + "문항 · " +
            (크기 / 1048576).toFixed(2) + " MB");

/* 저장소가 감당할 크기인지 — Apps Script 파일 하나는 여유가 있으나 알려 둔다 */
if (크기 > 5 * 1048576) {
  console.log("  ★ 5MB 가 넘는다. 저장소가 거부할 수 있으니 나눠 담아야 한다.");
}

/* 열쇠 목록을 화면이 쓰는 이름과 맞춰 보라고 찍어 둔다 */
console.log("\n  열쇠");
Object.keys(통).forEach((k) =>
  console.log("    " + k.padEnd(28) + String(통[k].length).padStart(4) + "문항")
);
