import { useState } from "react";
import { useGroup } from "../group.js";
import { seatOptions } from "../schedule.js";
import { isoDate } from "../dates.js";
import { now } from "../clock.js";
import UnconfirmedDrives from "./UnconfirmedDrives.jsx";
import ShareCard from "./ShareCard.jsx";
import GroupEditor from "./GroupEditor.jsx";

const views=[["attendance","Närvaro"],["drive","Kör"],["seats","Platser"]];
const nextAttendance={J:"?","?":"N",N:"J"};
const attendanceLabel={J:"Ja","?":"Ibland",N:"Nej"};
const short=day=>day.slice(0,3);

// Alla familjers normala inställningar i kompakta tabeller. Tryck i en cell för att ändra.
const confirmedLabel=date=>new Date(date+"T00:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"short"});

// Gruppens inställningar (barn, träningar, säsong). Ändras sällan, så formuläret är hopfällt.
function GroupSettings({saveGroup}){
  const group=useGroup();
  const [open,setOpen]=useState(false);
  const [saved,setSaved]=useState(false);
  async function save(fields){await saveGroup({...group,...fields}); setOpen(false); setSaved(true);}
  return <div className="card">
    <div className="me-card"><div><h3>Gruppens inställningar</h3><p className="muted">{group.children.length} barn · {group.days.map(d=>d.toLowerCase()).join(", ")}</p></div>
      {!open && <button className="edit-btn" onClick={()=>{setOpen(true); setSaved(false);}}>Ändra</button>}</div>
    {group.fromMain && <p className="test-note">Testmiljö: det här är den riktiga gruppens inställningar. Sparar du skapas en testkopia som bara gäller här.</p>}
    {saved && <p className="drive-ok">✓ Sparat</p>}
    {open && <GroupEditor initial={group} onSave={save} onCancel={()=>setOpen(false)}/>}
  </div>;
}

export default function AdminSection({state,calc,season,setAtt,setDrive,setSeats,saveGroup}){
  const group=useGroup(), {children,days}=group;
  const [view,setView]=useState("attendance");
  const done=children.filter(g=>state.confirmed[g]);
  return <div>
    <UnconfirmedDrives calc={calc} season={season} today={isoDate(now())}/>
    <div className={"card admin-status"+(done.length===children.length?" all-done":"")}>
      <b>{done.length} av {children.length} familjer har fyllt i sina inställningar</b>
      {done.length<children.length && <p className="muted">Inte ifyllt: {children.filter(g=>!state.confirmed[g]).join(", ")}. De har fortfarande standardinställningarna, om inte admin ändrat dem.</p>}
    </div>
    <div className="segmented">{views.map(([id,label])=><button key={id} className={view===id?"active":""} onClick={()=>setView(id)}>{label}</button>)}</div>
    <p className="muted">{view==="attendance"?"Tryck för att växla Ja → Ibland → Nej.":view==="drive"?"Tryck på Dit eller Hem för att slå på eller av.":"Hur många barn bilen normalt tar, inklusive det egna barnet."}</p>
    <div className="card admin-table"><table>
      <thead><tr><th>Barn</th>{view==="seats"?<th>Platser</th>:days.map(day=><th key={day}>{short(day)}</th>)}</tr></thead>
      <tbody>{children.map(g=><tr key={g}><td><b>{g}</b>{state.confirmed[g]
          ? <span className="family-status ok" title="Föräldern har bekräftat sina inställningar">✓ {confirmedLabel(state.confirmed[g])}</span>
          : <span className="family-status" title="Föräldern har inte varit inne och bekräftat">Ej ifyllt</span>}</td>
        {view==="attendance" && days.map(day=>{const v=state.attendance[g][day]; return <td key={day}>
          <button className={"cell att-"+(v==="?"?"maybe":v)} onClick={()=>setAtt(g,day,nextAttendance[v])}>{attendanceLabel[v]}</button></td>;})}
        {view==="drive" && days.map(day=><td key={day}><div className="cell-pair">{["dit","hem"].map(dir=>{const on=state.drive[g][day][dir]==="J"; return <button key={dir} className={"cell"+(on?" on":"")} onClick={()=>setDrive(g,day,dir,on?"N":"J")}>{dir==="dit"?"Dit":"Hem"}</button>;})}</div></td>)}
        {view==="seats" && <td><select value={state.seats[g]} onChange={e=>setSeats(g,e.target.value)}>{seatOptions.map(n=><option key={n} value={n}>{n}</option>)}</select></td>}
      </tr>)}</tbody>
    </table></div>
    <ShareCard id={group.id} name={group.name}/>
    <GroupSettings saveGroup={saveGroup}/>
  </div>
}
