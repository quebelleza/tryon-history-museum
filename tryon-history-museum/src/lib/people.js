import {lastSetup} from "./setupWindow.mjs";
import { directory, memberView, loginOptions } from "./peopleRules.mjs";

async function readPages(load) {
  const rows = [];
  for (let page=0; ; page++) {
    const {data,error} = await load(page);
    if (error) throw new Error("Unable to verify the people directory.");
    rows.push(...data);
    if (data.length < 200) return rows;
  }
}

export function listAccounts(db){
  return readPages(async i => {
    const {data,error} = await db.auth.admin.listUsers({page:i+1,perPage:200});
    return {data:data?.users,error};
  });
}

export async function people(db, includeOptions=false) {
  const table = (name, fields) => readPages(i => db.from(name).select(fields)
    .order("id").range(i*200,i*200+199));
  const [members, volunteers, users] = await Promise.all([
    table("members","*"),
    table("volunteers","id,member_id,full_name,email,status,volunteer_areas,phone,created_at,hours_per_month"),
    listAccounts(db)
  ]);
  const rows = directory(members,volunteers,users);
  if (includeOptions) {
    const lookup = loginOptions(members,users);
    const byId=new Map(users.map(u=>[u.id,u]));
    for (const row of rows) {
      if (row.member && (!row.member.auth_user_id || (row.user && (!row.user.last_sign_in_at || !row.user.email_confirmed_at))))
        row.setup = lookup(row.member);
      if(row.member)row.invitation=lastSetup(row.user || byId.get(row.setup?.id),row.member.id);
    }
  }
  return rows;
}

export async function memberRows(db, admin=false) {
  return (await people(db)).filter(r=>r.member).map(r=>memberView(r,admin));
}
