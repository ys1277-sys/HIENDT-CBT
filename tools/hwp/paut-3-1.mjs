/*
 * HIE-NDT-PAUT-P11 3.1 의 영문이 가리키는 규격을 바로잡는다.
 *
 *   node tools/hwp/paut-3-1.mjs          바꿀 곳만 보여 준다
 *   node tools/hwp/paut-3-1.mjs --써라   PAUT-3-1.hml 을 고친다
 *
 * 무엇이 틀렸나
 * -------------
 * 3.1 영문 : "... which complies with the requirements of ISO 9712."
 * 3.1 우리말 : "... SNT-TC-1A에 근거하여 자격부여에 관한 규정에 따라 ..."
 *
 * 한 조항 안에서 영문과 우리말이 서로 다른 규격을 가리킨다. 절차서 제
 * 2.5 적용규격이 SNT-TC-1A 이고 ISO 9712 는 한 번도 안 나온다. 같은
 * 틀로 쓴 HIE-NDT-TOFD-P11 3.1 도 "which complies with the requirements
 * of SNT-TC-1A" 다. 그러므로 영문 쪽이 틀렸다.
 *
 * 쓰는 차례
 * ---------
 *   1) FIXRT_STEP=out  fixpaut.ps1   →  P11-3-PAUT.hwp 를 PAUT-3-1.hml 로 뽑는다
 *   2) node tools/hwp/paut-3-1.mjs --써라
 *   3) FIXRT_STEP=in   fixpaut.ps1   →  고친 .hml 을 다시 .hwp 로 저장한다
 *   4) node tools/build-procedures.mjs  →  CBT 쪽 json 을 다시 만든다
 *
 * HWPML 은 한 문장을 <CHAR> 여러 조각으로 나눠 담을 수 있다. 그래서
 * 글자 그대로 한 번에 못 찾으면 조각 경계를 지운 뒤 다시 찾는다.
 */
import fs from "node:fs";
import path from "node:path";

const 쓰기 = process.argv.includes("--써라");
/* import.meta.url 은 빈칸을 %20 으로 적는다. 그대로 쓰면 경로를 못 찾는다 */
const 여기 = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname).replace(/^\//, ""));
const HML = path.join(여기, "PAUT-3-1.hml");

if (!fs.existsSync(HML)) {
  console.log("먼저 .hml 을 뽑아야 한다 : " + HML);
  console.log("  FIXRT_STEP=out 으로 tools/hwp/fixpaut.ps1 을 돌린다");
  process.exit(1);
}

let 글 = fs.readFileSync(HML, "utf8");
const 옛 = "ISO 9712";
const 새 = "SNT-TC-1A";

/* 1) 글자 그대로 있는 자리 */
let 자리 = [];
let i = -1;
while ((i = 글.indexOf(옛, i + 1)) !== -1) 자리.push(i);

console.log("PAUT-3-1.hml 에서 「" + 옛 + "」 를 찾은 자리 " + 자리.length + "곳");
for (const p of 자리) {
  console.log("  …" + 글.slice(Math.max(0, p - 110), p + 40).replace(/\s+/g, " ") + "…");
}

if (!자리.length) {
  console.log("\n글자가 조각나 있을 수 있다. <CHAR> 경계를 걷어내고 다시 찾아볼 것.");
  process.exit(1);
}
if (자리.length > 1) {
  console.log("\n두 곳 넘게 나왔다. 어느 것이 3.1 인지 눈으로 가린 뒤에 고칠 것.");
  process.exit(1);
}

if (쓰기) {
  글 = 글.replace(옛, 새);
  fs.writeFileSync(HML, 글, "utf8");
  console.log("\n고쳤다 — 「" + 옛 + "」 → 「" + 새 + "」");
  console.log("이제 FIXRT_STEP=in 으로 tools/hwp/fixpaut.ps1 을 돌린다.");
} else {
  console.log("\n보기만 했다. 고치려면 --써라");
}
