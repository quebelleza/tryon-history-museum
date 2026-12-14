import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {attach,downloadFile,listFiles} from "../src/lib/grantFiles.mjs";
import {grantDetails,applyChange} from "../src/lib/treasurer.mjs";
import {financeAccess} from "../src/lib/peopleRules.mjs";

function storage(){
  const map=new Map();
  return {
    map,
    list(path){return {data:[...map.keys()].filter(k=>k.startsWith(path+"/")).sort().reverse().map(k=>({name:k.split("/").at(-1)}))};},
    download(path){return {data:map.get(path)};},
    upload(path,body,opts){
      assert.equal(opts.upsert,false);
      if(map.has(path))return {error:{statusCode:409}};
      map.set(path,new Blob([body]));
      return {error:null};
    },
    remove(paths){for(const path of paths)map.delete(path);}
  };
}
function form(kind="receipt",filename="test.pdf",data="%PDF-example"){
  const f=new FormData();
  f.set("kind",kind);
  f.set("file",new File([data],filename));
  f.set("note","Event");
  return f;
}
test("Legacy PCCF record displays split fields without editing original or balances",()=>{
  const existing={id:"abc",name:"PCCF: Free Community Events, Grant #20260360",amount:500000,received:90000,spent:90000};
  const g=grantDetails(existing);
  assert.equal(g.number,"20260360");
  assert.equal(g.name,"Free Community Events");
  assert.match(g.funder,/Polk County/);
  assert.equal(g.amount-g.spent,410000);
  assert.equal(existing.number,undefined);
  assert.equal(grantDetails({name:"Fund: Test"}).name,"Fund: Test");
  const state={grants:[existing]};
  const change={action:"grant",key:g.id,name:g.name,number:"001-2",funder:g.funder,owner:"Team",amount:"5000",spent:"900",received:"900",due:"2027-11-30",month:"2026-11"};
  applyChange(state,change);
  assert.equal(existing.number,"001-2");
  assert.equal(existing.id,g.id);
  assert.equal(existing.spent,90000);
  applyChange(state,{...change,number:""});
  assert.equal(existing.number,"");
});
test("Private grant archive isolates grants, validates content, prevents renamed duplicates and detects corruption",async()=>{
  const s=storage(),id=randomUUID(),other=randomUUID();
  const [doc]=await attach(s,id,form(),"user");
  assert.deepEqual(await listFiles(s,other),[]);
  await assert.rejects(downloadFile(s,other,doc.id));
  await assert.rejects(attach(s,id,form("award","different.pdf")),/already/);
  await assert.rejects(attach(s,id,form("award","x.pdf","bad")),/PDF/);
  await assert.rejects(attach(s,id,form("support","x.pdf","a".repeat(4000001))),/4 MB/);
  await assert.rejects(listFiles(s,"../"));
  const response=await downloadFile(s,id,doc.id);
  assert.match(response.headers.get("cache-control"),/no-store/);
  assert.equal(await response.text(),"%PDF-example");
  await attach(s,id,form("support","photo.jpg",Uint8Array.from([255,216,255,1])));
  assert.equal((await listFiles(s,id)).length,2);
  s.map.set("grant-files/"+id+"/originals/"+doc.id,new Blob(["altered"]));
  await assert.rejects(downloadFile(s,id,doc.id));
});
test("Concurrent uploads cannot overwrite the index or leave a collision duplicate",async()=>{
  const s=storage(),id=randomUUID();
  const result=await Promise.allSettled([attach(s,id,form()),attach(s,id,form())]);
  assert.equal(result.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(s.map.size,2);
});
test("Finance gate excludes regular board members",()=>{
  assert.equal(financeAccess({role:"board_member"}),false);
  assert.equal(financeAccess({role:"board_member",thm_finance:true}),true);
  assert.equal(financeAccess({role:"admin"}),true);
  assert.equal(financeAccess({role:"member",thm_finance:true}),false);
});
