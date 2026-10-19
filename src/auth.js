import { useEffect, useSyncExternalStore } from "react";
import { getFirebaseApp, useEmulator } from "./firestoreState.js";

// Bara admin loggar in (med Google, på /admin); föräldrarna använder gruppens länk utan konto och laddar
// aldrig inloggningskoden.
let store={loaded:false,user:null};
const listeners=new Set();
const subscribe=l=>{listeners.add(l); return ()=>listeners.delete(l);};
const emit=patch=>{store={...store,...patch}; listeners.forEach(l=>l());};

let loading=null;
function load(){
  return loading??=import("firebase/auth").then(m=>{
    const auth=m.getAuth(getFirebaseApp());
    if(useEmulator) m.connectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true});
    m.onAuthStateChanged(auth,user=>emit({loaded:true,user}));
    return {m,auth};
  });
}

// {loaded, user}
export function useAuth(){
  const s=useSyncExternalStore(subscribe,()=>store);
  useEffect(()=>{load();},[]);
  return s;
}

export async function signIn(){
  const {m,auth}=await load();
  // Emulatorn tar emot ett osignerat Google-konto, så att inloggningen kan provas lokalt.
  if(useEmulator){
    const email=prompt("E-post för testkontot (emulatorn)");
    if(email) await m.signInWithCredential(auth,m.GoogleAuthProvider.credential(JSON.stringify({sub:email,email,email_verified:true})));
    return;
  }
  await m.signInWithPopup(auth,new m.GoogleAuthProvider());
}
export async function signOut(){const {m,auth}=await load(); await m.signOut(auth);}
