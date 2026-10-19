import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { initializeApp } from "firebase/app";
import { initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, collection, doc, onSnapshot, writeBatch } from "firebase/firestore";
import { firebaseConfig } from "./firebaseConfig.js";
import { collections, fromDocs, diffDocs } from "./sync.js";
import { groupFromDoc } from "./group.js";
import { mockToday } from "./clock.js";
import { isDev, isPreview } from "./env.js";

// Skarp data bara på den riktiga adressen; lokal utveckling, testversionen och ?idag-läget har egna grupper:
//   teams/{id}                gruppens inställningar (se group.js)
//   teams/{id}/families|days|trips/...  gruppens data (se sync.js)
// I de andra miljöerna ligger allt i teams_dev, teams_preview och teams_test.
export const env=mockToday ? "test" : isDev ? "dev" : isPreview ? "preview" : "main";
export const mainRoot="teams";
export const groupsRoot=env==="main" ? mainRoot : mainRoot+"_"+env;

// npm run dev:emulator kör mot Firebase-emulatorerna (npm run emulators) i stället för den riktiga databasen.
export const useEmulator=!!import.meta.env.VITE_EMULATOR;

let app=null, db=null;
// Emulatorn körs som ett demo-projekt, så att inget lokalt test kan nå den riktiga databasen.
export function getFirebaseApp(){return app??=initializeApp(useEmulator ? {...firebaseConfig,projectId:"demo-carpooling"} : firebaseConfig)}
export function getDb(){
  if(!db){
    // Lokal cache gör att appen öppnas direkt och fungerar utan nät; ändringar skickas när nätet är tillbaka.
    // Cachen delas mellan flikarna, och en av dem sköter servern åt alla med sin egen inloggning. En
    // föräldraflik är aldrig inloggad, så /admin har en egen cache i minnet och pratar själv med servern.
    const admin=/^\/admin(\/|$)/.test(location.pathname);
    db=initializeFirestore(getFirebaseApp(),{localCache:admin ? memoryLocalCache() : persistentLocalCache({tabManager:persistentMultipleTabManager()})});
    if(useEmulator) connectFirestoreEmulator(db,"127.0.0.1",8080);
  }
  return db;
}

// Var en grupps inställningar letas, i ordning: miljöns egna, i ?idag-läget även miljöns grupper (dev eller
// preview), och sist de riktiga grupperna.
const configRoots=[...new Set([groupsRoot,...(mockToday ? [mainRoot+"_"+(isDev?"dev":"preview")] : []),mainRoot])];

// Gruppens inställningar, live. I testmiljöerna används en annan miljös inställningar (fromMain) tills admin
// sparar en egen testkopia, så att t.ex. en riktig grupp kan provas med testdata via samma länk.
// status: "loading" | "ready" | "missing" (ingen grupp med det id:t) | "error"
export function useGroupConfig(id){
  const [snaps,setSnaps]=useState({});
  const [error,setError]=useState(null);
  useEffect(()=>{
    const unsubs=configRoots.map(root=>onSnapshot(doc(getDb(),root,id),{includeMetadataChanges:true},
      snap=>{
        const data=snap.exists() ? snap.data() : null;
        setSnaps(s=>({...s,[root]:{data,json:JSON.stringify(data),server:!snap.metadata.fromCache}}));
        setError(null);
      },
      err=>setError("Kunde inte hämta gruppen ("+err.message+")")));
    return ()=>unsubs.forEach(u=>u());
  },[id]);
  // Första miljön som har gruppen, men bara när alla före den svarat (annars kunde fel inställningar synas en stund).
  const first=configRoots.findIndex(r=>!snaps[r] || snaps[r].data);
  const found=first>=0 && snaps[configRoots[first]] ? configRoots[first] : null;
  // Ett nytt gruppobjekt bara när innehållet ändras, så att beräkningarna inte görs om i onödan.
  const json=found && snaps[found].json;
  const group=useMemo(()=>found ? groupFromDoc(id,JSON.parse(json),{fromMain:found!==groupsRoot}) : null,[id,found,json]);
  if(group) return {group,status:"ready"};
  if(error) return {status:"error",error};
  // "Finns inte" först när servern svarat; en tom cache betyder bara att enheten inte hämtat gruppen än.
  return {status:configRoots.every(r=>snaps[r]?.server && !snaps[r].data) ? "missing" : "loading"};
}

// Samma gränssnitt som en vanlig state-hook: [state, setState(fn), status].
// status.canFreeze blir sant först när datan hämtats från servern, så att en enhet utan nät
// aldrig fryser träningar utifrån en tom eller gammal cache.
export function useFirestoreState(group){
  const [docs,setDocs]=useState({});
  const [synced,setSynced]=useState({});
  // Läs- och skrivfel hålls isär: en nekad skrivning ger en ny snapshot (ändringen backas), och den
  // får inte sudda ut skrivfelet innan användaren hunnit se det.
  const [readError,setReadError]=useState(null);
  const [writeError,setWriteError]=useState(null);
  const id=group.id;

  useEffect(()=>{
    const unsubs=collections.map(col=>onSnapshot(collection(getDb(),groupsRoot,id,col),{includeMetadataChanges:true},
      snap=>{
        setDocs(d=>({...d,[col]:Object.fromEntries(snap.docs.map(x=>[x.id,x.data()]))}));
        if(!snap.metadata.fromCache) setSynced(s=>s[col]?s:{...s,[col]:true});
        setReadError(null);
      },
      err=>setReadError("Kunde inte hämta från databasen ("+err.message+")")));
    return ()=>unsubs.forEach(u=>u());
  },[id]);

  const state=useMemo(()=>fromDocs(docs,group),[docs,group]);
  // Senaste kända state, inklusive egna ändringar som ännu inte kommit tillbaka från databasen,
  // så att flera ändringar i rad (t.ex. dit och hem) bygger på varandra.
  const latest=useRef(state);
  useEffect(()=>{latest.current=state;},[state]);

  const setState=useCallback(fn=>{
    const prev=latest.current, next=fn(prev);
    latest.current=next;
    const ops=diffDocs(prev,next);
    if(!ops.length) return;
    const batch=writeBatch(getDb());
    for(const o of ops){
      const ref=doc(getDb(),groupsRoot,id,o.col,o.id);
      if(o.op==="set") batch.set(ref,o.data); else batch.delete(ref);
    }
    batch.commit().then(()=>setWriteError(null),err=>setWriteError("Ändringen kunde inte sparas ("+err.message+")"));
  },[id]);

  const ready=collections.every(c=>docs[c]);
  const canFreeze=collections.every(c=>synced[c]);
  return [state,setState,{ready,canFreeze,error:writeError||readError}];
}
