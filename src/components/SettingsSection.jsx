import { AttendanceField, DriveField, SeatsField } from "./FamilyFields.jsx";
import { knownGroups } from "../storage.js";

// Man ändrar bara inställningarna för sin egen familj. Admin ändrar alla familjer på /admin.
const themes=[[null,"Automatiskt"],["light","Ljust"],["dark","Mörkt"]];

export default function SettingsSection({state,me,onChangeMe,onConfirm,theme,setTheme,setAtt,setDrive,setSeats}){
  return <div><h2 className="section-title">Inställningar</h2>
    <div className="card me-card"><div><h3>Du är {me}s förälder</h3><p className="muted">Gäller bara den här enheten.</p></div><button className="edit-btn" onClick={onChangeMe}>Byt</button></div>
    {!state.confirmed[me] && <div className="card confirm-card"><p>Stämmer inställningarna nedan för {me}? Bekräfta så att admin ser att ni har varit inne.</p><button className="primary" onClick={onConfirm}>Inställningarna stämmer</button></div>}
    <div className="card"><h3>Närvaro</h3><p className="muted">Vilka träningar {me} normalt är med på. "Ibland" planeras in, men ni får svara inför varje träning.</p>
      <AttendanceField value={state.attendance[me]} onChange={(day,v)=>setAtt(me,day,v,true)}/></div>
    <div className="card"><h3>Kan köra</h3><p className="muted">Körningar ni normalt kan ta.</p>
      <DriveField value={state.drive[me]} onChange={(day,dir,v)=>setDrive(me,day,dir,v,true)}/></div>
    <div className="card"><h3>Platser i bilen</h3><p className="muted">Hur många barn bilen normalt tar, inklusive {me}. Kan ändras per körning via Ändra.</p>
      <SeatsField value={state.seats[me]} onChange={n=>setSeats(me,n,true)}/></div>
    <div className="card"><h3>Utseende</h3><p className="muted">Automatiskt följer inställningen på din enhet.</p>
      <div className="segmented">{themes.map(([id,label])=><button key={label} className={(theme??null)===id?"active":""} onClick={()=>setTheme(id)}>{label}</button>)}</div></div>
    {knownGroups().length>1 && <div className="card"><h3>Dina grupper</h3><p className="muted">Du har öppnat flera grupper på den här enheten.</p><a className="link-btn" href="/">Byt grupp</a></div>}
  </div>
}
