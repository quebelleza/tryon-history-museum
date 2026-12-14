import {readPdf} from "./cpaReader.mjs";
import {checkReport,expenseGroups} from "./boardReport.mjs";
const names="January February March April May June July August September October November December".split(" ");
const sum=arr=>arr.reduce((a,b)=>a+b,0);
const income={41000:"dues",42000:"giving",42020:"giving",42040:"giving",42060:"giving",43010:"grants",45030:"town",46000:"shop",46020:"shop",47000:"refund"};
function requireMatch(ok){if(!ok)throw Error("Report mismatch")}
function columns(pages,year,n,isPL,labels={}){
  const result={};
  for(const page of pages){
    const idx=page.findIndex(r=>r[0]?.[1]==="Jan "+year);
    requireMatch(idx>=0);
    const header=page[idx];
    requireMatch(header.length===n+Number(isPL) && names.slice(0,n).every((m,i)=>header[i][1]===m.slice(0,3)+" "+year));
    if(isPL)requireMatch(header.at(-1)[1]==="Total");
    let key;
    for(const cells of page.slice(idx+1)){
      for(const [x,value] of cells){
        if(x<header[0][0]-15){
          key=value.match(/^\d{5}\b/)?.[0]||value;
          requireMatch(!Object.hasOwn(result,key));
          if(/^6\d{4}$/.test(key))labels[key]=value.slice(5).trim()||key;
          result[key]=Array(header.length).fill(null);
        } else {
          const i=header.findIndex(([end])=>Math.abs(end-x)<12);
          requireMatch(key && i>=0 && result[key][i]===null && /^\(?\$?[\d,]+\.\d\d\)?$/.test(value));
          result[key][i]=Number(value.replace(/[^\d]/g,""))*(value.startsWith("(")?-1:1);
        }
      }
    }
  }
  if(isPL)for(const values of Object.values(result)){
    const total=values.pop();
    requireMatch(sum(values)===(total??0));
  }
  return result;
}
export function extract(files,includeItems=false){
  requireMatch(files.length===3);
  const docs=files.map(readPdf);
  const pl=docs.find(d=>d[0]?.[0]?.[0]?.[1]==="Profit and Loss");
  const bs=docs.find(d=>d[0]?.[0]?.[0]?.[1]==="Balance Sheet");
  const statements=docs.find(d=>typeof d[0]==="string" && d[0].startsWith("FinancialStatements"));
  requireMatch(pl && bs && statements);
  const [,label,day,y]=statements[0].match(/periodended([A-Za-z]+)(\d{1,2}),(20\d\d)/);
  const year=Number(y), n=names.indexOf(label)+1;
  requireMatch(n>0 && +day===new Date(year,n,0).getDate());
  requireMatch(bs[0][1][0][1]==="As of "+label.slice(0,3)+" "+day+", "+y);
  const months=tableRows(pl,bs,year,n);
  const end=months.at(-1), text=statements.join("");
  function verify(marker,cents){
    const value=text.split(marker)[1]?.match(/^\$?([\d,]+)/)?.[1];
    requireMatch(value && Math.abs(Number(value.replaceAll(",",""))*100-cents)<=50);
  }
  verify("TotalIncome",end.income);
  verify("TotalExpenses",end.expenses);
  verify("TotalBankAccounts",end.bank);
  const ytd=text.split("Budgetvs.Actual")[1];
  for(const [key,marker] of [["income","TotalIncome"],["expenses","TotalExpenses"]]){
    const dollars=Math.round(sum(months.map(m=>m[key]))/100).toLocaleString("en-US");
    requireMatch(ytd?.includes(marker+dollars));
  }
  const report=checkReport({year,months});
  const warnings=utilityChecks(statements,year,n,months);
  if(includeItems) report.months.forEach((m,i)=>{m.items=months[i].items;});
  return {...report,warnings};
}
function tableRows(pl,bs,year,n){  const labels={};
  const activity=pl?columns(pl,year,n,true,labels):{}, balance=bs?columns(bs,year,n,false):{};
  const foundation=Object.keys(balance).find(k=>k.startsWith("Foundation Che"));
  const months=Array.from({length:n},(_,i)=>{
    const get=k=>balance[k]?.[i]??0;
    const operating=get("10000"), exhibits=get("10050"), checking=get(foundation);
    if(bs)requireMatch(balance["10000"]?.[i]!=null && balance["Net Income"]?.[i]!=null);
    for(const k of ["10500","10700","Cash on Hand"])requireMatch(!get(k));
    const row={items:[],operating,exhibits,foundation:checking,escrow:get("Escrow"),bank:operating+exhibits+checking,
      ytdNet:get("Net Income"),income:0,expenses:0,dues:0,giving:0,grants:0,town:0,shop:0,refund:0,
      spending:Object.fromEntries(expenseGroups.map(k=>[k,0]))};
    for(const [code,values] of Object.entries(activity)){
      const v=values[i];
      if(!v)continue;
      if(income[code]){row[income[code]]+=v;row.income+=v;}
      else {
        requireMatch(/^6\d{4}$/.test(code));
        const group=({"600":"Operations","610":"Professional fees","650":"Exhibits","661":"Events","670":"Utilities"})[code.slice(0,3)]||"Other expenses";
        row.items.push({group,label:labels[code],value:v});
        row.spending[group]+=v;row.expenses+=v;
      }
    }
    return row;
  });
  return months;
}

