import test from "node:test";
import assert from "node:assert/strict";
import {inAudience,holdReason} from "../src/lib/invitations.mjs";
import {directory,loginOptions} from "../src/lib/peopleRules.mjs";
test("Audience rules include service membership and fail closed for unknown groups",()=>{
  const rows=directory([{id:1,status:"expired",member_label:"board_member"},{id:2,status:"expired"},{id:3,status:"expiring_soon"},{id:4,status:"expired"}],[{member_id:2,status:"active"}],[]);
  for(const [scope,ids] of [["board",[1]],["service",[1,2]],["active",[1,2,3]],["all",[1,2,3,4]],["invalid",[]]])
    assert.deepEqual(rows.filter(r=>inAudience(r,scope)).map(r=>r.member.id),ids);
});
test("Bulk invitations exclude existing, pending, ambiguous and missing logins",()=>{
  const member={email:"one@example.org"}, user={id:"1",email:member.email};
  const reason=(members,users)=>holdReason({member,setup:loginOptions(members,users)(member)});
  assert.equal(reason([member],[]),null);
  assert.ok(reason([member,member],[]));
  assert.ok(reason([member],[user]));
  assert.ok(reason([member],[{...user,last_sign_in_at:"yes",email_confirmed_at:"yes"}]));
  assert.ok(holdReason({member:null}));
  assert.ok(holdReason({member:{auth_user_id:"1"},user}));
  assert.ok(holdReason({member,setup:{action:"invite",email:"invalid"}}));
});
