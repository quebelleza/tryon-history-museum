import test from "node:test";
import assert from "node:assert/strict";
import {directory, memberView, financeAccess, accessChange} from "../src/lib/peopleRules.mjs";
const m={id:"m",auth_user_id:"u",status:"expired",donor_class:"simone",last_payment_amount:123,unsubscribe_hash:"private"};
const run=(meta={},status="inactive",member=m)=>directory([member],[{member_id:"m",status}],[{id:"u",app_metadata:meta}])[0];
test("Board service includes membership even without active shifts",()=>{
  const row=run({role:"board_member"});
  assert.equal(row.status,"active");
  assert.equal(row.service,"Board");
  assert.equal(row.member.donor_class,"simone");
  assert.equal(row.member.status,"expired");
  assert.equal(run({role:"admin"}).board,false);
  assert.equal(run({role:"admin",thm_board:true}).board,true);
});
test("Service ends independently of payment and other service",()=>{
  assert.equal(run({role:"member",thm_board:false},"active").service,"Volunteer");
  for(const status of ["new","contacted","inactive"]){
    assert.equal(run({},status).status,"expired");
    assert.equal(run({},status,{...m,status:"active"}).status,"active");
  }
  assert.equal(memberView(run({},"active"),true).record_status,"expired");
});
test("Linked volunteers count once and unlinked volunteers stay separate",()=>{
  const rows=directory([m],[{member_id:"m",status:"inactive"},{member_id:"m",status:"active"},{member_id:null,status:"active"}],[]);
  assert.deepEqual(rows.map(r=>r.status),["active","active"]);
  assert.equal(rows[1].member,null);
});
test("Only explicitly authorized roles have financial tools",()=>{
  assert.equal(financeAccess({role:"admin"}),true);
  assert.equal(financeAccess({role:"board_member",thm_finance:true}),true);
  assert.equal(financeAccess({role:"board_member"}),false);
  assert.equal(financeAccess({role:"member",thm_finance:true,thm_board:true}),false);
  const row=memberView(run(),false);
  for(const key of ["last_payment_amount","auth_user_id","unsubscribe_hash"])assert.ok(!(key in row));
});
test("Prevent self demotion and remove financial permission on exit",()=>{
  const target={role:"member",board:false,finance:false};
  assert.equal(accessChange({role:"admin"},target,true),null);
  assert.equal(accessChange({}, {...target,finance:true},false),null);
  assert.equal(accessChange({}, {...target,role:"board_member"},false),null);
  assert.equal(accessChange({role:"board_member",thm_finance:true},target,false).thm_finance,false);
});
