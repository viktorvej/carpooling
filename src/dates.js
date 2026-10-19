// Veckodagarna i ordning från måndag, och namnen per getDay().
export const weekdays=["Måndag","Tisdag","Onsdag","Torsdag","Fredag","Lördag","Söndag"];
export const dayNames={0:"Söndag",1:"Måndag",2:"Tisdag",3:"Onsdag",4:"Torsdag",5:"Fredag",6:"Lördag"};
export const dayName=date=>dayNames[new Date(date+"T00:00:00").getDay()];

// En träning räknas som genomförd (flyttas till historiken och fryses) en stund efter att den slutat.
export const DONE_AFTER_MINUTES=30;
export function fmtTime(hhmm){return hhmm.replace(":",".")}
export function isDone(x,now){
  const end=new Date(`${x.date}T${x.end ?? "23:59"}:00`);
  return now.getTime()>=end.getTime()+DONE_AFTER_MINUTES*60e3;
}

// Lokal tid, inte toISOString() som räknar i UTC och ger föregående dag i Sverige.
export function isoDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export function monday(d){const x=new Date(d); const n=(x.getDay()+6)%7; x.setDate(x.getDate()-n); x.setHours(0,0,0,0); return x}
// Kommande vecka låses efter torsdagens träning (från fredag 00.00), så att förarna kan planera i förväg.
// Träningar före det returnerade datumet (måndagen efter den låsta veckan) är låsta.
export function lockedUntil(now){const d=new Date(now); d.setDate(d.getDate()+3); const m=monday(d); m.setDate(m.getDate()+7); return isoDate(m)}
export function fmt(date){return new Date(date+"T00:00:00").toLocaleDateString("sv-SE",{weekday:"long",day:"numeric",month:"short"})}

// Gruppens träningar under säsongen: [{date, day, start, end}]. En träningsdag som lagts till under
// säsongen gäller från sitt from-datum, så att inga påhittade träningar bakåt i tiden räknas in.
// Genomförda träningar (history) ligger kvar även om veckodagen tagits bort, så att körsaldot inte ändras.
export function seasonDates(group,history={}){
  const out=[], d=new Date(group.seasonStart+"T00:00:00"), end=new Date(group.seasonEnd+"T00:00:00");
  while(d<=end){
    const date=isoDate(d), day=dayNames[d.getDay()], t=group.trainings[day];
    if(t && !(t.from && date<t.from)) out.push({date,day,start:t.start,end:t.end});
    d.setDate(d.getDate()+1);
  }
  const planned=new Set(out.map(x=>x.date));
  for(const date of Object.keys(history)) if(!planned.has(date)){
    const day=dayName(date), t=group.trainings[day];
    out.push(t?{date,day,start:t.start,end:t.end}:{date,day});
  }
  return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}
