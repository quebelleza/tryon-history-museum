import test from "node:test";
import assert from "node:assert/strict";
import {agenda,museumMonth,dayHref} from "../src/lib/museumMonth.mjs";
import {readFileSync} from "node:fs";

test("Calendar defaults to Tryon and crosses year and daylight saving boundaries",()=>{
  const m=museumMonth("invalid",new Date("2027-01-01T03:00:00Z"));
  assert.equal(m.month,"2026-12");
  assert.equal(m.next,"2027-01");
  assert.equal(museumMonth(m.next).previous,m.month);
  assert.equal(museumMonth("2028-02").days.length,29);
  assert.equal(museumMonth("2027-03").start,"2027-03-01T00:00:00-05:00");
  assert.equal(museumMonth("2027-03").end,"2027-04-01T00:00:00-04:00");
});
test("Multi-day events, exclusive end dates and docent shifts stay on museum days",()=>{
  const g=agenda(museumMonth("2026-12").days,[
    {allDay:true,start:"2026-11-30",end:"2026-12-03",summary:"Exhibit"},
    {start:"2026-12-02T23:00:00Z",end:"2026-12-03T05:00:00Z",summary:"Docent"}
  ]);
  assert.equal(g.get("2026-12-01").length,1);
  assert.equal(g.get("2026-12-02")[1].time,"6:00 PM – 12:00 AM");
  assert.equal(g.get("2026-12-03").length,0);
});
test("All dashboard calendar links stay inside THM",()=>{
  assert.equal(dayHref("2027-01-14"),"/admin/calendar?month=2027-01#day-2027-01-14");
  for(const path of ["components/AdminSidebar.jsx","app/api/admin/overview/route.js"]){
    const src=readFileSync(new URL("../src/"+path,import.meta.url),"utf8");
    assert.match(src,/\/admin\/calendar/);
    assert.doesNotMatch(src,/calendar\.google\.com|e\.htmlLink/);
  }
});
test("Month uses only the configured museum calendar and follows additional pages",async t=>{
  process.env.GOOGLE_CALENDAR_ID="museum@example.org";
  process.env.GCP_SERVICE_ACCOUNT_EMAIL="reader@example.org";
  process.env.GCP_AUDIENCE="test";
  const {fetchCalendarEvents,getCalendarSyncedAt}=await import("../src/lib/google-calendar.js");
  const requests=[];
  t.mock.method(globalThis,"fetch",async url=>{
    if(url.includes("sts.googleapis.com"))return Response.json({access_token:"test"});
    if(url.includes("iamcredentials.googleapis.com"))return Response.json({accessToken:"test",expireTime:"2099-01-01T00:00:00Z"});
    requests.push(new URL(url));
    return Response.json(requests.length===1?
      {items:[{summary:"Cancelled",status:"cancelled",start:{date:"2026-12-01"}}],nextPageToken:"next"}:
      {items:[{summary:"Board",start:{date:"2026-12-02"}}]});
  });
  const m=museumMonth("2026-12");
  const events=await fetchCalendarEvents(m.start,m.end,"test",true,"month");
  assert.deepEqual(events.map(e=>e.summary),["Board"]);
  assert.equal(requests.length,2);
  assert.ok(requests.every(u=>u.pathname.endsWith("/museum%40example.org/events")));
  assert.equal(requests[1].searchParams.get("pageToken"),"next");
  assert.equal(getCalendarSyncedAt(),null);
});
