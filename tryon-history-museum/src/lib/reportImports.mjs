import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {checkReport} from "./boardReport.mjs";
import {parseDocument,slot,utilityChecks} from "./cpaReport.mjs";

export const hash=data=>createHash("sha256").update(data).digest("hex");
export const titles={summary:"Financial statements",activity:"Profit and loss",balance:"Balance sheet",other:"Supporting PDF"};
export const emptyIndex=()=>({version:0,months:{},documents:[],warnings:[]});
export async function currentIndex(store){
  const list=await store.list("imports",{limit:1,sortBy:{column:"name",order:"desc"}});
  if(list.error)throw Error("Cannot read versions");
  if(!list.data.length)return null;
  const file=await store.download("imports/"+list.data[0].name);
  if(file.error)throw Error("Cannot read report history");
  const state=JSON.parse(await file.data.text());
  if(!state.version||!state.months||!Array.isArray(state.documents))throw Error("Invalid version");
  return state;
}
export function figures(row){
  const a=row.activity,b=row.balance,s=row.summary;
  return {income:a?.income??s?.income,expenses:a?.expenses??s?.expenses,
    net:a?a.income-a.expenses:s?.net,bank:b?.bank??s?.bank,ytdNet:a?.ytdNet??b?.ytdNet,
    rounded:Boolean(s&&(!a||(!b&&s.bank!=null)))};
}
export function fullYears(index){
  const years={};
  for(const period of Object.keys(index.months).sort()){
    const {activity,balance}=index.months[period];
    if(!activity||!balance)continue;
    const year=+period.slice(0,4);
    const months=years[year]??=[];
    if(months.length+1!==+period.slice(5))throw Error("Missing month");
    months.push({...activity,...balance});
  }
  for(const [year,months] of Object.entries(years))checkReport({year:+year,months});
  return years;
}
function conflict(period){
  throw new RangeError("The figures for "+period+" disagree with another report. Check the originals with the CPA. Nothing was saved.");
}
function validate(index){
  for(const [period,row] of Object.entries(index.months)){
    const {activity:a,balance:b,summary:s}=row;
    if(a&&b&&a.ytdNet!==b.ytdNet)conflict(period);
    if(s){
      const detailed=figures({activity:a,balance:b});
      for(const k of ["income","expenses","net","bank"]){
        if(s[k]!=null && detailed[k]!=null && Math.abs(s[k]-detailed[k])>(s[k]%100===0?50:0))conflict(period);
      }
    }
    const n=+period.slice(5),year=+period.slice(0,4);
    const prev=n===1?0:index.months[slot(year,n-1)]?.balance?.ytdNet;
    if(b&&s&&prev!=null&&Math.abs(b.ytdNet-prev-s.net)>50)conflict(period);
  }
  fullYears(index);
}
function merge(index,doc){
  const {year,n,kind}=doc;
  const rows=kind==="summary"?[doc.summary]:doc.months;
  let added=0;
  for(const [i,value] of rows.entries()){
    const period=slot(year,kind==="summary"?n:i+1);
    const month=index.months[period]??={};
    if(month[kind]){
      if(!isDeepStrictEqual(month[kind],value))conflict(period);
    }else{
      month[kind]=value;
      added++;
    }
  }
  return added;
}
// Bootstrap from the original immutable packets once. Fail closed if a legacy
// file is missing or a fresh reading differs from what the board approved.
export async function loadForImport(store){
  const current=await currentIndex(store);
  if(current)return current;
  const index=emptyIndex();
  const archive=await store.list("",{limit:1000});
  if(archive.error||archive.data.length>=1000)throw Error("Archive unavailable");
  for(const {name} of archive.data.filter(f=>/^\d{4}-\d{2}\.json$/.test(f.name))){
    const packet=JSON.parse(await (await store.download(name)).data.text());
    const period=name.slice(0,7);
    for(const i of [0,1,2]){
      const path=packet.folder+"/"+i+".pdf";
      const bytes=Buffer.from(await (await store.download(path)).data.arrayBuffer());
      const doc=parseDocument(bytes);
      if(slot(doc.year,doc.n)!==period)throw Error("Legacy period mismatch");
      merge(index,doc);
      index.documents.push({id:hash(bytes),kind:doc.kind,period,path,approvedAt:packet.approvedAt});
    }
    for(const text of packet.warnings||[])index.warnings.push({period,text});
    const rows=fullYears(index)[packet.year];
    if(!isDeepStrictEqual(checkReport(packet),checkReport({year:packet.year,months:rows.slice(0,packet.months.length)})))throw Error("Legacy verification failed");
  }
  validate(index);
  return index;
}
export function planImport(previous,inputs){
  const state=structuredClone(previous),pending=[],review=[],statements=[];
  for(const {bytes,name} of inputs){
    const id=hash(bytes);
    if(state.documents.some(f=>f.id===id)){
      review.push({name,status:"Already included · skipped"});continue;
    }
    let doc;
    try{doc=parseDocument(bytes);}catch{
      doc={kind:"other"};
    }
    const kind=doc.kind,period=kind==="other"?null:slot(doc.year,doc.n);
    if(period&&!merge(state,doc)){
      review.push({name,period,status:"Matching figures · skipped"});continue;
    }
    if(kind==="summary")statements.push(doc);
    const record={id,kind,period,name,path:"documents/"+id+".pdf"};
    state.documents.push(record);
    pending.push({record,bytes});
    review.push({name,period,status:period?titles[kind]:"Could not verify this layout · archive only, no financial changes"});
  }
  validate(state);
  for(const {year,n,pages} of statements){
    const period=slot(year,n);
    const rows=Array.from({length:n},(_,i)=>state.months[slot(year,i+1)]?.activity);
    if(rows.every(Boolean)){
      const budget=pages.join("").split("Budgetvs.Actual")[1];
      for(const [field,marker] of [["income","TotalIncome"],["expenses","TotalExpenses"]]){
        const dollars=Math.round(rows.reduce((s,m)=>s+m[field],0)/100).toLocaleString("en-US");
        if(budget?.includes(marker)&&!budget.includes(marker+dollars))conflict(period);
      }
    }
    for(const text of utilityChecks(pages,year,n,rows))state.warnings.push({period,text});
  }
  const changes=Object.keys(state.months).sort().filter(p=>!previous.months[p]||!isDeepStrictEqual(figures(state.months[p]),figures(previous.months[p]))||Boolean(state.months[p].activity)!==Boolean(previous.months[p].activity)||Boolean(state.months[p].balance)!==Boolean(previous.months[p].balance))
    .map(period=>({period,existing:!!previous.months[period],...figures(state.months[period])}));
  const warnings=state.warnings.slice(previous.warnings.length);
  const digest=hash(JSON.stringify([previous.version,inputs.map(x=>hash(x.bytes)),review,changes,warnings]));
  return {state,pending,preview:{review,changes,warnings,digest,count:pending.length}};
}
export async function commitImport(store,plan,userId){
  const {state,pending}=plan;
  if(!pending.length)throw Error("No new reports");
  const approvedAt=new Date().toISOString();
  for(const {record,bytes} of pending){
    const upload=await store.upload(record.path,bytes,{contentType:"application/pdf",upsert:false});
    if(upload.error){
      const prior=await store.download(record.path);
      if(prior.error||hash(Buffer.from(await prior.data.arrayBuffer()))!==record.id)throw Error("Archive unavailable");
    }
    Object.assign(record,{approvedBy:userId,approvedAt});
  }
  // Concurrent approvals target the same immutable version. Only one wins.
  state.version++;
  const file="imports/"+String(state.version).padStart(10,"0")+".json";
  const result=await store.upload(file,JSON.stringify(state),{contentType:"application/json",upsert:false});
  if(result.error)throw Error("Review latest version");
}
