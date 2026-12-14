import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {fetchCalendarEvents} from "@/lib/google-calendar";
import {agenda,dayHref,museumMonth} from "@/lib/museumMonth.mjs";

export const dynamic="force-dynamic";
export const metadata={title:"Museum Calendar | Tryon History Museum"};
const link="border border-[#d7cbc1] px-4 py-2 bg-[#fffdf9] text-[#73342b] font-semibold hover:underline";
const url=month=>"/admin/calendar?month="+month;

export default async function Calendar({searchParams}) {
  if (!(await verifyAdmin()).hasAdminAccess) redirect("/");
  const {today,month,days,start,end,next,previous,title,offset}=museumMonth((await searchParams).month);
  let events;
  try {
    events=await fetchCalendarEvents(start,end,(await headers()).get("x-vercel-oidc-token"),true,"month");
  } catch { events=null; }
  const groups=agenda(days,events || []);
  return <section className="p-4 md:p-10 font-body text-[#261c18] max-w-[1400px]">
    <a className="text-[#73342b] hover:underline" href="/admin/dashboard">← Museum overview</a>
    <h1 className="font-display text-4xl mt-6">Museum Calendar</h1>
    <p className="mt-2">Tryon History Museum · Events and docent shifts · Eastern time · Read only</p>
    <div className="my-6 flex flex-wrap items-center justify-between gap-4">
      <h2 className="font-display text-3xl">{title}</h2>
      <nav aria-label="Calendar month" className="flex gap-2 flex-wrap">
        <a className={link} href={url(previous)}>← Previous</a>
        <a className={link} href={dayHref(today)}>Today</a>
        <a className={link} href={url(next)}>Next →</a>
      </nav>
    </div>
    {!events ? <div role="alert" className="bg-[#fffdf9] p-6">
      The museum calendar couldn’t load. <a className="underline" href={url(month)}>Try again</a>
    </div> : <>
      <div className="grid grid-cols-7 gap-px bg-[#e1d7cc] border border-[#e1d7cc]">
        {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><div key={d} className="text-center text-white py-2 bg-[#73342b]">{d}</div>)}
        {days.map((day,i)=>{
          const list=groups.get(day);
          return <a key={day} href={list.length?"#day-"+day:undefined}
            id={list.length?undefined:"day-"+day} aria-current={day===today?"date":undefined}
            style={i===0?{gridColumnStart:offset+1}:undefined}
            className={"min-w-0 p-1 md:p-3 min-h-[55px] md:min-h-[106px] "+(day===today?"bg-[#f7ebca] ring-2 ring-inset ring-[#ac914d]":"bg-[#fffdf9]")+(list.length?" hover:bg-[#f8efde]":"")}>
            <span className="block font-semibold">{i+1}</span>
            {list.length>0 && <span className="block text-xs text-[#73342b] font-semibold md:hidden">● {list.length}</span>}
            {list.slice(0,2).map((e,j)=><span className="hidden md:block text-sm truncate mt-1 text-[#73342b]" key={j}>{e.title}</span>)}
            {list.length>2 && <span className="hidden md:block text-xs">+{list.length-2} more</span>}
          </a>;
        })}
      </div>
      <h2 className="font-display text-3xl mt-8 mb-4">Monthly agenda</h2>
      {!events.length && <p>No events are scheduled for {title}.</p>}
      {days.filter(d=>groups.get(d).length).map(day=><article id={"day-"+day} key={day}
        className="scroll-mt-6 bg-[#fffdf9] mb-4 border-l-4 border-[#b79d58] px-5 py-4 target:bg-[#fff7df]">
        <h3 className="text-xl font-display mb-2">{new Date(day+"T12:00:00Z").toLocaleDateString("en-US",{timeZone:"UTC",weekday:"long",month:"long",day:"numeric"})}</h3>
        {groups.get(day).map((e,i)=><div key={i} className="border-t border-[#eee6df] py-3 grid md:grid-cols-[14rem_1fr] gap-1">
          <span className="text-[#73342b]">{e.time}</span>
          <div className="break-words"><strong>{e.title}</strong>{e.location && <p>{e.location}</p>}</div>
        </div>)}
      </article>)}
    </>}
  </section>;
}
