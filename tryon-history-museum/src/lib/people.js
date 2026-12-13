import { directory, memberView } from "./peopleRules.mjs";

async function readPages(load) {
  const rows = [];
  for (let page=0; ; page++) {
    const {data,error} = await load(page);
    if (error) throw new Error("Unable to verify the people directory.");
    rows.push(...data);
    if (data.length < 200) return rows;
  }
}

export async function people(db) {
  const table = (name, fields) => readPages(i => db.from(name).select(fields)
    .order("id").range(i*200,i*200+199));
  const [members, volunteers, users] = await Promise.all([
    table("members","*"),
    table("volunteers","id,member_id,full_name,email,status,volunteer_areas"),
    readPages(async i => {
      const {data,error} = await db.auth.admin.listUsers({page:i+1,perPage:200});
      return {data:data?.users,error};
    })
  ]);
  return directory(members,volunteers,users);
}

export async function memberRows(db, admin=false) {
  return (await people(db)).filter(r=>r.member).map(r=>memberView(r,admin));
}
