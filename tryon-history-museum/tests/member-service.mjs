import test from "node:test";
import assert from "node:assert/strict";
import {directory} from "../src/lib/peopleRules.mjs";
import {roster,setService,serviceSnapshot} from "../src/lib/memberService.mjs";
import {isPrimaryAdmin} from "../src/lib/primaryAdmin.mjs";

test("Only a confirmed, designated administrator can manage access",()=>{
  const user={id:"one",email_confirmed_at:"today",app_metadata:{role:"admin"}};
  assert.ok(isPrimaryAdmin(user,"one"));
  assert.ok(!isPrimaryAdmin(user,"two"));
  assert.ok(!isPrimaryAdmin({...user,email_confirmed_at:null},"one"));
  for(const role of ["board_member","member"])
    assert.ok(!isPrimaryAdmin({...user,app_metadata:{role,thm_finance:true}},"one"));
});
const member={id:"m",first_name:"Sam",email:"sam@example.org",status:"expired"};
function fixture(m,volunteers=[],users=[]) {
  const rows=()=>directory([m],volunteers,users);
  const db={auth:{admin:{updateUserById(id,{app_metadata}){
    Object.assign(users.find(u=>u.id===id).app_metadata,app_metadata);
    return {data:{}};
  }}},from(table){
    const data=table==="members"?[m]:volunteers;
    let record;
    return {
      insert(v){record={...v,member_id:v.email?v.member_id:null};data.push(record);return this;},
      update(values){record=data[0];Object.assign(record,values);return this;},
      eq(){return this;},is(){return this;},select(){return this;},single(){return {data:record};}
    };
  }};
  const set=kind=>setService(db,rows(),"m",kind,serviceSnapshot(rows()[0]));
  return {rows,set};
}
for(const email of [member.email,null])test("Activate, retire and reactivate without duplicates "+(email?"with email":"without email"),async()=>{
  const volunteers=[];
  const {rows,set}=fixture({...member,email},volunteers);
  for(const kind of ["active","inactive","active"]) {
    assert.equal(await set(kind),null);
    assert.equal(volunteers.length,1);
    assert.equal(rows()[0].status,kind==="active"?"active":"expired");
    assert.equal(roster(rows(),{status:kind}).length,1);
  }
});
test("Unlinked board member appears in active volunteers, then returns to original status",async()=>{
  const {rows,set}=fixture({...member});
  assert.equal(await set("board"),null);
  assert.equal(roster(rows(),{status:"active",search:"sam"})[0].board,true);
  assert.equal(await set("none"),null);
  assert.equal(rows()[0].status,"expired");
});
test("Board and volunteer overlap once, with no automatic login grants",async()=>{
  const user={id:"u",app_metadata:{role:"member"}};
  const {rows,set}=fixture({...member,auth_user_id:"u"},[{id:"v",member_id:"m",status:"inactive",volunteer_areas:["docent"]}],[user]);
  assert.equal(await set("board"),null);
  assert.equal(user.app_metadata.role,"member");
  assert.equal(roster(rows(),{area:"docent",status:"active"}).length,1);
  Object.assign(user.app_metadata,{role:"board_member",thm_finance:true});
  assert.equal(await set("active"),null);
  assert.deepEqual(user.app_metadata,{role:"member",thm_board:false,thm_finance:false});
  assert.equal(rows()[0].service,"Volunteer");
});
test("Stale service and ambiguous email stop before a write",async()=>{
  const rows=directory([member],[{email:member.email,status:"new"}],[]);
  assert.match(await setService({},rows,"m","active",{}),/changed/);
  assert.match(await setService({},rows,"m","active",serviceSnapshot(rows[0])),/Another record/);
});
