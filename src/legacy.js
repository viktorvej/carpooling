import { collection, doc, getDocs, limit, query, setDoc, writeBatch } from "firebase/firestore";
import { getDb, env, mainRoot, groupsRoot } from "./firestoreState.js";
import { collections, fromDocs, toDocs } from "./sync.js";
import { groupFromDoc, newGroupId } from "./group.js";

// Engångsflytt av handbollsgruppen från tiden före grupper, då appen hade ett enda lag i teams/{miljö}
// (teams/main på den riktiga adressen) och inställningarna låg i koden. Den gamla datan ligger kvar som
// säkerhetskopia; den nya gruppen får migratedFrom så att flytten inte erbjuds igen. Kan tas bort när flytten
// är gjord och kontrollerad.
export const legacyTeam=env;
const legacyGroup={
  name:"🤾 Handboll",
  children:["Edda","Freja","Signe","Lo","Tyra","Lykke","Alma"],
  neighbours:["Edda","Signe","Lo","Freja","Tyra"],
  trainings:{Måndag:{start:"16:30",end:"18:00"},Tisdag:{start:"17:00",end:"18:30"},Torsdag:{start:"16:45",end:"18:00"}},
  seasonStart:"2026-09-28",
  seasonEnd:"2027-05-31",
};
// Standardinställningarna för familjer som aldrig sparat något i den gamla appen.
const J={dit:"J",hem:"J"}, N={dit:"N",hem:"N"};
const legacyFamilies={
  Edda:{attendance:{Måndag:"J",Tisdag:"J",Torsdag:"J"},drive:{Måndag:J,Tisdag:J,Torsdag:J}},
  Freja:{attendance:{Måndag:"J",Tisdag:"?",Torsdag:"N"},drive:{Måndag:J,Tisdag:N,Torsdag:N}},
  Signe:{attendance:{Måndag:"J",Tisdag:"J",Torsdag:"J"},drive:{Måndag:J,Tisdag:J,Torsdag:J}},
  Lo:{attendance:{Måndag:"J",Tisdag:"J",Torsdag:"J"},drive:{Måndag:J,Tisdag:J,Torsdag:J}},
  Tyra:{attendance:{Måndag:"J",Tisdag:"J",Torsdag:"J"},drive:{Måndag:J,Tisdag:J,Torsdag:J}},
  Lykke:{attendance:{Måndag:"J",Tisdag:"J",Torsdag:"J"},drive:{Måndag:J,Tisdag:J,Torsdag:J}},
  Alma:{attendance:{Måndag:"N",Tisdag:"J",Torsdag:"J"},drive:{Måndag:N,Tisdag:J,Torsdag:J}},
};

const legacyCol=col=>collection(getDb(),mainRoot,legacyTeam,col);

export async function hasLegacyData(){
  for(const col of collections) if(!(await getDocs(query(legacyCol(col),limit(1)))).empty) return true;
  return false;
}

// Skriver i omgångar; en batch får innehålla högst 500 ändringar.
async function commitAll(ops){
  for(let i=0;i<ops.length;i+=200){
    const batch=writeBatch(getDb());
    for(const op of ops.slice(i,i+200)) op(batch);
    await batch.commit();
  }
}

// Skapar en ny grupp med en hemlig länk och kopierar dit lagets data. Den gamla datan rörs inte.
// Datan går via fromDocs/toDocs, så att äldre format skrivs om och alla familjer får ett eget dokument.
export async function migrateLegacy(uid,onProgress=()=>{}){
  const db=getDb(), src={};
  onProgress("Läser den gamla datan…");
  for(const col of collections) src[col]=Object.fromEntries((await getDocs(legacyCol(col))).docs.map(d=>[d.id,d.data()]));
  src.families={...Object.fromEntries(Object.entries(legacyFamilies).map(([g,f])=>[g,{...f,seats:4}])),...src.families};
  const id=newGroupId(), config={...legacyGroup,admins:[uid],migratedFrom:legacyTeam};
  const docs=toDocs(fromDocs(src,groupFromDoc(id,config)));
  onProgress("Kopierar körschemat…");
  await commitAll(collections.flatMap(col=>Object.entries(docs[col]).map(([docId,data])=>b=>b.set(doc(db,groupsRoot,id,col,docId),data))));
  // Gruppen skapas sist: misslyckas kopieringen finns ingen halv grupp, och flytten kan göras om.
  onProgress("Skapar gruppen…");
  await setDoc(doc(db,groupsRoot,id),config);
  return {id,name:config.name};
}
