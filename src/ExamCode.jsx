import React, { useEffect, useState } from "react";
import { STORE_URL } from "./store.js";

/*
 * 이번 회차의 시험 코드.
 *
 * 문제은행은 사이트에 없다. 저장소가 이 코드를 받아야 시험지를 내준다
 * (E01 7.4.7 — 시험문제의 열람 방지). 회차마다 시험감독책임자가 새로
 * 정하고 응시자에게 알린다 (HIE-QP-E02-01 시행계획).
 *
 * 코드를 바꾸는 데는 관리 열쇠(ADMIN_KEY)가 필요하다. 기록 시트 화면이
 * 쓰는 것과 같은 열쇠이고, 같은 자리에 기억해 둔다.
 *
 * 저장소는 지금 코드가 무엇인지 알려 주지 않는다. 정해져 있는지와 몇
 * 글자인지만 온다 — 화면에 띄워 두면 지나가던 사람이 본다.
 */

const 열쇠칸 = "hiendt.cbt.열쇠";

function ExamCode({ onBack }) {
  const [상태, set상태] = useState(null);      /* { 정해짐, 글자수 } */
  const [불러오기오류, set불러오기오류] = useState("");

  const [열쇠, set열쇠] = useState(
    () => window.localStorage.getItem(열쇠칸) || ""
  );
  const [넣는열쇠, set넣는열쇠] = useState("");

  const [새코드, set새코드] = useState("");
  const [보내는중, set보내는중] = useState(false);
  const [알림, set알림] = useState(null);      /* { 좋음, 말 } */

  function 상태읽기() {
    fetch(STORE_URL + "?do=시험코드&n=" + Date.now())
      .then((r) => r.json())
      .then((r) => {
        if (!r || r.ok === false) throw new Error((r && r.message) || "알 수 없음");
        set상태(r);
        set불러오기오류("");
      })
      .catch((err) => set불러오기오류(String(err)));
  }

  useEffect(상태읽기, []);

  function 보내기(코드) {
    if (!열쇠) {
      set알림({ 좋음: false, 말: "관리 열쇠를 먼저 넣으십시오." });
      return;
    }

    set보내는중(true);
    set알림(null);

    fetch(STORE_URL, {
      method: "POST",
      body: JSON.stringify({ type: "시험코드", key: 열쇠, 코드: 코드 }),
    })
      .then((r) => r.json())
      .catch((err) => ({ ok: false, message: String(err) }))
      .then((r) => {
        set보내는중(false);
        set알림({ 좋음: !!(r && r.ok), 말: (r && r.message) || "알 수 없음" });
        if (r && r.ok) {
          set새코드("");
          상태읽기();
        }
      });
  }

  /*
   * 쓰기 좋은 코드를 하나 지어 준다 — 「2612-A7K3」 꼴.
   * 날짜가 앞에 있어 어느 회차 것인지 바로 보이고, 뒤는 겹치지 않게 한다.
   * 사람이 불러 주고 받아 적는 것이라 헷갈리는 글자(0 O 1 I)는 뺀다.
   */
  function 지어보기() {
    const 이제 = new Date();
    const 해 = String(이제.getFullYear()).slice(2);
    const 달 = String(이제.getMonth() + 1).padStart(2, "0");
    const 글자 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let 뒤 = "";
    for (let i = 0; i < 4; i++) {
      뒤 += 글자[Math.floor(Math.random() * 글자.length)];
    }
    set새코드(해 + 달 + "-" + 뒤);
  }

  return (
    <div className="code-wrap">
      <style>{`
        .code-wrap {
          max-width: 760px;
          margin: 0 auto;
          padding: 24px 16px;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .code-box {
          background: #f7f8fa;
          border: 1px solid #e2e4e8;
          border-radius: 10px;
          padding: 16px 18px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .code-box h3 {
          margin: 0;
          font-size: 1.02rem;
        }

        .code-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }

        .code-wrap input {
          padding: 9px 11px;
          border: 1px solid #d0d3d8;
          border-radius: 6px;
          font-size: 15px;
          font-family: inherit;
          min-width: 190px;
        }

        .code-wrap input.big {
          font-size: 19px;
          letter-spacing: .08em;
          font-weight: 700;
        }

        .code-wrap button {
          padding: 9px 15px;
          margin: 0;
          border: 1px solid #d0d3d8;
          background: #fff;
          color: #374151;
          border-radius: 6px;
          font-size: 14px;
          font-family: inherit;
          cursor: pointer;
        }

        .code-wrap button:hover:not(:disabled) { background: #eef1f5; }

        .code-wrap button:disabled {
          background: #f3f4f6;
          color: #9ca3af;
          cursor: default;
        }

        .code-wrap button.켜짐 {
          background: #2563eb;
          border-color: #2563eb;
          color: #fff;
        }

        .code-wrap button.켜짐:hover:not(:disabled) { background: #1d4ed8; }

        .code-wrap button.위험 {
          border-color: #e8cdc6;
          color: #9c3b2e;
        }

        .code-wrap button.위험:hover:not(:disabled) { background: #fbf0ed; }

        .code-말 {
          padding: 11px 14px;
          border-radius: 8px;
          font-size: 14px;
          line-height: 1.65;
          border: 1px solid transparent;
        }

        .code-말.좋음 { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
        .code-말.나쁨 { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
        .code-말.알림 { background: #f3f4f6; border-color: #e2e4e8; color: #4b5563; }

        .code-풀이 { font-size: 13px; color: #6b7280; line-height: 1.7; margin: 0; }
      `}</style>

      <div className="code-row">
        {onBack && (
          <button type="button" onClick={onBack}>
            돌아가기
          </button>
        )}
        <h3 style={{ margin: 0 }}>이번 회차 시험 코드</h3>
      </div>

      {/* 지금 상태 */}
      {불러오기오류 && (
        <div className="code-말 나쁨">
          저장소에 물어보지 못했습니다 — {불러오기오류}
        </div>
      )}

      {!불러오기오류 && !상태 && (
        <div className="code-말 알림">확인하는 중입니다…</div>
      )}

      {상태 &&상태["정해짐"] && (
        <div className="code-말 좋음">
          시험 코드가 정해져 있습니다 ({상태["글자수"]}글자). 응시자는 이 코드를
          넣어야 시험지를 받습니다.
        </div>
      )}

      {상태 && !상태["정해짐"] && (
        <div className="code-말 나쁨">
          <b>시험 코드가 정해져 있지 않습니다. 지금은 아무도 시험을 칠 수 없습니다.</b>
          <br />
          아래에서 정하십시오.
        </div>
      )}

      {/* 열쇠 */}
      {!열쇠 && (
        <div className="code-box">
          <h3>관리 열쇠</h3>
          <p className="code-풀이">
            시험 코드를 바꾸려면 관리 열쇠가 필요합니다. 기록 시트 화면에서
            쓰는 것과 같은 열쇠입니다. 한 번 넣으면 이 브라우저가 기억합니다.
          </p>
          <div className="code-row">
            <input
              type="password"
              placeholder="관리 열쇠 (ADMIN_KEY)"
              value={넣는열쇠}
              onChange={(e) => set넣는열쇠(e.target.value)}
            />
            <button
              type="button"
              className="켜짐"
              disabled={!넣는열쇠}
              onClick={() => {
                window.localStorage.setItem(열쇠칸, 넣는열쇠);
                set열쇠(넣는열쇠);
                set넣는열쇠("");
              }}
            >
              넣기
            </button>
          </div>
        </div>
      )}

      {/* 새 코드 정하기 */}
      {열쇠 && (
        <div className="code-box">
          <h3>새 코드 정하기</h3>
          <p className="code-풀이">
            회차마다 새로 정하고 응시자에게 알립니다. 네 글자 이상이어야
            합니다. 정하면 옛 코드는 바로 못 쓰게 됩니다.
          </p>

          <div className="code-row">
            <input
              className="big"
              type="text"
              placeholder="예: 2612-A7K3"
              value={새코드}
              disabled={보내는중}
              onChange={(e) => set새코드(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && 새코드.trim().length >= 4) 보내기(새코드.trim());
              }}
            />

            <button type="button" onClick={지어보기} disabled={보내는중}>
              하나 지어 줘
            </button>

            <button
              type="button"
              className="켜짐"
              disabled={보내는중 || 새코드.trim().length < 4}
              onClick={() => 보내기(새코드.trim())}
            >
              {보내는중 ? "보내는 중…" : "이 코드로 정하기"}
            </button>
          </div>
        </div>
      )}

      {/* 잠그기 */}
      {열쇠 && 상태 && 상태["정해짐"] && (
        <div className="code-box">
          <h3>시험 끝났을 때</h3>
          <p className="code-풀이">
            코드를 지우면 아무도 시험지를 받지 못합니다. 회차가 끝나면
            잠가 두는 편이 낫습니다 — 문제은행을 열어 둘 까닭이 없습니다.
          </p>
          <div className="code-row">
            <button
              type="button"
              className="위험"
              disabled={보내는중}
              onClick={() => 보내기("")}
            >
              코드 지우고 잠그기
            </button>
          </div>
        </div>
      )}

      {알림 && (
        <div className={"code-말 " + (알림.좋음 ? "좋음" : "나쁨")}>{알림.말}</div>
      )}

      <p className="code-풀이">
        근거 — 문제은행은 사이트에 두지 않고 기록 저장소가 들고 있습니다.
        시험 코드를 받아야 시험지를 내주고, 그 시험지에는 정답이 실리지
        않습니다. 채점은 저장소가 합니다. (E01 7.4.7 · 7.4.1)
      </p>
    </div>
  );
}

export default ExamCode;
