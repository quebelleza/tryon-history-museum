import {randomBytes,createHash,timingSafeEqual} from "node:crypto";
import {invitationProof} from "./invitedMember.mjs";

export const DAY=86400000;
const digest=s=>createHash("sha256").update(s).digest("hex");
const norm=email=>email?.trim().toLowerCase();
export const eastern=ms=>new Date(ms).toLocaleString("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});

export function eligible(user,email){
  return !!user?.id && !!email && norm(user.email)===norm(email) && !user.last_sign_in_at &&
    (!user.app_metadata?.role || user.app_metadata.role==="member");
}

export function issue(memberId,user,now=Date.now()){
  if(!eligible(user,user.email))throw Error("Not eligible");
  const token=randomBytes(32).toString("hex");
  const proof=invitationProof(memberId,user.id,user.email,token);
  const record={memberId:String(memberId),hash:digest(token),sentAt:now,expires:now+DAY};
  const url="https://www.tryonhistorymuseum.org/activate#"+new URLSearchParams({setup:token,proof,memberId,uid:user.id});
  return {record,url};
}

export function allowed(user,member,input,now=Date.now()){
  if(!member || !eligible(user,member.email) || (member.auth_user_id && member.auth_user_id!==user.id) ||
    typeof input?.token!=="string" || !input.token || input.token.length>256 ||
    String(member.id)!==input.memberId || typeof input.proof!=="string" || !/^[a-f0-9]{64}$/.test(input.proof))return false;
  if(!timingSafeEqual(Buffer.from(input.proof),Buffer.from(invitationProof(member.id,user.id,user.email,input.token))))return false;
  const record=user.app_metadata?.thm_setup;
  if(input.action==="replace"){
    // A signed legacy invitation may request a replacement, never a session.
    if(!record)return true;
    return record.hash===digest(input.token) && now>=record.sentAt+60000;
  }
  return input.action==="open" && record?.memberId===input.memberId && record.hash===digest(input.token) &&
    now>=record.sentAt && now<record.expires && now<record.sentAt+DAY;
}

// Storage's insert-only constraint guards concurrent clicks. No email or login credential is stored here.
export async function claims(db){
  const name="thm-login-receipts";
  let bucket=await db.storage.getBucket(name);
  if(bucket.error){
    await db.storage.createBucket(name,{public:false});
    bucket=await db.storage.getBucket(name);
  }
  if(bucket.error || bucket.data?.public!==false)throw Error("Private storage unavailable");
  return db.storage.from(name);
}

export async function claim(store,key){
  const result=await store.upload(digest(key)+".txt","used",{upsert:false,contentType:"text/plain"});
  return !result.error;
}

export function lastSetup(user,memberId){
  const r=user?.app_metadata?.thm_setup;
  if(r?.memberId===String(memberId) && r.sentAt)
    return {sent:eastern(r.sentAt),expires:eastern(r.expires),expired:r.expires<=Date.now()};
  const legacy=user?.invited_at;
  if(!legacy)return null;
  const latest=!user.last_sign_in_at && user.recovery_sent_at>legacy?user.recovery_sent_at:legacy;
  return {created:eastern(latest)};
}

export async function sendSetup(db,user,member,deliver){
  if(!eligible(user,member.email) || (member.auth_user_id && member.auth_user_id!==user.id))throw Error("Check login");
  await claims(db);
  const {url,record}=issue(member.id,user);
  const accepted=await deliver(url,eastern(record.expires));
  if(!accepted)throw Error("Mail not confirmed");
  const saved=await db.auth.admin.updateUserById(user.id,{app_metadata:{thm_setup:record}});
  if(saved.error)throw Error("Could not finalize invitation");
  return {sent:eastern(record.sentAt),expires:eastern(record.expires)};
}
