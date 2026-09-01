/*
 * 원본 시험지 hwp 에서 문항과 정답표를 뽑는다.
 *
 *   import { 시험지읽기 } from "./hwpexam.mjs";
 *   const { 문항, 정답 } = await 시험지읽기("…/ECTG-II(B).hwp");
 *
 * 원본은 꼴이 여러 가지라 번호에 기대면 안 된다.
 *
 *   가) 번호가 글자로 있는 것
 *       33. When conducting a visible dye penetrant test, ...
 *       (불연속의 지시가 큰 경우, ...)
 *       A. 3 to 5 foot candles   B. 10 to 20 foot candles
 *
 *   나) 번호가 한글 자동 번호라 글자로 안 들어오는 것. 첫 보기의
 *       「A.」마저 자동 번호라 빠지기도 한다
 *       95% B. 175% C. 50% D. 25%
 *
 *   다) 우리말 줄 끝에 첫 보기가 붙어 버린 것
 *       (언제 가장 쉽게 볼 수 있는가? A. Dry developers are used)
 *
 *   라) 「B.45°」처럼 마침표 뒤가 붙은 것
 *
 * 그래서 A~E 자국을 줄 어디에서나 찾고, 자국이 차례대로 늘어선
 * 줄만 보기줄로 본다. 자국 앞의 글은 물음이나 우리말로 돌린다.
 *
 * 정답표는 표로 들어 있다. 첫 줄이 1·2·3… 이고 다음 줄이 C·D·A… 인
 * 표를 찾아 번호와 글자를 짝짓는다.
 */
import { readRich } from "./hwprich.mjs";

/* 표 안까지 훑어 문단 글을 모은다 */
function 문단모으기(bs, o = []) {
  for (const b of bs || []) {
    if (b && b.t === "p") o.push(b.s == null ? "" : String(b.s));
    else if (b && b.t === "table") {
      for (const r of b.grid || []) for (const c of r || []) {
        if (c && c !== "covered") 문단모으기(c.blocks, o);
      }
    } else if (b && b.blocks) 문단모으기(b.blocks, o);
  }
  return o;
}

const 자국 = /(^|[\s(（])([A-E])[.)]\s*(?=\S)/g;

/*
 * 줄에서 보기 자국을 찾는다. 차례대로 늘어선 것만 인정한다.
 * 「ASME Sec Ⅲ. NB 5」의 Ⅲ 이나 「B31.1」의 B 는 걸리지 않는다.
 */
function 자국찾기(l) {
  const ms = [...String(l).matchAll(자국)];
  const 좋은 = [];
  for (const m of ms) {
    const c = m[2].charCodeAt(0);
    if (!좋은.length) { 좋은.push(m); continue; }
    if (c === 좋은[좋은.length - 1][2].charCodeAt(0) + 1) 좋은.push(m);
  }
  return 좋은.length >= 2 ? 좋은 : [];
}

/* 자국을 써서 줄을 「앞글」과 「보기들」로 가른다 */
function 가르기(l, ms) {
  const s = String(l);
  const 앞글 = s.slice(0, ms[0].index).trim();
  const 보기 = [];
  for (let i = 0; i < ms.length; i++) {
    const 시작 = ms[i].index + ms[i][0].length;
    const 끝 = i + 1 < ms.length ? ms[i + 1].index : s.length;
    보기.push({ 글자: ms[i][2], 글: s.slice(시작, 끝).trim() });
  }
  return { 앞글, 보기 };
}

const 영문인가 = (l) => /[A-Za-z]{4}/.test(l);
const 우리말인가 = (l) => /[가-힣]/.test(l);

