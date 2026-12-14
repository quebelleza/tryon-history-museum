const zone = "America/New_York";
const dateFormat = new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"});
const clock = new Intl.DateTimeFormat("en-US",{timeZone:zone,hour:"numeric",minute:"2-digit"});
export const museumDay = date => dateFormat.format(date);
const iso = d => d.toISOString().slice(0,10);
export const dayHref = date => "/admin/calendar?month="+date.slice(0,7)+"#day-"+date;
export function museumMonth(value, now=new Date()) {
  const today=museumDay(now);
  const month=typeof value==="string" && /^20\d\d-(0[1-9]|1[012])$/.test(value) ? value : today.slice(0,7);
  const [y,m]=month.split("-").map(Number);
  const first=new Date(Date.UTC(y,m-1,1));
  const next=iso(new Date(Date.UTC(y,m,1))).slice(0,7);
  const previous=iso(new Date(Date.UTC(y,m-2,1))).slice(0,7);
  const days=Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>iso(new Date(Date.UTC(y,m-1,i+1))));
  // First of month at midnight in Tryon, including March/November offset changes.
  const midnight=key=>{
    const parts=new Intl.DateTimeFormat("en-US",{timeZone:zone,timeZoneName:"longOffset"})
      .formatToParts(new Date(key+"-01T05:00:00Z"));
    return key+"-01T00:00:00"+parts.find(p=>p.type==="timeZoneName").value.slice(3);
  };
  return {month,today,days,previous,next,start:midnight(month),end:midnight(next),
    offset:first.getUTCDay(),title:first.toLocaleDateString("en-US",{timeZone:"UTC",month:"long",year:"numeric"})};
}

export function agenda(days,events) {
  const groups=new Map(days.map(day=>[day,[]]));
  for (const e of events) {
    if (!e.start) continue;
    const from=e.allDay?e.start:museumDay(new Date(e.start));
    const until=!e.end?from:e.allDay?iso(new Date(Date.parse(e.end)-1)):museumDay(new Date(Date.parse(e.end)-1));
    for (const day of days) {
      if(day<from || day>until) continue;
      let time="All day";
      if(!e.allDay) {
        time=day===from?clock.format(new Date(e.start)):"Continues";
        if(day===until && e.end) time+=" – "+clock.format(new Date(e.end));
        else if(day<until) time+=" onward";
      }
      groups.get(day).push({title:e.summary || "Museum event",location:e.location,time});
    }
  }
  return groups;
}
