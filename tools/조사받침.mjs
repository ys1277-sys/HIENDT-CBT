/*
 * 받침에 따라 갈리는 조사가 어긋난 곳을 찾는다.
 *
 *   node tools/조사받침.mjs [은행경로일부]
 *   node tools/조사받침.mjs --써라        고친다
 *
 * 우리말 조사는 앞말의 받침에 따라 꼴이 갈린다.
 *
 *   받침 있음   이 은 을 과 으로
 *   받침 없음   가 는 를 와 로
 *
 * 옮기다가 앞말을 바꾸면(현상액→현상제) 조사가 그대로 남아 어긋난다.
 *
 * ★ 헛잡이를 막는 세 가지
 *   1) 어간이 두 글자 이상일 때만 본다. 「증가·산란·효과·초과·참고」처럼
 *      조사와 꼴이 같은 끝소리를 가진 두 글자 낱말이 아주 많다.
 *   2) 조사 뒤에 말이 더 있어야 한다. 줄 끝에 온 것은 보기의 마지막
 *      낱말이지 조사가 아니다.
 *   3) 어간이 용언(받-, 있-, 녹-)이면 「는」은 어미이지 조사가 아니다.
 *      어간 끝이 받침 있는 한 글자인 경우가 여기 걸리므로 1) 로 걸러진다.
 *
 * ㄹ 받침은 「로/으로」에서 받침 없는 것과 같이 다룬다(강철로, 물로).
 */
import fs from "node:fs";
import path from "node:path";

const 쓰기 = process.argv.includes("--써라");
const 찾을것 = process.argv.slice(2).filter((a) => !a.startsWith("--"))[0] || "";

function 받침(글자) {
  const c = 글자.charCodeAt(0);
  if (c < 0xac00 || c > 0xd7a3) return null;
  return (c - 0xac00) % 28;
}

/* [받침있을때, 받침없을때] */
const 짝 = [
  ["이", "가"], ["은", "는"], ["을", "를"], ["과", "와"],
  ["으로", "로"], ["으로써", "로써"], ["으로서", "로서"],
];

/*
 * 조사 꼴이지만 낱말의 끝인 것. 어간 통째로·끝 두 글자·끝 한 글자로 견준다.
 * 「투과」의 「과」, 「가까이」의 「이」, 「합격인가」의 「가」 같은 것들이다.
 */
const 낱말 = new Set([
  "여과", "투과", "통과", "경과", "결과", "효과", "초과", "성과", "학과", "공과",
  "참고", "권고", "보고", "예고", "신고", "경고", "응고", "창고", "재고",
  "증가", "추가", "첨가", "평가", "인가", "허가", "감가", "단가", "물가", "등가",
  "차이", "사이", "길이", "높이", "깊이", "넓이", "종이", "가까이", "빨리", "많이",
  "산란", "혼란", "교란", "반란",
  "새로", "따로", "서로", "대로", "정도로", "별도로", "자료", "재료", "원료", "연료",
  /*
   * 「-이」로 끝나는 외래어. 절차서에 많다. 어간 끝 두 글자로 걸러진다.
   *   디스플레이 · 스프레이 · 오버레이 · 맨웨이 · 어레이 · 릴레이
   */
  "레이", "웨이", "에이", "케이", "베이", "메이", "데이", "세이", "제이",
  /*
   * 「은」이 조사가 아니라 낱말인 것.
   *   브롬화은(silver bromide) — 「은」은 銀이다. 「브롬화는」으로
   *   고쳐서는 안 된다. 실제로 한 번 잘못 고쳤다가 되돌렸다.
   */
  "화은", "질산은", "화银",
]);

/*
 * 용언 어간 — 뒤에 붙는 「-은/-는」은 조사가 아니라 관형사형 어미다.
 * 어간 끝 한 글자로 본다. 「관계없는·다듬는·갇혀있는·결정짓는」이 여기 걸린다.
 */
const 용언끝 = new Set(
  ("있 없 하 되 받 갖 맞 짓 듬 남 넘 녹 닮 담 묻 붙 삼 심 씻 얻 잇 잡 접 좁 찍 흩 " +
   "넣 놓 뚫 뽑 싣 앉 얹 옮 읽 잃 찾 캐 깎 겪 굽 긋 끊 끌 낫 눕 덮 돕 듣 들 막 먹 " +
   "밀 박 밟 벗 볶 빚 빨 썰 쏟 쓸 안 엮 울 웃 입 젓 죽 쥐 찌 치 팔 풀 피 흐 흘 감 " +
   "걷 결 깔 꺾 놀 닦 달 돌 떨 뜯 말 맡 몰 묶 뻗 살 섞 솟 쌓 쓰 앓 엎 열 오 일 잠 " +
   "졸 쫓 차 타 털 튀 오 가 서 나 사 지 대 내 보 주").split(" ")
);

/* 「-ㄴ가/-는가」 물음 어미 — 조사 「가」가 아니다 */
const 물음어미 = /(인|는|은|던|런)$/;

const banks = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json") && /Level/.test(p)) banks.push(p);
  }
})("public/data");
banks.sort();

