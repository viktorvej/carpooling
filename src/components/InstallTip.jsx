import { useSyncExternalStore } from "react";
import { useDeviceValue } from "../storage.js";
import { useGroup } from "../group.js";

// Android/Chrome erbjuder en egen installationsdialog; händelsen kommer tidigt, så den fångas direkt vid start.
let deferred=null;
const listeners=new Set();
const update=e=>{deferred=e; listeners.forEach(l=>l());};
export function captureInstallPrompt(){
  addEventListener("beforeinstallprompt",e=>{e.preventDefault(); update(e);});
  addEventListener("appinstalled",()=>update(null));
}
const subscribe=l=>{listeners.add(l); return ()=>listeners.delete(l);};

const standalone=()=>matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
const touch=()=>matchMedia("(pointer: coarse)").matches;

// Tips om att spara gruppen på hemskärmen. Ikonen öppnar just den här gruppen (manifestet saknar start_url),
// så en förälder i flera grupper får en ikon per grupp. Döljs per grupp med "Inte nu".
export default function InstallTip(){
  const group=useGroup();
  const prompt=useSyncExternalStore(subscribe,()=>deferred);
  const [hidden,setHidden]=useDeviceValue("install-tip-hidden",group.id);
  if(hidden || standalone() || !(prompt || touch())) return null;
  async function install(){prompt.prompt(); await prompt.userChoice; update(null);}
  return <div className="card install-tip">
    <b>📲 Spara på hemskärmen</b>
    <p className="muted">{prompt ? "Lägg appen på hemskärmen, så öppnas den här gruppen direkt nästa gång."
      : ios ? <>Tryck på <b>Dela</b> i Safari och välj <b>Lägg till på hemskärmen</b>, så öppnas den här gruppen direkt nästa gång.</>
      : <>Öppna webbläsarens meny <b>⋮</b> och välj <b>Lägg till på startskärmen</b>, så öppnas den här gruppen direkt nästa gång.</>}</p>
    <div className="install-actions">{prompt && <button className="primary" onClick={install}>Lägg till</button>}<button className="secondary" onClick={()=>setHidden("1")}>Inte nu</button></div>
  </div>;
}
