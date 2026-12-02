import React, { useState } from "react";
import { STORE_URL } from "./store.js";
import PrintExam from "./PrintExam.jsx";
import { openPaper } from "./paperPreview.js";
import ExamData from "./ExamData.jsx";
import logo from "./logo.svg";

function Home({

name,
setName,

/* 시험 코드 — 저장소가 이것을 받아야 시험지를 내준다 */
code,
setCode,

level,
setLevel,

method,
setMethod,

subject,
setSubject,

onStart,
onAdmin

}) {

const [questions,setQuestions] = useState(null);


/*
 * 이 회차가 잠겨 있나 — 시험 코드가 정해져 있나.
 *
 * 평소에는 안 잠겨 있고, 그때는 코드 칸을 아예 안 보인다.
 * 저장소에 물어서 정한다. 못 물어보면 안 잠긴 것으로 본다 —
 * 저장소가 잠시 느린 것 때문에 응시자가 멈춰 서면 안 된다.
 * 어차피 코드가 틀리면 시험지 받을 때 막힌다.
 */
const [잠겼나,set잠겼나] = useState(false);

React.useEffect(()=>{

  let 살아있나 = true;

  fetch(STORE_URL + "?do=시험코드&n=" + Date.now())
    .then(r=>r.json())
    .then(r=>{
      if(살아있나 && r && r.ok) set잠겼나(!!r["정해짐"]);
    })
    .catch(()=>{});

  return ()=>{ 살아있나 = false; };

},[]);



const methodList =

level === "Level III"

?

[
"Basic",
"MT",
"PT",
"RT",
"UT",
"VT"
]

:

[
"ECT",
"UT",
"MT",
"PT",
"RT",
"VT",
"PAUT",
"RFT",
"TOFD"
];



async function printBank(){

try{


  if(
    !level ||
    !method ||
    (level==="Level II" && !subject)
  ){

    alert(
      "먼저 Level, 시험종목, 시험구분을 선택하세요."
    );

    return;

  }




  /*
   * 파일 경로는 ExamData 한 곳에만 둔다.
   * 예전에는 여기서 경로를 직접 조립해서, ExamData 를 고쳐도
   * 문제은행 출력만 옛 경로를 가리키는 일이 생길 수 있었다.
   */
  const exam =
    level === "Level II"
      ? ExamData?.[level]?.[subject]?.[method]
      : ExamData?.[level]?.[method];


  if(!exam){

    alert(
      `시험 데이터를 찾을 수 없습니다.\n\n${level} / ${method} ${subject || ""}`
    );

    return;

  }


  const file = exam.file;


  console.log(
    "문제 파일:",
    file
  );





  /*
   * 문제은행도 저장소에서 받는다. 사이트에는 더 이상 없다 (E01 7.4.7).
   * 시험 코드가 있어야 받을 수 있다 — 응시자가 미리 은행을 뽑아 보는
   * 것을 막는 것이 이 길의 뜻이다.
   */
  const 은행키 = file
    .replace(/^\//,"")
    .replace(/^data\//,"")
    .replace(/\.json$/,"");

  const res =
    await fetch(

      STORE_URL +
      "?bank=" + encodeURIComponent(은행키) +
      "&code=" + encodeURIComponent(code || "") +
      "&v=" + __BUILD_ID__

    );





  if(!res.ok){

    alert(
      "문제 파일이 없습니다.\n\n"+file
    );

    return;

  }





  const data =
    await res.json();





  let list=[];





  if(Array.isArray(data)){

    list=data;

  }

  else if(Array.isArray(data.questions)){

    list=data.questions;

  }





  list =
    list.filter(
      q=>Array.isArray(q.options)
    );





  if(list.length===0){

    alert(
      "문제 데이터가 없습니다."
    );

    return;

  }





  setQuestions(list);


  /*
   * =====================================================
   * window.print() 는 더 이상 setTimeout으로 호출하지 않는다.
   *
   * PrintExam 내부에서 문제 페이지 분할/렌더링이
   * 실제로 끝난 시점에 onReady 콜백이 호출되고,
   * 그 콜백 안에서 window.print()를 실행한다.
   * =====================================================
   */





}
catch(err){


  console.error(err);


  alert(
    "문제 불러오기 실패\n\n"+
    err.message
  );


}

}



return (

  <>


    <div className="home-container">


      <div className="home-box">


        {/*
          절차서 머리글과 시험지 갑지는 이미 이 로고를 쓴다.
          응시자가 처음 보는 화면에만 없어 회사 것으로 안 보였다.
        */}
        <img
          className="home-logo"
          src={logo}
          alt="(주)한국공업엔지니어링"
        />


        <h1>
          HIENDT-CBT
        </h1>


        <h2>
          비파괴검사 자격시험
        </h2>





        <input

          type="text"

          placeholder="응시자 이름"

          value={name}

          onChange={
            e=>setName(e.target.value)
          }

        />


        {/*
          시험 코드.

          이 회차를 잠가 둔 때에만 나온다. 평소에는 안 보이고 바로
          시작한다. 잠그려면 관리자 → 시험 코드 에서 정한다
          (HIE-QP-E02-01 시행계획).

          저장소에 물어 정해져 있을 때만 그린다 — 쓰지도 않는 칸을
          늘 띄워 두면 응시자가 무엇을 넣어야 하나 망설인다.
        */}
        {잠겼나 && (
          <input

            type="text"

            placeholder="시험 코드 (감독자가 알려 줍니다)"

            value={code}

            onChange={
              e=>setCode(e.target.value)
            }

          />
        )}





        <h3>
          Level 선택
        </h3>





        {/* 고른 쪽이 진하게 보이도록 한 줄로 묶는다 */}
        <div className="pick-row">

        <button

          className={
            level==="Level II"
            ?
            "active"
            :
            ""
          }


          onClick={()=>{

            setLevel("Level II");

            setMethod("");

            setSubject("");

          }}

        >

          Level II

        </button>





        <button


          className={
            level==="Level III"
            ?
            "active"
            :
            ""
          }



          onClick={()=>{


            setLevel("Level III");

            setMethod("");

            setSubject("");


          }}


        >

          Level III

        </button>

        </div>


        <h3>
          시험종목
        </h3>




        <select

          key={level}

          value={method}

          onChange={
            e=>setMethod(e.target.value)
          }

        >


          <option value="">
            선택
          </option>



          {

            methodList.map(item=>(

              <option

                key={item}

                value={item}

              >

                {item}

              </option>


            ))

          }


        </select>





        {

          level==="Level II" &&

          <>

            <h3>
              시험 구분
            </h3>


            <select

              value={subject}

              onChange={
                e=>setSubject(e.target.value)
              }

            >


              <option value="">
                선택
              </option>


              <option value="General">
                General
              </option>


              <option value="Specific">
                Specific
              </option>


            </select>


          </>

        }





        {/*
          단추 셋이 같은 크기, 같은 파랑이라 어느 것을 눌러야 하는지가
          드러나지 않았다. 응시자가 누를 것은 「시험 시작」 하나뿐이므로
          그것만 크게 두고, 나머지 둘은 한 단계 낮춘다.
        */}
        <button

          className="go"

          onClick={onStart}

        >

          시험 시작

        </button>


        <div className="home-sub">

          <button

            className="ghost"

            onClick={printBank}

          >

            문제은행 출력

          </button>


          <button

            className="ghost"

            onClick={onAdmin}

          >

            관리자

          </button>

        </div>





      </div>


    </div>


    {/*
      문제은행 출력은 응시자에게 나눠 줄 백지 문제지다.
      showAnswers 를 끄지 않으면 정답이 파랑으로 칠해져 나간다.
      (Result 의 문제지 출력은 채점 결과지라 켠 채로 둔다)
    */}
    {

      questions &&


      <PrintExam


        showAnswers={false}


        name={name}


        level={level}


        method={method}


        subject={subject}


        questions={questions}


        date={

          new Date()

          .toLocaleDateString()

        }


        onReady={

          /* 아이폰은 인쇄창이 없다. 그때는 화면에 펼친다 */
          () => openPaper()

        }


      />


    }


  </>

);

}

export default Home;
