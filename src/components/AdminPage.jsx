import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, setDoc, where } from "firebase/firestore";
import { useAuth, signIn, signOut } from "../auth.js";
import { getDb, groupsRoot, mainRoot, useGroupConfig } from "../firestoreState.js";
import { GroupContext, groupFromDoc, groupToDoc, groupPath, newGroupId } from "../group.js";
import { useGroupData } from "../useGroupData.js";
import { hasLegacyData, migrateLegacy, legacyTeam } from "../legacy.js";
import { Page } from "./Page.jsx";
import AdminSection from "./AdminSection.jsx";
import GroupEditor from "./GroupEditor.jsx";
import ShareCard from "./ShareCard.jsx";

// Admin: bara den som är inloggad (med Google) och står som admin för en grupp ser något här.
//   /admin           dina grupper, skapa nya
//   /admin/g/{id}    en grupps adminvy: obesvarade och obekräftade körningar, familjernas inställningar,
//                    länken att dela och gruppens inställningar
const adminGroupPath=id=>"/admin/g/"+id;

export default function AdminPage(){
  const {loaded,user}=useAuth();
  const [error,setError]=useState(null);
  const groupId=location.pathname.match(/^\/admin\/g\/([A-Za-z0-9_-]+)/)?.[1];
  async function login(){
    setError(null);
    try{await signIn();}catch(e){if(e.code!=="auth/popup-closed-by-user") setError("Inloggningen misslyckades ("+e.message+")");}
  }
  return <Page title="🛠️ Samåkning – admin" subtitle="Skapa och hantera samåkningsgrupper">
    {!loaded ? <p className="muted">Laddar…</p>
    : !user ? <div className="card"><h3>Logga in</h3>
        <p className="muted">För den som skapar och hanterar grupper. Föräldrarna behöver aldrig logga in; de använder gruppens länk.</p>
        <button className="primary" onClick={login}>Logga in med Google</button>
        {error && <p className="pin-error">{error}</p>}
      </div>
    : groupId ? <AdminGroup id={groupId} user={user}/>
    : <SignedIn user={user}/>}
  </Page>;
}

// Grupper där användaren är admin. I testmiljöerna även de riktiga grupperna, som där öppnas med testdata.
function useMyGroups(uid){
  const [lists,setLists]=useState({});
  const [error,setError]=useState(null);
  useEffect(()=>{
    const roots=groupsRoot===mainRoot ? [groupsRoot] : [groupsRoot,mainRoot];
    const unsubs=roots.map(root=>onSnapshot(query(collection(getDb(),root),where("admins","array-contains",uid)),
      snap=>setLists(l=>({...l,[root]:snap.docs.map(d=>groupFromDoc(d.id,d.data()))})),
      err=>setError("Kunde inte hämta grupperna ("+err.message+")")));
    return ()=>unsubs.forEach(u=>u());
  },[uid]);
  return {own:lists[groupsRoot],main:groupsRoot===mainRoot ? null : lists[mainRoot]?.filter(g=>!lists[groupsRoot]?.some(o=>o.id===g.id)),error};
}

function GroupList({groups}){
  return <div className="card group-list">{groups.map(g=><a key={g.id} className="group-link" href={adminGroupPath(g.id)}>
    <span><b>{g.name}</b><small className="muted">{g.children.length} barn · {g.days.map(d=>d.slice(0,3).toLowerCase()).join(", ")}</small></span><span>›</span>
  </a>)}</div>;
}

