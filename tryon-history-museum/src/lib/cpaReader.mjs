import {inflateSync} from "node:zlib";
import {createHash} from "node:crypto";
// Outline fingerprints for the embedded Type 3 alphabet. Character codes vary per page.
const alphabet = {
  "a3f01342e09969d3": "r",
  "2ae75c64048b7b2b": "T",
  "f0465147a8500d70": "a",
  "ee13883e1dffe5ba": "P",
  "776f203f8d23e2b1": "l",
  "7461d15b229216ce": "n",
  "31727fa416d9c47a": "M",
  "f39c2838c3122f85": "D",
  "f84cc006e80c2f88": "4",
  "4f6be63e2e131ec9": "c",
  "88dc7163e0fed7fb": "A",
  "2d5fbd79598fae22": "-",
  "c9153f509d14aa36": "s",
  "34d82c2fe4bea7d7": "u",
  "4c813613464470fe": "S",
  "c47dc71dfde37e4e": "2",
  "5f3b9da2a75ed071": "h",
  "b5b56475d4c91350": "N",
  "0785e9d15f2515f6": "B",
  "8951b15f5c7b5f10": "f",
  "0a1ce0474fafa5c4": "o",
  "2403f5a40fe1a3a4": "7",
  "07eb632c747b8a78": ":",
  "c32dc56496ed8991": "G",
  "1e6ce6a030cab9c4": "w",
  "437f3251d79c6e18": "*",
  "08466f3faa249f44": "3",
  "041d21a396103722": "q",
  "dda33304c98541a8": "i",
  "f8db0e1ca06fec51": ",",
  "8bfb2752b8c7bb9e": "x",
  "8df22fddc92e34f3": "V",
  "f07e840387419ecf": "b",
  "5b9d1856a97f29c1": "R",
  "7b170dd81735772a": ")",
  "18cc367f1ab9bdea": "0",
  "9ac5f309cacea923": "(",
  "4bb0f236475a3d79": "v",
  "a82ff7acc0dbeff9": "y",
  "7dcd79e434e112c3": "H",
  "941019be47f1fe48": "m",
  "de021746a93459b5": "6",
  "31b81fd4dc5b6d89": "1",
  "549208021735afb2": "5",
  "68423ec9c73d6167": "t",
  "39562f2f58c5cead": "p",
  "cc1b6063d62cac71": "d",
  "27359b847b6f71a6": "C",
  "2c003223d069c53f": "E",
  "0153546789722f0e": ".",
  "a32ceff760824449": "k",
  "ad8b6a400bc45497": "/",
  "b6c6a31d290c941c": "g",
  "1e47c0e01646bf0a": "9",
  "3fc28c23023c96c1": "F",
  "db47f45abe2a03c6": "J",
  "8f5b190a80779b30": "e",
  "1c9e6c6ae3d3082e": "O",
  "5963242b3d9aa4c8": "8",
  "24d1f1a16869d9c9": "Y",
  "21d3183522b5c26e": "I",
  "6a290f8f1cff927e": "U",
  "b68f1c632d9b3f0b": "z",
  "d8ce60e5bd48f2d6": "L",
  "24e845452d770dfb": "$",
  "9e14921c8a484b9c": "&",
  "be24b777019a3af9": "W"
};
function chars(s) {
  return s.replace(/\\([0-7]{1,3}|.)/gs,(_,c)=>/^\d/.test(c)?String.fromCharCode(parseInt(c,8)):({n:"\n",r:"\r",t:"\t",f:"\f",b:"\b"}[c]??c));
}
function table(text,font,stream) {
  const map={6:" "};
  for(const [,code,id] of font.matchAll(/\/(\d+)\s+(\d+) 0 R/g)){
    map[code]=alphabet[createHash("sha256").update(stream(id),"latin1").digest("hex").slice(0,16)];
  }
  const rows=[];
  for(const [,start,line] of text.matchAll(/0 1 -1 0 [\d.]+ ([\d.]+) Tm\s*\[ ([^\]]+) \] TJ/g)){
    const cells=[];
    let x=+start, part="",last=x;
    const flush=()=>{if(part.trim()) cells.push([Math.round(last),part.trim()]);part=""};
    for(const [item,raw] of line.matchAll(/\(((?:\\[\s\S]|[^\\)])*)\)|-?[\d.]+/g)){
      if(raw===undefined){
        if(+item < -300) flush();
        x-=Number(item)*0.008;
      } else for(const c of chars(raw)){
        part+=map[c.charCodeAt(0)]??"?";last=x;x+=8;
      }
    }
    flush();rows.push(cells);
  }
  return rows;
}
function statement(text,fonts,ref,stream){
  const maps={};
  for(const [,key,id] of fonts.matchAll(/\/(R\d+) (\d+) 0 R/g)){
    const cmap=ref(id).match(/\/ToUnicode\s*(\d+) 0 R/);
    if(!cmap) continue;
    const map=maps[key]={};
    for(const [,a,b,c] of stream(cmap[1]).matchAll(/<([\da-f]{2})><([\da-f]{2})><([\da-f]{4})>/gi)){
      for(let i=parseInt(a,16);i<=parseInt(b,16);i++)map[i]=String.fromCharCode(parseInt(c,16)+i-parseInt(a,16));
    }
  }
  let out="",map={};
  for(const [,font,s] of text.matchAll(/\/(R\d+) [\d.]+ Tf|\(((?:\\[\s\S]|[^\\)])*)\)/g)){
    if(font)map=maps[font]||{};
    else for(const c of chars(s))out+=map[c.charCodeAt(0)]??"";
  }
  return out.replace(/\s/g,"");
}
// Restricted reader for the CPA's classic, single-generation PDF exports.
// Ignore scripts, links, attachments and graphics. Limit decompression.
export function readPdf(bytes){
  const raw=Buffer.from(bytes).toString("latin1");
  if(!raw.startsWith("%PDF-") || raw.length>3000000 || raw.includes("/Encrypt"))throw Error("Unsupported PDF");
  const objects=new Map();
  for(const [,id,body] of raw.matchAll(/(?:^|\n)(\d+) 0 obj\b([\s\S]*?)endobj/g))if(!objects.has(id))objects.set(id,body);
  const ref=id=>objects.get(String(id))||"";
  let budget=24000000;
  function stream(id){
    const body=ref(id);
    const start=/\bstream\r?\n/.exec(body);
    if(!start || !body.includes("/FlateDecode") || budget<=0)throw Error("Unsupported stream");
    const b=inflateSync(Buffer.from(body.slice(start.index+start[0].length),"latin1"),{maxOutputLength:Math.min(5000000,budget)});
    budget-=b.length;
    return b.toString("latin1");
  }
  const pages=[];
  for(const page of objects.values()){
    if(!/\/Type\s*\/Page\b/.test(page))continue;
    if(pages.length>=20)throw Error("Too many pages");
    const resources=ref(page.match(/\/Resources\s*(\d+) 0 R/)?.[1])||page;
    const fonts=ref(resources.match(/\/Font\s*(\d+) 0 R/)?.[1]);
    const font=ref(fonts.match(/\/F0\s*(\d+) 0 R/)?.[1]);
    if(!page.includes("/Contents"))continue;
    const id=page.match(/\/Contents\s*(\d+) 0 R/)[1];
    if(font.includes("/Type3")){
      const ids=[...ref(id).matchAll(/(\d+) 0 R/g)].map(m=>m[1]);
      const main=ids.sort((a,b)=>ref(b).length-ref(a).length)[0]||id;
      pages.push(table(stream(main),font,stream));
    }else pages.push(statement(stream(id),fonts,ref,stream));
  }
  return pages;
}
