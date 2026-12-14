import test from "node:test";
import assert from "node:assert/strict";
import {attachInvitation,invitationProof} from "../src/lib/invitedMember.mjs";
process.env.SUPABASE_SERVICE_ROLE_KEY="synthetic-test-only";
const user={id:"new",email:"one@example.org",email_confirmed_at:"verified"};
const input={memberId:"1",token:"example",proof:invitationProof("1","new",user.email,"example")};
function fake({assigned=null,duplicate=false,other=null,race=false}={}){
  const member={id:"1",email:user.email,auth_user_id:assigned};
  const writes=[];
  return {writes,from(name){
    assert.equal(name,"members");
    let update=null;
    return {select(){return this},eq(){return this},ilike(){return this},is(key,value){assert.equal(key,"auth_user_id");assert.equal(value,null);return this},
      update(fields){update=fields;return this},
      maybeSingle(){return {data:other}},
      single(){
        if(duplicate || (race && update))return {error:true};
        if(update){writes.push(update);Object.assign(member,update);}
        return {data:member};
      }};
  }};
}
test("Verified setup links only the intended account, with no role or payment changes",async()=>{
  const db=fake();
  assert.equal(await attachInvitation(db,user,input),true);
  assert.equal(await attachInvitation(db,user,input),true);
  assert.deepEqual(db.writes,[{auth_user_id:user.id}]);
});
test("Invitation cannot be transferred between people or reused for a changed address",async()=>{
  const db=fake();
  for(const patch of [{id:"other"},{email:"two@example.org"},{email_confirmed_at:null}])
    assert.equal(await attachInvitation(db,{...user,...patch},input),false);
  for(const patch of [{memberId:"2"},{token:"changed"},{proof:null}])
    assert.equal(await attachInvitation(db,user,{...input,...patch}),false);
  assert.deepEqual(db.writes,[]);
});
test("Shared addresses, competing links and account changes require review",async()=>{
  for(const options of [{duplicate:true},{assigned:"other"},{other:{id:"2"}},{race:true}]){
    const db=fake(options);
    assert.equal(await attachInvitation(db,user,input),false);
    assert.deepEqual(db.writes,[]);
  }
});