export function utilityChecks(statements,year,n,months){
  const y=String(year);
  const warnings=[];
  const seen=new Map();
  const utilities=statements.find(page=>page.includes("UtilitiesDetail"))||"";
  for(const [,m,d,yy,payee,amount] of utilities.matchAll(/(\d\d)\/(\d\d)\/(\d{4})(DukeEnergy|EnbridgeGas-NC|TryonWaterBill).{0,160}?67000Utilities([\d,]+\.\d\d)/g)){
    if(+m!==n||yy!==y)continue;
    const key=payee+"-"+amount;
    const date=m+"/"+d;
    if(seen.has(key))warnings.push("Check "+payee.replace(/([a-z])([A-Z])/g,"$1 $2")+" invoices. The same amount ($"+amount+") appears on "+seen.get(key)+" and "+date+".");
    seen.set(key,date);
  }
  const detail=utilities.match(/TOTAL\$([\d,]+\.\d\d)/)?.[1];
  if(detail && months?.every(m=>m?.spending)){
    const difference=sum(months.map(m=>m.spending.Utilities))-Math.round(Number(detail.replaceAll(",",""))*100);
    if(difference)warnings.push("The utility detail and year-to-date utility expense differ by $"+(Math.abs(difference)/100).toFixed(2)+". Check which accounts the detail includes.");
  }
  return warnings;
}

export const slot=(year,n)=>year+"-"+String(n).padStart(2,"0");
const cents=s=>Number(s.replace(/[^\d]/g,""))*(s.includes("(")||s.includes("-")?-1:1)*(s.includes(".")?1:100);
export function parseDocument(bytes){
  const pages=readPdf(bytes);
  const title=pages[0]?.[0]?.[0]?.[1];
  if(title==="Balance Sheet"||title==="Profit and Loss"){
    const pl=title==="Profit and Loss";
    const header=pages[0].find(r=>/^Jan 20\d\d$/.test(r[0]?.[1]));
    const n=header.length-Number(pl),year=Number(header[0][1].slice(-4));
    requireMatch(n>=1&&n<=12);
    const rows=tableRows(pl?pages:null,pl?null:pages,year,n);
    let net=0;
    const months=rows.map(r=>{
      if(!pl){
        const {operating,exhibits,foundation,escrow,bank,ytdNet}=r;
        return {operating,exhibits,foundation,escrow,bank,ytdNet};
      }
      const {income,expenses,dues,giving,grants,town,shop,refund,spending,items}=r;
      net+=income-expenses;
      return {income,expenses,dues,giving,grants,town,shop,refund,spending,items,ytdNet:net};
    });
    return {kind:pl?"activity":"balance",year,n,months};
  }
  requireMatch(typeof pages[0]==="string"&&pages[0].startsWith("FinancialStatements"));
  const [,month,day,y]=pages[0].match(/periodended([A-Za-z]+)(\d{1,2}),(20\d\d)/);
  const year=+y,n=names.indexOf(month)+1;
  requireMatch(n>0 && +day===new Date(year,n,0).getDate());
  const text=pages.join("").split("Budgetvs.Actual")[0];
  requireMatch(text.includes("StatementofFinancialActivity"+month+y));
  function amount(marker){
    const match=text.split(marker)[1]?.match(/^\$?(\(?-?[\d,]+(?:\.\d{2})?\)?)/);
    requireMatch(match);
    return cents(match[1]);
  }
  const income=amount("TotalIncome"),expenses=amount("TotalExpenses"),net=amount("NETOPERATINGINCOME");
  requireMatch(Math.abs(income-expenses-net)<=100);
  const summary={income,expenses,net};
  if(text.includes("TotalBankAccounts"))summary.bank=amount("TotalBankAccounts");
  return {kind:"summary",year,n,summary,pages};
}
