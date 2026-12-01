/*
 * 승인요청서를 여럿이 함께 볼 수 있는 웹 페이지로 만든다.
 *
 *   node tools/승인요청-페이지.mjs
 *   → docs/approval-review.html
 *
 * 왜 따로 만드나
 * --------------
 * `.md` 는 깃허브에서나 읽히고 `.docx` 는 받아서 열어야 한다. 결재 전에
 * 기술부·QA·종목 Level Ⅲ 가 **같이 훑어보려면** 링크 하나로 열리고
 * 찾기가 되는 쪽이 낫다. 그 쓰임만 노린 한 장짜리다.
 *
 * 원고는 `docs/NDE-LevelⅢ-승인요청.md` 다. 그 파일이 `tools/승인요청서.mjs`
 * 에서 나오므로, 문항을 또 손대면 두 도구를 차례로 돌리면 된다.
 *
 *   node tools/승인요청서.mjs 2026-12-01
 *   node tools/승인요청-페이지.mjs
 *
 * 서명은 이 페이지로 못 한다. 결재는 `.docx` 를 한글로 열어 올린다.
 */
import fs from "node:fs";

const 원고 = "docs/NDE-LevelⅢ-승인요청.md";
/* 파일 이름은 아스키로 둔다. 링크로 올릴 때 한글 이름이 깨지는 곳이 있다 */
const 낼것 = "docs/approval-review.html";

if (!fs.existsSync(원고)) {
  console.log("원고가 없다 : " + 원고);
  console.log("먼저 node tools/승인요청서.mjs 를 돌린다.");
  process.exit(1);
}

const 줄 = fs.readFileSync(원고, "utf8").split(/\r?\n/);

/* ── 원고를 뜯는다 ───────────────────────────── */

const 문서 = { 제목: "", 머리: "", 들머리: [], 요약: [], 마당: [] };
let 마당 = null;
let 문항 = null;
let 표 = null;

const 막대 = (s) => s.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim());

