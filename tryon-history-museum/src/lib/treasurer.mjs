export const checklist=[
  "Record deposits and collect receipts",
  "Confirm bills and reimbursements",
  "Review online payments and processing fees",
  "Reconcile bank statements and transfers",
  "Check restricted spending and grant deadlines",
  "Send the monthly documents to the CPA",
  "Review and publish the CPA reports",
  "Confirm Town of Tryon monthly subsidy deposit ($500 expected)"
];
export function dueDate(bill,month){
  const [y,m]=month.split("-").map(Number);
  return month+"-"+String(Math.min(Number(bill.start.slice(-2)),new Date(y,m,0).getDate())).padStart(2,"0");
}
function cents(value){
  if(!/^\d{1,8}(\.\d\d?)?$/.test(value))throw Error("Amount");
  return Math.round(Number(value)*100);
}
function valid(value){
  return typeof value==="string" && value.trim().length>0 && value.length<=120;
}
export function applyChange(state,form,user,id,now){
  const {action,month,key,name,owner,due,amount,received,spent}=form;
  if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))throw Error("Month");
  if(action==="resolve"||action==="reopen"){
    if(!/^[a-f0-9]{64}$/.test(key))throw Error("Unknown question");
    state.resolutions??={};
    if(action==="resolve"){
      if(!valid(form.note))throw Error("Resolution required");
      state.resolutions[key]={note:form.note.trim(),user,at:now};
    }else delete state.resolutions[key];
    return;
  }
  if(action==="complete"){
    if(!checklist.some((_,i)=>key==="task"+i) && !state.bills.some(b=>b.id===key))throw Error("Unknown task");
    const slot=month+"/"+key;
    if(state.done[slot]) delete state.done[slot];
    else state.done[slot]={user,at:now};
    return;
  }
  if(action==="retire"){
    const bill=state.bills.find(b=>b.id===key);
    if(!bill || month<bill.start.slice(0,7))throw Error("Bill");
    bill.stop=month;
    return;
  }
  if(!valid(name)||!valid(owner)||!/^20\d\d-\d\d-\d\d$/.test(due)||new Date(due).toISOString().slice(0,10)!==due)throw Error("Details");
  if(action==="bill"){
    if(state.bills.some(b=>b.name.toLowerCase()===name.trim().toLowerCase()&&!b.stop))throw Error("Duplicate");
    state.bills.push({id,name:name.trim(),owner,start:due,amount:cents(amount)});
  } else if(action==="grant"){
    const funder=(form.funder??"").trim();
    const number=(form.number??"").trim().replace(/^#\s*/,"");
    if(funder.length>120 || number.length>120 || (number && !funder))throw Error("Funder");
    const entry={id:key||id,name:name.trim(),funder,number,owner,due,amount:cents(amount),received:cents(received),spent:cents(spent)};
    if(key){
      const prior=state.grants.find(g=>g.id===key);
      if(!prior)throw Error("Grant");
      Object.assign(prior,entry);
    }else state.grants.push(entry);
  }else throw Error("Action");
}

// Only split the explicit legacy convention. Opening a record never writes it.
export function grantDetails(g={}) {
  if (Object.hasOwn(g,"funder")) return g;
  const match=/^PCCF:\s*(.+),\s*Grant\s*#(\d+)$/i.exec(g.name || "");
  return match ? {...g,funder:"Polk County Community Foundation (PCCF)",name:match[1].trim(),number:match[2]} : g;
}
