import React, { useEffect, useMemo, useState } from "react";

/*
 * 기록 시트 보기.
 *
 * 구글 스프레드시트를 열지 않고도 모든 탭을 여기서 본다.
 * 저장소(apps-script/Code.js 의 doGet)가 ?sheet=<탭이름> 으로
 * 아무 탭이나 그대로 내 주므로, 탭이 늘어도 이 화면은 그대로 쓴다.
 *
 *   ?sheet=sheets        탭 목록  [{ name, rows }]
 *   ?sheet=E02-02 감독   그 탭의 줄들 [{ 머리칸: 값, ... }]
 *
 * 적는 일은 여기서 하지 않는다. 웹앱이 모든 사용자에게 열려 있어
 * 적는 길을 그냥 뚫으면 주소를 아는 사람은 누구나 기록을 바꾼다.
 */

/* 시트 이름 앞머리로 어느 규칙의 서식인지 가른다 */
function 갈래(name) {
  if (/^E02/.test(name)) return "E02";
  if (/^E03/.test(name)) return "E03";
  return "기타";
}

/* questions·answers 처럼 JSON 이 통째로 든 칸은 접어 둔다 */
const 긴칸 = 60;

function 글자(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function Sheets({ url, onBack }) {
  const [tabs, setTabs] = useState(null);
  const [탭오류, set탭오류] = useState("");

  const [고른탭, set고른탭] = useState("");
  const [rows, setRows] = useState(null);
  const [줄오류, set줄오류] = useState("");

  const [찾기, set찾기] = useState("");
  const [정렬, set정렬] = useState({ 칸: "", 거꾸로: false });
  const [펼친칸, set펼친칸] = useState(null);

  /* 탭 목록 */
  useEffect(() => {
    let 살아있나 = true;

    fetch(url + "?sheet=sheets")
      .then((r) => r.json())
      .then((data) => {
        if (!살아있나) return;
        const 목록 = Array.isArray(data) ? data : [];
        setTabs(목록);

        /*
         * 처음 보일 탭.
         *
         * 스프레드시트 맨 앞에는 구글이 만들어 둔 빈 "시트1" 이 남아 있다.
         * 그냥 첫 탭을 잡으면 빈 화면으로 열린다. 응시기록을 먼저 찾고,
         * 없으면 줄이 든 첫 탭, 그것도 없으면 첫 탭을 잡는다.
         */
        const 처음 =
          목록.find((t) => t.name === "응시기록") ||
          목록.find((t) => t.rows > 0) ||
          목록[0];
        if (처음) set고른탭(처음.name);
      })
      .catch((err) => 살아있나 && set탭오류(String(err)));

    return () => {
      살아있나 = false;
    };
  }, [url]);

  /* 고른 탭의 줄들 */
  useEffect(() => {
    if (!고른탭) return;
    let 살아있나 = true;

    setRows(null);
    set줄오류("");
    set찾기("");
    set정렬({ 칸: "", 거꾸로: false });
    set펼친칸(null);

    fetch(url + "?sheet=" + encodeURIComponent(고른탭))
      .then((r) => r.json())
      .then((data) => 살아있나 && setRows(Array.isArray(data) ? data : []))
      .catch((err) => 살아있나 && set줄오류(String(err)));

    return () => {
      살아있나 = false;
    };
  }, [url, 고른탭]);

  /*
   * 머리칸.
   *
   * 저장소는 머리행 차례대로 칸을 넣어 주지만, 빈 칸은 빼고 보낸다.
   * 그래서 줄마다 칸이 다를 수 있다 — 모든 줄을 훑어 모은다.
   */
  const 머리 = useMemo(() => {
    if (!rows || !rows.length) return [];
    const 본것 = [];
    rows.forEach((r) =>
      Object.keys(r).forEach((k) => {
        if (!본것.includes(k)) 본것.push(k);
      })
    );
    return 본것;
  }, [rows]);

  const 보일줄 = useMemo(() => {
    if (!rows) return [];
    let 것 = rows;

    const 말 = 찾기.trim().toLowerCase();
    if (말) {
      것 = 것.filter((r) =>
        머리.some((k) => 글자(r[k]).toLowerCase().includes(말))
      );
    }

    if (정렬.칸) {
      것 = 것.slice().sort((a, b) => {
        const x = 글자(a[정렬.칸]);
        const y = 글자(b[정렬.칸]);
        const 수x = Number(x);
        const 수y = Number(y);
        const 둘다수 = x !== "" && y !== "" && !isNaN(수x) && !isNaN(수y);
        const 값 = 둘다수 ? 수x - 수y : x.localeCompare(y, "ko");
        return 정렬.거꾸로 ? -값 : 값;
      });
    }

    return 것;
  }, [rows, 머리, 찾기, 정렬]);

  function 칸누름(k) {
    set정렬((앞) =>
      앞.칸 === k ? { 칸: k, 거꾸로: !앞.거꾸로 } : { 칸: k, 거꾸로: false }
    );
  }

  /* 보고 있는 것을 쉼표표(CSV)로 내린다 — 엑셀로 열린다 */
  function 내려받기() {
    const 따옴 = (v) => {
      const s = 글자(v);
      if (!/[",\r\n]/.test(s)) return s;
      return JSON.stringify(s).replace(/\\n/g, "\n").replace(/\\r/g, "\r");
    };

    const 본문 = [머리.map(따옴).join(",")]
      .concat(보일줄.map((r) => 머리.map((k) => 따옴(r[k])).join(",")))
      .join("\r\n");

    /* 엑셀이 한글을 깨뜨리지 않게 BOM 을 앞에 둔다 */
    const 짐 = new Blob(["﻿" + 본문], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(짐);
    a.download = 고른탭 + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const 묶음 = useMemo(() => {
    const 통 = { E02: [], E03: [], 기타: [] };
    (tabs || []).forEach((t) => 통[갈래(t.name)].push(t));
    return 통;
  }, [tabs]);

  return (
    <div className="sheets-wrap">
      <style>{`
        .sheets-wrap {
          max-width: 1100px;
          margin: 0 auto;
          padding: 24px 16px;
          box-sizing: border-box;
        }

        .sheets-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          padding: 14px 16px;
          background: #f7f8fa;
          border: 1px solid #e2e4e8;
          border-radius: 10px;
          margin-bottom: 16px;
        }

        .sheets-bar input[type="text"],
        .sheets-bar select {
          padding: 8px 10px;
          border: 1px solid #d0d3d8;
          border-radius: 6px;
          font-size: 14px;
        }

        .sheets-bar input[type="text"] { min-width: 170px; }
        .sheets-bar select { max-width: 280px; }

        /*
         * style.css 의 button 은 글자색을 흰색으로 잡는다 (파란 단추용).
         * 여기 단추는 흰 바탕이라 글자색을 다시 정해야 보인다.
         */
        .sheets-bar button {
          padding: 8px 14px;
          margin: 0;
          border: 1px solid #d0d3d8;
          background: #fff;
          color: #374151;
          border-radius: 6px;
          font-size: 14px;
          cursor: pointer;
        }

        .sheets-bar button:hover:not(:disabled) { background: #eef1f5; }
        .sheets-bar button:disabled {
          background: #f3f4f6;
          color: #9ca3af;
          cursor: default;
        }

        .sheets-count {
          margin-left: auto;
          font-size: 13px;
          color: #6b7280;
          font-variant-numeric: tabular-nums;
        }

        .sheets-box {
          border: 1px solid #e2e4e8;
          border-radius: 10px;
          overflow: auto;
          max-height: 70vh;
          background: #fff;
        }

        .sheets-table {
          border-collapse: collapse;
          font-size: 13px;
          width: 100%;
        }

        .sheets-table th,
        .sheets-table td {
          border-bottom: 1px solid #eceef1;
          padding: 7px 10px;
          text-align: left;
          white-space: nowrap;
          vertical-align: top;
        }

        .sheets-table th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #f2f4f7;
          cursor: pointer;
          user-select: none;
          font-weight: 600;
          color: #374151;
          box-shadow: inset 0 -1px 0 #dfe2e7;
        }

        .sheets-table th:hover { background: #e8ebf0; }
        .sheets-table tbody tr:hover { background: #f9fafb; }

        .sheets-table td.num {
          text-align: right;
          font-variant-numeric: tabular-nums;
        }

        .sheets-table td.long {
          white-space: normal;
          max-width: 420px;
          cursor: pointer;
          color: #2563eb;
        }

        .sheets-arrow {
          color: #9ca3af;
          font-size: 11px;
          margin-left: 4px;
        }

        .sheets-msg {
          padding: 28px 4px;
          color: #6b7280;
          font-size: 14px;
        }

        .sheets-msg.bad { color: #b91c1c; }

        @media (max-width: 640px) {
          .sheets-wrap { padding: 16px 10px; }
          .sheets-bar { padding: 12px; }
          .sheets-count { margin-left: 0; width: 100%; }
          .sheets-bar select { max-width: 100%; flex: 1 1 100%; }
        }
      `}</style>

      <div className="sheets-bar">
        {onBack && (
          <button type="button" onClick={onBack}>
            돌아가기
          </button>
        )}

        <select value={고른탭} onChange={(e) => set고른탭(e.target.value)}>
          {!tabs && <option value="">불러오는 중…</option>}

          {묶음.기타.length > 0 && (
            <optgroup label="기록">
              {묶음.기타.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.rows})
                </option>
              ))}
            </optgroup>
          )}

          {묶음.E02.length > 0 && (
            <optgroup label="E02 필기시험 시행 규칙">
              {묶음.E02.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.rows})
                </option>
              ))}
            </optgroup>
          )}

          {묶음.E03.length > 0 && (
            <optgroup label="E03 자격인정">
              {묶음.E03.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.rows})
                </option>
              ))}
            </optgroup>
          )}
        </select>

        <input
          type="text"
          placeholder="이 탭에서 찾기"
          value={찾기}
          onChange={(e) => set찾기(e.target.value)}
        />

        {정렬.칸 && (
          <button
            type="button"
            onClick={() => set정렬({ 칸: "", 거꾸로: false })}
          >
            정렬 풀기
          </button>
        )}

        <button type="button" onClick={내려받기} disabled={!보일줄.length}>
          엑셀로 내려받기
        </button>

        <span className="sheets-count">
          {rows ? `${보일줄.length} / ${rows.length} 줄` : ""}
        </span>
      </div>

      {탭오류 && (
        <div className="sheets-msg bad">탭 목록을 못 읽었습니다 — {탭오류}</div>
      )}

      {줄오류 && (
        <div className="sheets-msg bad">이 탭을 못 읽었습니다 — {줄오류}</div>
      )}

      {!탭오류 && !줄오류 && !rows && (
        <div className="sheets-msg">불러오는 중입니다…</div>
      )}

      {rows && rows.length === 0 && (
        <div className="sheets-msg">「{고른탭}」은 아직 빈 탭입니다.</div>
      )}

      {rows && rows.length > 0 && (
        <div className="sheets-box">
          <table className="sheets-table">
            <thead>
              <tr>
                {머리.map((k) => (
                  <th key={k} onClick={() => 칸누름(k)} title="눌러서 정렬">
                    {k}
                    {정렬.칸 === k && (
                      <span className="sheets-arrow">
                        {정렬.거꾸로 ? "▼" : "▲"}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {보일줄.map((r, i) => (
                <tr key={i}>
                  {머리.map((k) => {
                    const s = 글자(r[k]);
                    const 길다 = s.length > 긴칸;
                    const 열쇠 = i + "/" + k;
                    const 폄 = 펼친칸 === 열쇠;

                    if (길다) {
                      return (
                        <td
                          key={k}
                          className="long"
                          onClick={() => set펼친칸(폄 ? null : 열쇠)}
                          title={폄 ? "눌러서 접기" : "눌러서 펼치기"}
                        >
                          {폄 ? s : s.slice(0, 긴칸) + " … (더 보기)"}
                        </td>
                      );
                    }

                    const 숫자 = s !== "" && !isNaN(Number(s));
                    return (
                      <td key={k} className={숫자 ? "num" : ""}>
                        {s}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Sheets;