let 모두 = 0;
for (const p of banks) {
  const 이름 = p.replace(/^public[\/]data[\/]/, "").replace(/\.json$/, "").split(path.sep).join("/");
  if (찾을것 && !이름.includes(찾을것)) continue;
  const list = JSON.parse(fs.readFileSync(p, "utf8"));

  const 탈 = [];
  let 바뀜 = false;

  const 훑기 = (s, 자리, id) => {
    if (typeof s !== "string") return s;
    return s.split("\n").map((줄) => {
      let 결과 = 줄;
      for (const [있, 없] of 짝) {
        for (const [현재, 바를] of [[있, 없], [없, 있]]) {
          /* 어간(한글 2자 이상) + 조사 + 공백 + 뒷말 */
          const re = new RegExp("([가-힣]{2,})" + 현재 + "(?=[ ,][^ ])", "g");
          결과 = 결과.replace(re, (m, 어간) => {
            const 끝 = 어간[어간.length - 1];
            const 받 = 받침(끝);
            if (받 == null) return m;
            if (낱말.has(어간 + 현재) || 낱말.has(어간.slice(-2) + 현재) ||
                낱말.has(끝 + 현재)) return m;
            /* 관형사형 어미 「-은/-는」은 조사가 아니다 */
            if ((현재 === "은" || 현재 === "는") && 용언끝.has(끝)) return m;
            /* 「-ㄴ가」 물음 어미 */
            if (현재 === "가" && 물음어미.test(어간)) return m;
            const ㄹ무리 = 현재.endsWith("로") || 현재.endsWith("로써") || 현재.endsWith("로서");
            const 있어야 = ㄹ무리 ? 받 !== 0 && 받 !== 8 : 받 !== 0;
            if (있어야 === (현재 === 있)) return m;              /* 맞다 */
            탈.push({ id, 자리, 앞: 어간 + 현재, 뒤: 어간 + 바를, 글: 줄.trim().slice(0, 66) });
            바뀜 = true;
            return 어간 + 바를;
          });
        }
      }
      return 결과;
    }).join("\n");
  };

  for (const q of list) {
    if (q.groupNote) {
      const 새지문 = 훑기(q.groupNote, "지문", q.id);
      if (쓰기) q.groupNote = 새지문;
    }
    const 새물음 = 훑기(q.question, "물음", q.id);
    if (쓰기) q.question = 새물음;
    if (q.options) {
      const 새보기 = q.options.map((o, i) => 훑기(o, "보기" + (i + 1), q.id));
      if (쓰기) q.options = 새보기;
    }
  }

  if (!탈.length) continue;
  모두 += 탈.length;
  console.log("\n══ " + 이름 + "  " + 탈.length + "곳 ══");
  for (const t of 탈) {
    console.log("  [" + String(t.id).padStart(3) + "] " + t.자리.padEnd(5) +
      " 「" + t.앞 + "」→「" + t.뒤 + "」\n        " + t.글);
  }
  if (쓰기 && 바뀜) fs.writeFileSync(p, JSON.stringify(list, null, 2) + "\n", "utf8");
}

/*
 * ── 절차서 ─────────────────────────────────────────
 * 응시자가 시험 중에 열어 보는 글이다. 은행과 같은 {t, s} 짜임이다.
 */
const 절차서터 = "public/data/procedures";
if (!찾을것 && fs.existsSync(절차서터)) {
  for (const f of fs.readdirSync(절차서터).filter((x) => x.endsWith(".json") && x !== "index.json").sort()) {
    const P = path.join(절차서터, f);
    const j = JSON.parse(fs.readFileSync(P, "utf8"));
    const 탈 = [];
    let 바뀜 = false;

    const 훑기 = (원) => {
      if (typeof 원 !== "string") return 원;
      return 원.split("\n").map((줄) => {
        let 결과 = 줄;
        for (const [있, 없] of 짝) {
          for (const [현재, 바를] of [[있, 없], [없, 있]]) {
            const re = new RegExp("([가-힣]{2,})" + 현재 + "(?=[ ,][^ ])", "g");
            결과 = 결과.replace(re, (m, 어간) => {
              const 끝 = 어간[어간.length - 1];
              const 받 = 받침(끝);
              if (받 == null) return m;
              if (낱말.has(어간 + 현재) || 낱말.has(어간.slice(-2) + 현재) || 낱말.has(끝 + 현재)) return m;
              if ((현재 === "은" || 현재 === "는") && 용언끝.has(끝)) return m;
              if (현재 === "가" && 물음어미.test(어간)) return m;
              const ㄹ무리 = 현재.endsWith("로") || 현재.endsWith("로써") || 현재.endsWith("로서");
              const 있어야 = ㄹ무리 ? 받 !== 0 && 받 !== 8 : 받 !== 0;
              if (있어야 === (현재 === 있)) return m;
              탈.push({ 앞: 어간 + 현재, 뒤: 어간 + 바를, 글: 줄.trim().slice(0, 66) });
              바뀜 = true;
              return 어간 + 바를;
            });
          }
        }
        return 결과;
      }).join("\n");
    };

    (function 걷기(v) {
      if (Array.isArray(v)) { for (const x of v) 걷기(x); return; }
      if (!v || typeof v !== "object") return;
      for (const [k, x] of Object.entries(v)) {
        if (k === "s" && typeof x === "string") v[k] = 훑기(x);
        else if (x && typeof x === "object") 걷기(x);
      }
    })(j.blocks);

    if (!탈.length) continue;
    모두 += 탈.length;
    console.log("\n══ 절차서 " + f.replace(/\.json$/, "") + "  " + 탈.length + "곳 ══");
    for (const t of 탈) console.log("  「" + t.앞 + "」→「" + t.뒤 + "」\n        " + t.글);
    /* 절차서는 한 줄로 눌러 둔 파일이다. 서식을 풀면 diff 가 수만 줄이 된다 */
    if (쓰기 && 바뀜) fs.writeFileSync(P, JSON.stringify(j), "utf8");
  }
}

console.log("\n" + "─".repeat(64));
console.log(모두 ? "조사가 어긋난 곳 " + 모두 + "곳" + (쓰기 ? " — 고쳤다" : " (보기만 했다. 고치려면 --써라)") : "어긋난 곳 없음");
