import fs from "node:fs";
import path from "node:path";
import { readRich } from "file:///D:/Visual%20Studio%20Code/HIENDT-CBT/tools/hwprich.mjs";
const R = "D:/Visual Studio Code/원본자료";
const 말 = process.argv[2];
const 걸러 = process.argv[3] || "";
const 파일 = [];
(function w(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);
  if(fs.statSync(p).isDirectory()) w(p); else if(/\.hwp$/i.test(f)) 파일.push(p);}})(R);
function 펴기(bs,o=[]){for(const b of bs||[]){if(!b)continue;
  if(b.t==="table"){for(const r of b.grid||[])for(const c of r||[]) if(c&&c!=="covered") 펴기(c.blocks,o);}
  else if(b.s!=null) o.push(String(b.s)); else if(b.blocks) 펴기(b.blocks,o);} return o;}
for (const p of 파일) {
  if (걸러 && !p.includes(걸러)) continue;
  let 줄; try { 줄 = 펴기((await readRich(p)).blocks); } catch { continue; }
  줄.forEach((l, i) => {
    if (l.includes(말)) {
      console.log("\n── " + path.basename(p) + "  줄 " + i);
      for (let k = i; k < Math.min(줄.length, i + 7); k++) console.log("   " + 줄[k]);
    }
  });
}