function SignedIn({user}){
  const {own,main,error}=useMyGroups(user.uid);
  const [creating,setCreating]=useState(false);
  const [created,setCreated]=useState(null);
  async function create(fields){
    const id=newGroupId();
    await setDoc(doc(getDb(),groupsRoot,id),groupToDoc({...fields,admins:[user.uid]}));
    setCreated({id,name:fields.name}); setCreating(false);
  }
  return <>
    <div className="card me-card"><div><h3>Inloggad</h3><p className="muted">{user.email}</p></div><button className="edit-btn" onClick={()=>signOut()}>Logga ut</button></div>
    {own && !own.some(g=>g.migratedFrom===legacyTeam) && <MigrateCard user={user} onDone={setCreated}/>}
    {created && <><h2 className="section-title">Klar! Dela {created.name}</h2><ShareCard id={created.id} name={created.name}/></>}
    <h2 className="section-title">Dina grupper</h2>
    {error && <p className="pin-error">{error}</p>}
    {!own ? <p className="muted">Hämtar…</p> : own.length ? <GroupList groups={own}/> : !creating && <p className="muted">Du har inga grupper än.</p>}
    {creating
      ? <div className="card"><h3>Ny grupp</h3><GroupEditor onSave={create} onCancel={()=>setCreating(false)} saveLabel="Skapa gruppen"/></div>
      : <button className="primary new-group" onClick={()=>{setCreating(true); setCreated(null);}}>+ Ny grupp</button>}
    {main?.length>0 && <>
      <h2 className="section-title">Riktiga grupper</h2>
      <p className="muted">Öppnas här med testdata. Ändrar du gruppens inställningar här skapas en testkopia.</p>
      <GroupList groups={main}/>
    </>}
  </>;
}

// En grupps adminvy. Bara gruppens admins (enligt gruppens admins-lista) kommer in.
function AdminGroup({id,user}){
  const {group,status,error}=useGroupConfig(id);
  const back=<a className="link-btn back-link" href="/admin">← Alla grupper</a>;
  if(status==="missing") return <>{back}<div className="card"><h3>Hittar inte gruppen</h3><p className="muted">Det finns ingen grupp med den adressen.</p></div></>;
  if(!group) return <>{back}<p className="muted">{error ?? "Hämtar gruppen…"}</p></>;
  if(!group.admins.includes(user.uid)) return <>{back}<div className="card"><h3>Ingen behörighet</h3><p className="muted">Du ({user.email}) är inte admin för den här gruppen.</p></div></>;
  return <GroupContext.Provider value={group}>{back}<AdminGroupData group={group}/></GroupContext.Provider>;
}

function AdminGroupData({group}){
  const {state,status,season,calc,family}=useGroupData(group);
  // Gruppens inställningar sparas i sin helhet. I testmiljöerna blir det en testkopia av en riktig grupp.
  async function saveGroup(g){await setDoc(doc(getDb(),groupsRoot,group.id),groupToDoc(g));}
  return <>
    <div className="admin-group-head"><h2>{group.name}</h2><a className="edit-btn" href={groupPath(group.id)}>Öppna som förälder ›</a></div>
    {status.error && <p className="pin-error">{status.error}</p>}
    {status.ready
      ? <AdminSection state={state} calc={calc} season={season} setAtt={family.setAtt} setDrive={family.setDrive} setSeats={family.setSeats} saveGroup={saveGroup}/>
      : <p className="muted">Hämtar körschemat…</p>}
  </>;
}

// Flytten av den gamla handbollsgruppen (se legacy.js). Visas bara om den gamla datan finns och ingen av
// dina grupper redan är flyttad därifrån.
function MigrateCard({user,onDone}){
  const [found,setFound]=useState(false);
  const [progress,setProgress]=useState(null);
  const [error,setError]=useState(null);
  useEffect(()=>{hasLegacyData().then(setFound,()=>{});},[]);
  if(!found) return null;
  async function run(){
    if(!confirm("Flytta handbollsgruppen till en ny grupp med egen länk? Den gamla adressen slutar fungera, så föräldrarna behöver den nya länken. Den gamla datan ligger kvar som säkerhetskopia.")) return;
    setError(null);
    try{const g=await migrateLegacy(user.uid,setProgress); setFound(false); onDone(g);}
    catch(e){setError("Flytten misslyckades ("+e.message+"). Den gamla datan är orörd.");}
    finally{setProgress(null);}
  }
  return <div className="card confirm-card">
    <h3>Flytta den befintliga gruppen</h3>
    <p className="muted">Handbollsgruppens körschema ligger kvar från tiden före grupper. Flytta det till en egen grupp med hemlig länk; allt följer med (inställningar, svar, låsta körningar och historik). Därefter fungerar den gamla adressen inte längre, så skicka den nya länken till föräldrarna. Den gamla datan ligger kvar orörd som säkerhetskopia.</p>
    {progress ? <p><b>{progress}</b></p> : <button className="primary" onClick={run}>Flytta till ny grupp</button>}
    {error && <p className="pin-error">{error}</p>}
  </div>;
}