for (let i = 0; i < 줄.length; i++) {
  const l = 줄[i];

  if (/^# /.test(l)) { 문서.제목 = l.slice(2).trim(); continue; }

  if (/^\*\*작성\*\*/.test(l)) { 문서.머리 = l.replace(/\*\*/g, ""); continue; }

  if (/^## /.test(l)) {
    const m = l.slice(3).trim().match(/^(.*?)\s*\((\d+)문항\)$/);
    마당 = { 이름: m ? m[1] : l.slice(3).trim(), 수: m ? Number(m[2]) : null, 들머리: [], 문항: [], 표: null, 꼬리: [] };
    문서.마당.push(마당); 문항 = null; 표 = null; continue;
  }

  if (/^### /.test(l)) {
    const m = l.slice(4).trim().match(/^(.*?)\s*—\s*답\s*(.+)$/);
    문항 = { 이름: m ? m[1] : l.slice(4).trim(), 답: m ? m[2] : "", 물음: "", 보기: [], 근거: "" };
    마당.문항.push(문항); 표 = null; continue;
  }

  if (/^>\s?/.test(l)) { if (문항) 문항.물음 += (문항.물음 ? " " : "") + l.replace(/^>\s?/, "").trim(); continue; }

  if (/^- /.test(l) && 문항) {
    const raw = l.slice(2).trim();
    const 정답 = /^\*\*/.test(raw);
    문항.보기.push({ 글: raw.replace(/\*\*/g, ""), 정답 });
    continue;
  }

  if (/^\*\*근거\*\*/.test(l) && 문항) { 문항.근거 = l.replace(/^\*\*근거\*\*\s*/, "").trim(); continue; }

  if (/^\|/.test(l)) {
    const 칸 = 막대(l);
    if (/^-+$|^:?-+:?$/.test(칸[0]) || 칸.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    if (!표) { 표 = { 머리: 칸, 줄: [] }; if (마당) 마당.표 = 표; else 문서.요약표 = 표; }
    else 표.줄.push(칸);
    continue;
  }

  if (/^---\s*$/.test(l)) { 표 = null; continue; }

  const 글 = l.trim();
  if (!글) continue;
  if (문항) continue;
  if (마당) { if (마당.표) 마당.꼬리.push(글); else 마당.들머리.push(글); }
  else 문서.들머리.push(글);
}

/* 맨 앞 표가 갈래별 집계다 */
if (문서.요약표) 문서.요약 = 문서.요약표.줄.map((r) => ({ 이름: r[0], 수: Number(r[1]) || 0 }));

/* ── 꾸미기 ──────────────────────────────────── */

const 안전 = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const 강조 = (s) => 안전(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
const 아이디 = (s) => "m" + Buffer.from(s).toString("hex").slice(0, 12);

const 답바뀜 = (마당) => /답을 고친/.test(마당.이름);

function 문항칸(q) {
  const 보기 = q.보기.map((o) => {
    const m = o.글.match(/^(\d+)\)\s*(.*)$/);
    const 번 = m ? m[1] : "·", 글 = m ? m[2] : o.글;
    return `<li class="opt${o.정답 ? " is-answer" : ""}"><span class="opt-no">${안전(번)}</span><span>${안전(글)}</span></li>`;
  }).join("");
  return `<article class="q" data-find="${안전((q.이름 + " " + q.물음 + " " + q.근거).toLowerCase())}">
  <header class="q-head"><span class="chip">${안전(q.이름)}</span><span class="q-ans">답 ${안전(q.답)}</span></header>
  <p class="q-ask">${안전(q.물음)}</p>
  <ol class="opts">${보기}</ol>
  <p class="q-why"><span class="why-tag">근거</span>${강조(q.근거)}</p>
</article>`;
}

function 표칸(t) {
  const 머리 = t.머리.map((h) => `<th>${강조(h)}</th>`).join("");
  const 줄 = t.줄.map((r) => `<tr data-find="${안전(r.join(" ").toLowerCase())}">${r.map((c) => `<td>${강조(c)}</td>`).join("")}</tr>`).join("");
  return `<div class="t-wrap"><table><thead><tr>${머리}</tr></thead><tbody>${줄}</tbody></table></div>`;
}

const 마당들 = 문서.마당.filter((s) => s.이름 !== "승인란");
const 승인란 = 문서.마당.find((s) => s.이름 === "승인란");

const 차례 = 마당들.map((s) => `<a class="nav-item" href="#${아이디(s.이름)}"><span class="nav-name">${안전(s.이름)}</span>${s.수 != null ? `<span class="nav-n">${s.수}</span>` : ""}</a>`).join("");

const 본문 = 마당들.map((s) => `<section class="sec${답바뀜(s) ? " sec-key" : ""}" id="${아이디(s.이름)}">
  <h2>${안전(s.이름)}${s.수 != null ? ` <span class="sec-n">${s.수}문항</span>` : ""}</h2>
  ${s.들머리.map((p) => `<p class="lede">${강조(p)}</p>`).join("")}
  ${s.문항.length ? `<div class="qs">${s.문항.map(문항칸).join("")}</div>` : ""}
  ${s.표 ? 표칸(s.표) : ""}
  ${s.꼬리.map((p) => `<p class="tail">${강조(p)}</p>`).join("")}
</section>`).join("");

const 합계 = 문서.요약.reduce((a, b) => a + b.수, 0);

const html = `<title>${안전(문서.제목)}</title>
<style>
:root{
  --bg:#EDF0F4; --surface:#FFFFFF; --surface-2:#F6F8FA;
  --ink:#16222E; --muted:#5B6C7D; --line:#D4DCE5;
  --accent:#1D4E7A; --accent-soft:#E3ECF4;
  --flag:#B42318; --flag-soft:#FBEDEB;
  --ok:#2E6F52;
  --shadow:0 1px 2px rgba(22,34,46,.06),0 8px 24px -16px rgba(22,34,46,.3);
}
@media (prefers-color-scheme:dark){
  :root:not([data-theme="light"]){
    --bg:#0E1620; --surface:#15202C; --surface-2:#1B2836;
    --ink:#E6ECF2; --muted:#93A6B8; --line:#2A3A4A;
    --accent:#7FB3DC; --accent-soft:#1C2E3F;
    --flag:#F2887C; --flag-soft:#2E1B19;
    --ok:#7DC4A1;
    --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px -16px rgba(0,0,0,.8);
  }
}
:root[data-theme="dark"]{
  --bg:#0E1620; --surface:#15202C; --surface-2:#1B2836;
  --ink:#E6ECF2; --muted:#93A6B8; --line:#2A3A4A;
  --accent:#7FB3DC; --accent-soft:#1C2E3F;
  --flag:#F2887C; --flag-soft:#2E1B19;
  --ok:#7DC4A1;
  --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px -16px rgba(0,0,0,.8);
}
*{box-sizing:border-box}
body{
  margin:0; background:var(--bg); color:var(--ink);
  font-family:"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif;
  font-size:15px; line-height:1.72; -webkit-font-smoothing:antialiased;
}
code{font-family:Consolas,"D2Coding",ui-monospace,monospace;font-size:.92em;background:var(--surface-2);padding:.08em .34em;border-radius:3px}
b{font-weight:700}

.page{max-width:1180px;margin:0 auto;padding:0 20px 80px;display:grid;grid-template-columns:238px minmax(0,1fr);gap:40px;align-items:start}
@media (max-width:900px){.page{grid-template-columns:1fr;gap:24px}}

/* 머리 */
.top{grid-column:1/-1;padding:44px 0 26px;border-bottom:2px solid var(--ink)}
.eyebrow{font-size:12px;letter-spacing:.14em;color:var(--muted);margin:0 0 10px;text-transform:none}
h1{
  font-family:"Batang","바탕","Nanum Myeongjo",serif;
  font-size:clamp(25px,3.6vw,38px); line-height:1.3; font-weight:700;
  margin:0 0 14px; text-wrap:balance; letter-spacing:-.01em;
}
.meta{margin:0;color:var(--muted);font-size:13.5px}
.basis{margin:16px 0 0;max-width:62ch;color:var(--ink)}
.count{display:flex;gap:26px;flex-wrap:wrap;margin-top:22px}
.count div{display:flex;flex-direction:column;gap:2px}
.count b{font-family:Consolas,ui-monospace,monospace;font-size:27px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.count span{font-size:12px;color:var(--muted)}

/* 왼쪽 차례 */
.rail{position:sticky;top:18px;display:flex;flex-direction:column;gap:14px}
@media (max-width:900px){.rail{position:static}}
.find{width:100%;padding:9px 12px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink);font:inherit;font-size:14px}
.find:focus-visible{outline:2px solid var(--accent);outline-offset:1px;border-color:var(--accent)}
.nav{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:9px;overflow:hidden;background:var(--surface)}
.nav-item{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:8px 12px;text-decoration:none;color:var(--ink);border-bottom:1px solid var(--line);font-size:13px}
.nav-item:last-child{border-bottom:0}
.nav-item:hover{background:var(--accent-soft)}
.nav-item:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.nav-name{line-height:1.4}
.nav-n{font-family:Consolas,ui-monospace,monospace;font-variant-numeric:tabular-nums;color:var(--muted);font-size:12px}
.note{font-size:12.5px;color:var(--muted);line-height:1.6;margin:0}

/* 마당 */
.sec{margin:0 0 46px;scroll-margin-top:18px}
.sec h2{
  font-family:"Batang","바탕",serif;font-size:21px;font-weight:700;margin:0 0 10px;
  padding-bottom:8px;border-bottom:1px solid var(--line);display:flex;align-items:baseline;gap:10px;text-wrap:balance;
}
.sec-n{font-family:Consolas,ui-monospace,monospace;font-size:13px;color:var(--muted);font-weight:400;font-variant-numeric:tabular-nums}
.sec-key h2{border-bottom-color:var(--flag)}
.lede{margin:0 0 14px;color:var(--muted);max-width:66ch}
.tail{margin:12px 0 0;color:var(--muted);font-size:13px;max-width:66ch}

/* 문항 칸 */
.qs{display:flex;flex-direction:column;gap:14px}
.q{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:16px 18px;box-shadow:var(--shadow)}
.q-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:9px}
.chip{font-family:Consolas,ui-monospace,monospace;font-size:12.5px;font-weight:700;color:var(--accent);background:var(--accent-soft);padding:2px 8px;border-radius:5px}
.q-ans{font-family:Consolas,ui-monospace,monospace;font-size:12.5px;font-weight:700;color:var(--flag);background:var(--flag-soft);padding:2px 8px;border-radius:5px;white-space:nowrap}
.q-ask{margin:0 0 11px;font-size:15.5px;line-height:1.6;max-width:68ch}
.opts{list-style:none;margin:0 0 12px;padding:0;display:flex;flex-direction:column;gap:3px}
.opt{display:flex;gap:9px;align-items:flex-start;padding:4px 8px;border-radius:5px;font-size:14px;color:var(--muted)}
.opt-no{font-family:Consolas,ui-monospace,monospace;font-size:12.5px;min-width:1.1em;text-align:right;padding-top:.12em}
.is-answer{background:var(--flag-soft);color:var(--ink);font-weight:700}
.is-answer .opt-no{color:var(--flag)}
.q-why{margin:0;padding-top:11px;border-top:1px dashed var(--line);font-size:13.5px;line-height:1.72;color:var(--ink);max-width:72ch}
.why-tag{display:inline-block;font-size:11px;letter-spacing:.08em;color:var(--flag);border:1px solid var(--flag);border-radius:4px;padding:0 5px;margin-right:8px;vertical-align:1px}

/* 표 */
.t-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:9px;background:var(--surface)}
table{border-collapse:collapse;width:100%;font-size:13.5px}
th,td{text-align:left;padding:8px 12px;border-bottom:1px solid var(--line);vertical-align:top}
th{background:var(--surface-2);font-weight:700;white-space:nowrap}
tbody tr:last-child td{border-bottom:0}
td:nth-child(2){font-family:Consolas,ui-monospace,monospace;font-variant-numeric:tabular-nums}

/* 승인란 */
.sign{grid-column:1/-1;margin-top:10px;padding:24px;border:2px solid var(--ink);border-radius:10px;background:var(--surface)}
.sign h2{font-family:"Batang","바탕",serif;font-size:18px;margin:0 0 6px}
.sign p{margin:0 0 14px;color:var(--muted);font-size:13px}
.sign td{height:44px}

.empty{display:none;padding:28px;text-align:center;color:var(--muted);border:1px dashed var(--line);border-radius:9px}
.is-hidden{display:none !important}

@media print{
  body{background:#fff}
  .rail,.find{display:none}
  .page{display:block;max-width:none;padding:0}
  .q,.t-wrap,.sign{box-shadow:none;break-inside:avoid}
  .sec{break-inside:auto}
}
@media (prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}
</style>

<div class="page">
  <header class="top">
    <p class="eyebrow">(주)한국공업엔지니어링 · 기술부</p>
    <h1>${안전(문서.제목)}</h1>
    <p class="meta">${안전(문서.머리)}</p>
    ${문서.들머리.map((p) => `<p class="basis">${강조(p)}</p>`).join("")}
    <div class="count">
      <div><b>${합계}</b><span>승인 요청 문항</span></div>
      <div><b>${(문서.요약.find((x) => /답을 고친/.test(x.이름)) || {}).수 || 0}</b><span>답이 바뀐 문항</span></div>
      <div><b>${문서.마당.length - 1}</b><span>갈래</span></div>
    </div>
  </header>

  <nav class="rail" aria-label="갈래">
    <input class="find" id="find" type="search" placeholder="문항·은행·낱말 찾기" aria-label="찾기">
    <div class="nav">${차례}</div>
    <p class="note">서명은 이 페이지로 못 합니다. 결재는 같은 내용의 <b>.docx</b> 를 한글로 열어 올리십시오.</p>
  </nav>

  <main>
    ${본문}
    <div class="empty" id="empty">찾는 말이 든 문항이 없습니다.</div>
  </main>

  ${승인란 ? `<section class="sign">
    <h2>승인란</h2>
    <p>아래는 결재용 서식입니다. 실제 서명은 <b>.docx</b> 또는 <b>.hwp</b> 로 받습니다.</p>
    ${승인란.표 ? 표칸(승인란.표) : ""}
  </section>` : ""}
</div>

<script>
(function(){
  var find=document.getElementById('find'), empty=document.getElementById('empty');
  var qs=[].slice.call(document.querySelectorAll('.q'));
  var rows=[].slice.call(document.querySelectorAll('tbody tr[data-find]'));
  var secs=[].slice.call(document.querySelectorAll('.sec'));
  find.addEventListener('input',function(){
    var k=find.value.trim().toLowerCase();
    qs.forEach(function(el){ el.classList.toggle('is-hidden', !!k && el.dataset.find.indexOf(k)<0); });
    rows.forEach(function(el){ el.classList.toggle('is-hidden', !!k && el.dataset.find.indexOf(k)<0); });
    var any=false;
    secs.forEach(function(s){
      var live=s.querySelectorAll('.q:not(.is-hidden), tbody tr[data-find]:not(.is-hidden)').length;
      var hide=!!k && live===0;
      s.classList.toggle('is-hidden',hide);
      if(!hide) any=true;
    });
    empty.style.display=(k && !any)?'block':'none';
  });
})();
</script>
`;

fs.writeFileSync(낼것, html, "utf8");
console.log("냈다 : " + 낼것 + "  (" + Math.round(Buffer.byteLength(html) / 1024) + "KB)");
console.log("  갈래 " + (문서.마당.length - 1) + " · 승인 요청 " + 합계 + "문항 · 답 바뀜 문항 칸 " +
  문서.마당.reduce((a, s) => a + s.문항.length, 0) + "개");
