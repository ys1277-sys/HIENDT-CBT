/*
 * 일반/ECT 은행을 원본 시험지와 한 문항씩 맞대어 본다.
 *
 *   node tools/ect-g-compare.mjs
 *
 * 원본은 「영문(한글)」이 한 줄에 붙어 있고 보기는 「A. … B. …」로
 * 이어 적혀 있다. 영문만 떼어 은행의 영문과 견준다.
 *
 * 번호로 짝지으면 안 된다 — 원본 번호와 은행 id 가 어긋난 데가 있다.
 * 영문 앞머리로 짝짓는다.
 */
import fs from "node:fs";
import { readRich } from "./hwprich.mjs";

const HWP = "D:/Visual Studio Code/원본자료/Level II 문제/Genernal(40문항)/ECTG-II(B).hwp";
const BANK = "public/data/Level II/General/ECT.json";

function flat(bs, o = []) {
  for (const b of bs || []) {
    if (b && b.t === "p") o.push(b.s == null ? "" : String(b.s));
    else if (b && b.t === "table") {
      for (const r of b.grid || []) for (const c of r || []) {
        if (c && c !== "covered") flat(c.blocks, o);
      }
    } else if (b && b.blocks) flat(b.blocks, o);
  }
  return o;
}

/* 영문만 남긴다 — 괄호 안 한글과 한글 줄을 걷어낸다 */
const enOnly = (s) =>
  String(s).replace(/\([^)]*[가-힣][^)]*\)/g, " ").replace(/[가-힣]/g, " ")
    .replace(/\s+/g, " ").trim();

/* 견주기 쉽게 — 소문자, 낱말만 */
const key = (s) => enOnly(s).toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

const doc = await readRich(HWP);
const lines = flat(doc.blocks).map((s) => s.trim()).filter(Boolean);

/* 원본 문항 — 영문으로 시작하고 물음표나 콜론으로 끝나는 줄 */
const src = [];
for (const l of lines) {
  const e = enOnly(l);
  if (e.length < 25) continue;
  if (!/^[A-Z]/.test(e)) continue;
  if (/^(A\.|B\.|C\.|D\.|E\.)/.test(e)) continue;
  src.push({ raw: l, en: e, k: key(l) });
}

const bank = JSON.parse(fs.readFileSync(BANK, "utf8"));

let matched = 0;
const notFound = [];
const differ = [];

for (const q of bank) {
  const qEn = String(q.question).split("\n")[0].trim();
  const qk = key(qEn);
  if (!qk) continue;

  /* 앞 8낱말이 같은 것을 찾는다 */
  const head = qk.split(" ").slice(0, 8).join(" ");
  const hit = src.find((s) => s.k.startsWith(head) || qk.startsWith(s.k.split(" ").slice(0, 8).join(" ")));

  if (!hit) { notFound.push(q); continue; }
  matched++;
  if (hit.k !== qk) differ.push({ q, src: hit });
}

console.log("은행 " + bank.length + "문항 · 원본에서 찾은 것 " + matched + "개 · 못 찾은 것 " + notFound.length + "개\n");

if (differ.length) {
  console.log("════ 영문이 원본과 다른 곳 " + differ.length + "건 ════");
  for (const d of differ) {
    console.log("\n  [" + d.q.id + "]");
    console.log("   원본 : " + d.src.en.slice(0, 150));
    console.log("   은행 : " + enOnly(String(d.q.question).split("\n")[0]).slice(0, 150));
  }
}

console.log("\n════ 원본에 없는 문항 (새로 지은 것) " + notFound.length + "개 ════");
console.log("  " + notFound.map((q) => q.id).join(" "));
