import { useEffect, useState } from "react";
import { dayName } from "./dates.js";
import { mockToday } from "./clock.js";
import { isPreview } from "./env.js";
import { key, withAttendance, answerAttendance, answerDrive, withCancelled, ownerOf } from "./schedule.js";
import { useDeviceValue, rememberGroup } from "./storage.js";
import { useGroupConfig } from "./firestoreState.js";
import { GroupContext, groupPath } from "./group.js";
import { useGroupData } from "./useGroupData.js";
import { useTab } from "./useTab.js";
import Onboarding from "./components/Onboarding.jsx";
import HomeSection from "./components/HomeSection.jsx";
import ScheduleSection from "./components/ScheduleSection.jsx";
import BalanceSection from "./components/BalanceSection.jsx";
import SettingsSection from "./components/SettingsSection.jsx";
import EditModal from "./components/EditModal.jsx";
import { NotFound, useTheme } from "./components/Page.jsx";

// En grupp (/g/{id}): hämtar gruppens inställningar och visar sedan appen för den gruppen.
export default function App({id}){
  const {group,status,error}=useGroupConfig(id);
  useEffect(()=>{
    if(!group) return;
    rememberGroup(group.id,group.name);
    document.title=group.name;
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content",group.name);
  },[group]);
  if(status==="missing") return <NotFound/>;
  if(!group) return <div className="loading">{error ? <p className="loading-error">{error}</p> : "Hämtar gruppen…"}</div>;
  return <GroupContext.Provider value={group}><GroupApp group={group}/></GroupContext.Provider>;
}

function GroupApp({group}){
  const {state,setState,status,season,calc,family}=useGroupData(group);
  const [tab,setTab]=useTab(groupPath(group.id));
  const [edit,setEdit]=useState(null);
  const [storedMe,setMe]=useDeviceValue("me",group.id);
  const me=group.children.includes(storedMe)?storedMe:null;
  const [onboarding,setOnboarding]=useState(false);
  const [theme,setTheme]=useTheme();

  // picked: {namn: platser} för körningen, eller null för att återställa till automatisk.
  // För passerade träningar skrivs det direkt till historiken, utan automatisk påfyllning.
  // moves: {barn: förare} för manuellt flyttade barn i körningen.
  function setTrip(date,dir,picked,attending,moves,resetAttendance=false){
    setState(s=>{
      const carOverride={...s.carOverride};
      if(moves && Object.keys(moves).length) carOverride[key(date,dir)]=moves; else delete carOverride[key(date,dir)];
      s={...s,carOverride};
      if(s.history[date]){
        const drivers=Object.entries(picked||{}).map(([name,seats])=>({name,seats,manual:true}));
        const day={...s.history[date],[dir]:{drivers}};
        if(attending && (attending.length!==day.attending.length || attending.some(g=>!day.attending.includes(g)))){
          day.attending=attending; day.attendanceEdited=true;
        }
        return {...s,history:{...s.history,[date]:day}};
      }
      const manual={...s.manual}, seatOverride={...s.seatOverride}, prefix=key(date,dir)+"|";
      delete manual[key(date,dir)];
      for(const k of Object.keys(seatOverride)) if(k.startsWith(prefix)) delete seatOverride[k];
      if(picked && Object.keys(picked).length){
        manual[key(date,dir)]=Object.keys(picked);
        for(const [name,seats] of Object.entries(picked)) if(seats!==s.seats[ownerOf(name)]) seatOverride[key(date,dir,name)]=seats;
      }
      s={...s,manual,seatOverride};
      // I en låst körning ersätter valda förare låsningen; Automatisk tar bort den så att körningen låses
      // om med turordningen (övriga körningar i veckan påverkas inte).
      const trip=key(date,dir);
      if(s.locked[trip] && (picked || resetAttendance)){
        const locked={...s.locked};
        if(picked) locked[trip]=Object.keys(picked); else delete locked[trip];
        s={...s,locked};
      }
      // Valda förare i Ändra gäller: en borttagen förare tappar sin bekräftelse, och en som valts
      // trots "Kan inte köra" räknas inte längre som avböjd.
      if(picked){
        const keep=(obj,f)=>{const list=(obj[trip]||[]).filter(f), o={...obj}; if(list.length) o[trip]=list; else delete o[trip]; return o;};
        s={...s,driverConfirmed:keep(s.driverConfirmed,n=>n in picked),declined:keep(s.declined,n=>!(n in picked))};
      }
      return attending ? withAttendance(s,date,dayName(date),attending,{reset:resetAttendance}) : s;
    });
  }
  function setCancelled(date,cancelled){setState(s=>withCancelled(s,date,cancelled))}
  // Förarens svar för en körning: "yes" (Jag kör), "no" (Kan inte köra) eller null (ångra).
  function answerTrip(date,dir,ans){setState(s=>answerDrive(s,date,dir,me,ans))}
  // Förälderns svar för en träning: kommer vi eller inte?
  function answer(date,coming){setState(s=>answerAttendance(s,date,me,coming))}
  // Svara för flera träningar på en gång: [[datum, kommer], ...]
  function answerMany(list){setState(s=>list.reduce((acc,[date,coming])=>answerAttendance(acc,date,me,coming),s))}
  function setFamily(name,settings){family.setAll(name,settings); setMe(name); setOnboarding(false);}
  // Ett barn vars förälder redan gått igenom guiden (t.ex. på en annan enhet) behöver inte göra det igen.
  function pickKnown(name){setMe(name); setOnboarding(false);}

  if(!status.ready) return <div className="loading">{status.error ? <p className="loading-error">{status.error}</p> : "Hämtar körschemat…"}</div>;
  if(!me || onboarding) return <Onboarding state={state} me={me} onDone={setFamily} onPickKnown={pickKnown} onCancel={me?()=>setOnboarding(false):null}/>;

  return <div className="app">
    <header><div className="header-inner"><h1>{group.name}</h1><p>Samåkning · gemensamt körschema</p></div></header>
    {status.error && <div className="error-banner">{status.error}</div>}
    {isPreview && !mockToday && <div className="test-banner">Testversion – ändringar här påverkar inte det riktiga schemat</div>}
    {mockToday && <div className="test-banner">Testläge: idag = {mockToday} · separat testdata · <a href="?">avsluta</a></div>}
    <main>
      {tab==="home" && <HomeSection season={season} calc={calc} me={me} onEdit={setEdit} onAnswer={answer} onAnswerMany={answerMany} onDrive={answerTrip}/>}
      {tab==="schedule" && <ScheduleSection season={season} calc={calc} me={me} onEdit={setEdit} onAnswer={answer}/>}
      {tab==="balance" && <BalanceSection calc={calc}/>}
      {tab==="settings" &&<SettingsSection state={state} me={me} onChangeMe={()=>setOnboarding(true)} onConfirm={()=>family.confirm(me)} theme={theme} setTheme={setTheme} setAtt={family.setAtt} setDrive={family.setDrive} setSeats={family.setSeats} />}
    </main>
    <nav>{[
      ["home","🏠","Översikt"],["schedule","🚗","Körschema"],["balance","⚖️","Körsaldo"],["settings","⚙️","Inställningar"]].map(([id,icon,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}><span>{icon}</span>{label}</button>)}</nav>
    {edit && <EditModal edit={edit} calc={calc} state={state} onSave={setTrip} onCancelled={setCancelled} onClose={()=>setEdit(null)}/>}
  </div>
}
