import test from "node:test";
import assert from "node:assert/strict";
import {issue,allowed,lastSetup,claim,sendSetup,DAY} from "../src/lib/setupWindow.mjs";
import {invitationProof} from "../src/lib/invitedMember.mjs";
process.env.SUPABASE_SERVICE_ROLE_KEY="test-only";
const member={id:"m",email:"one@example.org"};
const user={id:"user",email:member.email};
const now=Date.parse("2026-12-14T15:00:00Z");
const {record,url}=issue(member.id,user,now);
const pending={...user,app_metadata:{thm_setup:record}};
const p=new URL(url);
const params=new URLSearchParams(p.hash.slice(1));
const input={token:params.get("setup"),memberId:params.get("memberId"),proof:params.get("proof"),action:"open"};
test("24 hour window and local date, no token in query or stored receipt",()=>{
  assert.equal(p.search,"");
  assert.ok(!JSON.stringify(record).includes(input.token));
  assert.match(lastSetup(pending,"m").expires,/Dec 15, 2026.*10:00 AM EST/);
  assert.ok(allowed(pending,member,input,now+DAY-1));
  assert.ok(!allowed(pending,member,input,now+DAY));
  assert.ok(allowed(pending,member,{...input,action:"replace"},now+DAY));
  assert.ok(!allowed(pending,member,{...input,action:"replace"},now+30000));
});
test("Only current signed invite for the original unactivated person is accepted",()=>{
  const newer=issue(member.id,user,now+1);
  for(const u of [user,{...pending,last_sign_in_at:"done"},{...pending,id:"other"},
    {...pending,app_metadata:{...pending.app_metadata,role:"admin"}},
    {...pending,app_metadata:{thm_setup:newer.record}}])
    assert.equal(allowed(u,member,input,now+5000),false);
  assert.equal(allowed(pending,{...member,email:"other@example.org"},input,now+20),false);
  assert.equal(allowed(pending,member,{...input,proof:"x"},now+20),false);
});
test("Signed legacy link supports replacement but cannot initiate a new session",()=>{
  const old={memberId:"m",token:"old",proof:invitationProof("m",user.id,user.email,"old")};
  assert.ok(allowed(user,member,{...old,action:"replace"}));
  assert.ok(!allowed(user,member,{...old,action:"open"}));
  assert.ok(!allowed(pending,member,{...old,action:"replace"}));
});
test("Simultaneous clicks can only claim a link once",async()=>{
  const used=new Set();
  const store={upload:async(path,body,opt)=>{
    assert.equal(opt.upsert,false);assert.equal(body,"used");
    if(used.has(path))return {error:true};
    used.add(path);return {};
  }};
  assert.deepEqual(await Promise.all([claim(store,"one"),claim(store,"one")]),[true,false]);
});
test("Only record invitations accepted for sending, preserve last receipt on failure",async()=>{
  let saved;
  const db={storage:{getBucket:async()=>({data:{public:false}}),from:()=>({})},
    auth:{admin:{updateUserById:async(_,data)=>{saved=data;return {}}}}};
  await assert.rejects(sendSetup(db,user,member,async()=>false));
  assert.equal(saved,undefined);
  const result=await sendSetup(db,user,member,async(link,expires)=>link.includes("/activate#") && Boolean(expires));
  assert.equal(result.sent,lastSetup(saved,"m").sent);
  assert.deepEqual(Object.keys(saved.app_metadata),["thm_setup"]);
});
