export const money = cents => (cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
export const monthName = i => new Date(2000,i,1).toLocaleString("en-US",{month:"long"});
export function change(value,base,label){
  if(base==null)return "";
  if(value===base)return "Unchanged from "+label;
  const diff=value-base;
  const amount=base>0 && value>=0 ? (100*Math.abs(diff)/base).toFixed(1)+"%" : money(Math.abs(diff));
  return amount+(diff>0?" more than ":" less than ")+label;
}
export function history(report,prior,index){
  const series=[];
  for(let i=index-11;i<=index;i++){
    const year=report.year+(i<0?-1:0);
    const m=(i+12)%12;
    const row=(i<0?prior:report)?.months[m];
    if(row)series.push({year,m,income:row.income,expenses:row.expenses});
  }
  return series;
}
export function verifiedDetails(report,parsed){
  if(parsed.year!==report.year||parsed.months.length!==report.months.length)return null;
  for(const [i,m] of report.months.entries()){
    const fresh=parsed.months[i];
    for(const [key,v] of Object.entries(m)){
      if(key==="spending"){
        if(!Object.entries(v).every(([group,total])=>fresh.spending[group]===total))return null;
      }else if(fresh[key]!==v)return null;
    }
    if(!fresh.items||fresh.items.reduce((sum,item)=>sum+item.value,0)!==m.expenses)return null;
  }
  return parsed.months.map(m=>m.items);
}
export function grouped(items){
  const sums=new Map();
  for(const row of items) sums.set(row.label,(sums.get(row.label)||0)+row.value);
  return [...sums].sort((a,b)=>b[1]-a[1]);
}
