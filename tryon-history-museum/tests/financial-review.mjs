import test from "node:test";
import assert from "node:assert/strict";
import {checkReport} from "../src/lib/boardReport.mjs";
import {matchCharge,readCharges} from "../src/lib/stripeReview.mjs";

const january = {income:100,expenses:20,dues:100,giving:0,grants:0,town:0,shop:0,refund:0,
  operating:300,exhibits:10,foundation:20,bank:330,escrow:0,ytdNet:80};
const report = {year:2030,months:[january]};
test("cumulative uploads preserve each month exactly once",()=>{
  assert.deepEqual(checkReport(report,report),report);
  const next = {...report,months:[january,{...january,ytdNet:160}]};
  assert.deepEqual(checkReport(next,report),next);
  assert.throws(()=>checkReport(report,next));
  assert.throws(()=>checkReport({...report,months:[{...january,escrow:10}]},report));
});
test("reject inconsistent amounts",()=>{
  for (const field of ["bank","dues","income","expenses","ytdNet"]) {
    assert.throws(()=>checkReport({...report,months:[{...january,[field]:99}]}));
  }
});
const c={id:"ch_test",payment_intent:"pi_test",paid:true,captured:true,status:"succeeded",currency:"usd",amount:6000,
  balance_transaction:{currency:"usd",fee:180,net:5820,amount:6000,status:"available"}};
const p={id:"one",stripe_payment_intent_id:"pi_test",amount:60,membership_fee:50,additional_donation:10,status:"completed"};
test("gross split and actual fee never imply a bank match",()=>{
  assert.deepEqual(matchCharge(c,[p]),{id:c.id,website:6000,gross:6000,dues:5000,gift:1000,fee:180,net:5820,status:"Matched · bank unverified"});
  assert.equal(matchCharge(c,[{...p,payment_type:"donation"}]).gift,6000);
});
test("review exceptions",()=>{
  assert.match(matchCharge(c,[]).status,/No website/);
  assert.match(matchCharge(c,[p,p]).status,/Duplicate/);
  assert.match(matchCharge({...c,amount_refunded:100},[p]).status,/refund/);
  assert.match(matchCharge({...c,disputed:true},[p]).status,/dispute/);
  assert.match(matchCharge(c,[{...p,additional_donation:2}]).status,/split/);
  assert.match(matchCharge({...c,balance_transaction:null},[p]).status,/balance/);
});
test("website only rows and cross-month matches",async()=>{
  const q={select(){return this},eq(){return this},gte(){return this},lt(){return this},
    in(k){return k==="status"?this:{data:[p]}},limit(){return {data:[{...p,id:"two",stripe_payment_intent_id:null}]}}};
  const result=await readCharges({charges:{list:()=>[c]}},{from:()=>q},{gte:1,lt:2});
  assert.equal(result.rows.length,2);
  assert.match(result.rows[0].status,/Matched/);
  assert.match(result.rows[1].status,/No charge/);
});


import {extract} from "../src/lib/cpaReport.mjs";
test("reject missing or unreadable packets",()=>{
  assert.throws(()=>extract([]));
  assert.throws(()=>extract(Array(3).fill(Buffer.from("%PDF-1.4"))));
});
test("expense categories must add up and preserve published months",()=>{
  const spending={Operations:10,Exhibits:0,Events:0,"Professional fees":0,Utilities:10,"Other expenses":0};
  const packet={year:2030,months:[{...january,spending}]};
  const prior=checkReport(packet);
  spending.Utilities=9;
  assert.throws(()=>checkReport(packet));
  spending.Events=1;
  assert.throws(()=>checkReport(packet,prior));
});
import {applyChange,dueDate} from "../src/lib/treasurer.mjs";
test("monthly reminders clamp dates and preserve past completions",()=>{
  const state={bills:[],done:{},grants:[]};
  const apply=input=>applyChange(state,{month:"2030-01",...input},"admin","abc","2030-01-01");
  apply({action:"bill",amount:"12.50",owner:"Team",name:"Phone",due:"2030-01-31"});
  assert.equal(dueDate(state.bills[0],"2030-02"),"2030-02-28");
  apply({action:"complete",key:"abc"});
  assert.ok(state.done["2030-01/abc"]);
  assert.ok(!state.done["2030-02/abc"]);
  apply({action:"grant",amount:"100",received:"80",spent:"1.25",owner:"Team",name:"Exhibit",due:"2030-02-01"});
  assert.equal(state.grants[0].received-state.grants[0].spent,7875);
});