/* 정답표 — 첫 줄이 숫자, 다음 줄이 A~E 인 표 */
function 정답표(blocks) {
  const 답 = new Map();
  for (const b of blocks || []) {
    if (!b || b.t !== "table") continue;
    const 칸 = (c) => (!c || c === "covered" ? "" : 문단모으기(c.blocks).join(" ").trim());
    const grid = b.grid || [];
    for (let r = 0; r + 1 < grid.length; r++) {
      const 위 = (grid[r] || []).map(칸);
      const 아래 = (grid[r + 1] || []).map(칸);
      const 숫자줄 = 위.filter(Boolean).length >= 3 && 위.filter(Boolean).every((x) => /^\d{1,3}$/.test(x));
      const 글자줄 = 아래.filter(Boolean).length >= 3 && 아래.filter(Boolean).every((x) => /^[A-Ea-e]$/.test(x));
      if (!숫자줄 || !글자줄) continue;
      for (let c = 0; c < 위.length; c++) {
        if (/^\d{1,3}$/.test(위[c]) && /^[A-Ea-e]$/.test(아래[c] || "")) {
          답.set(Number(위[c]), 아래[c].toUpperCase());
        }
      }
      r++;
    }
  }
  return 답;
}

export async function 시험지읽기(hwp) {
  const doc = await readRich(hwp);
  const 줄 = 문단모으기(doc.blocks).map((s) => s.trim()).filter(Boolean);

  const 문항 = [];
  let cur = null;
  let 보기중 = false;

  const 마감 = () => {
    if (cur && cur.보기.length >= 2) 문항.push(cur);
    cur = null;
    보기중 = false;
  };

  /* 앞글을 물음이나 우리말로 돌린다 */
  const 앞글넣기 = (t) => {
    if (!t || !cur) return;
    if (우리말인가(t)) cur.우리말 = (cur.우리말 ? cur.우리말 + " " : "") + t.replace(/^[(（]|[)）]$/g, "").trim();
    else if (영문인가(t) && !cur.보기.length) cur.영문 += " " + t.replace(/^\d{1,3}[.)]\s*/, "");
  };

  for (const l of 줄) {
    const ms = 자국찾기(l);

    if (ms.length) {
      const { 앞글, 보기 } = 가르기(l, ms);
      if (!cur) { if (!앞글) continue; cur = { 영문: "", 우리말: "", 보기: [] }; }

      /*
       * 첫 보기의 「A.」가 한글 자동 번호라 빠진 것이 많다.
       *   95% B. 175% C. 50% D. 25%
       * 자국이 B 부터 시작하고 앞글이 남아 있으면 그 앞글이 A 다.
       */
      const 기대 = String.fromCharCode(65 + cur.보기.length);
      if (앞글 && ms[0][2] === String.fromCharCode(기대.charCodeAt(0) + 1)) {
        cur.보기.push({ 글자: 기대, 글: 앞글.replace(/^\d{1,3}[.)]\s*/, "").trim() });
      } else {
        앞글넣기(앞글);
      }

      cur.보기.push(...보기);
      보기중 = true;
      continue;
    }

    if (보기중) 마감();

    if (우리말인가(l)) {
      if (cur) 앞글넣기(l);
      continue;
    }
    if (영문인가(l)) {
      const 벗김 = l.replace(/^\d{1,3}[.)]\s*/, "");
      /*
       * 우리말 줄이 이미 나왔으면 그 문항은 물음이 끝난 것이다.
       * 뒤따르는 영문은 다음 문항이지 앞 물음의 이어짐이 아니다.
       * 이걸 안 가르면 안내문이 첫 문항을 삼켜 버린다.
       */
      if (cur && !cur.보기.length && !cur.우리말) cur.영문 += " " + 벗김;
      else cur = { 영문: 벗김, 우리말: "", 보기: [] };
    }
  }
  마감();

  /* 시험 안내문(closed book …)은 문항이 아니다 */
  const 안내 = /closed book|intent of examination|ink or ball-point|composite grade/i;
  const 걸러낸 = 문항
    .map((q) => ({ ...q, 영문: q.영문.trim() }))
    .filter((q) => q.영문.length > 12 && !안내.test(q.영문));

  걸러낸.forEach((q, i) => { q.번호 = i + 1; });

  return { 문항: 걸러낸, 정답: 정답표(doc.blocks) };
}
