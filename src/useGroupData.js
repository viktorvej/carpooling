import { useEffect, useMemo, useState } from "react";
import { isoDate, seasonDates, isDone, lockedUntil } from "./dates.js";
import { now } from "./clock.js";
import { key, clampSeats, calculate, withLocks } from "./schedule.js";
import { useFirestoreState } from "./firestoreState.js";

// En grupps körschema: datan, säsongens träningar och beräkningen, plus familjernas inställningar.
// Används både av föräldrarnas vy (/g/{id}) och av admin (/admin/g/{id}).
export function useGroupData(group){
  const [state,setState,status]=useFirestoreState(group);
  const season=useMemo(()=>seasonDates(group,state.history),[group,state.history]);
  // Klockan tickar varje minut så att en träning flyttas till historiken även om appen står öppen.
  // Beräkningen görs bara om när datumet eller antalet genomförda träningar ändras.
  const [,setTick]=useState(0);
  useEffect(()=>{const id=setInterval(()=>setTick(t=>t+1),60e3); return ()=>clearInterval(id);},[]);
  const current=now(), todayIso=isoDate(current);
  const doneCount=season.filter(x=>isDone(x,current)).length;
  const calc=useMemo(()=>calculate(state,season,now()),[state,season,todayIso,doneCount]);

  // Frys genomförda träningar så att senare ändringar i inställningarna inte skriver om historiken.
  // Inställda träningar fryses inte; ångras inställningen fryses träningen som den då ser ut.
  useEffect(()=>{
    if(!status.canFreeze) return;
    const toFreeze=season.filter(x=>calc.result[x.date].done && !calc.result[x.date].cancelled && !state.history[x.date]);
    if(!toFreeze.length) return;
    const frozen=Object.fromEntries(toFreeze.map(x=>{const r=calc.result[x.date]; return [x.date,{attending:r.attending,dit:{drivers:r.dit.drivers},hem:{drivers:r.hem.drivers}}]}));
    setState(s=>({...s,history:{...frozen,...s.history}}));
  },[calc,season,state.history,setState,status.canFreeze]);

  // Lås förarna för den närmaste veckan, så att resten av säsongen kan räknas om utan att de flyttas.
  // Nya förare i en låst körning (ersättare, bekräftade) läggs till i låsningen så att de också ligger fast.
  useEffect(()=>{
    if(!status.canFreeze) return;
    const until=lockedUntil(now()), trips={};
    for(const x of season){
      if(x.date>=until) break;
      if(calc.result[x.date].done || calc.result[x.date].cancelled) continue;
      for(const dir of ["dit","hem"]) trips[key(x.date,dir)]=calc.result[x.date][dir].drivers.map(d=>d.name);
    }
    setState(s=>withLocks(s,trips));
  },[calc,season,setState,status.canFreeze]);

  // Familjernas normala inställningar. confirm: ändringen görs av föräldern själv (guiden eller
  // Inställningar), inte av admin, och räknas då som att familjen bekräftat sina inställningar.
  const confirmed=(s,name,confirm)=>confirm ? {...s,confirmed:{...s.confirmed,[name]:isoDate(new Date())}} : s;
  const family={
    confirm:name=>setState(s=>confirmed(s,name,true)),
    setSeats:(name,value,confirm)=>setState(s=>confirmed({...s,seats:{...s.seats,[name]:clampSeats(value)}},name,confirm)),
    setAtt:(name,day,value,confirm)=>setState(s=>confirmed({...s,attendance:{...s.attendance,[name]:{...s.attendance[name],[day]:value}}},name,confirm)),
    setDrive:(name,day,dir,value,confirm)=>setState(s=>confirmed({...s,drive:{...s.drive,[name]:{...s.drive[name],[day]:{...s.drive[name][day],[dir]:value}}}},name,confirm)),
    setAll:(name,{attendance,drive,seats})=>setState(s=>confirmed({...s,attendance:{...s.attendance,[name]:attendance},drive:{...s.drive,[name]:drive},seats:{...s.seats,[name]:clampSeats(seats)}},name,true)),
  };
  return {state,setState,status,season,calc,family};
}
