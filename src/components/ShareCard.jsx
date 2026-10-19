import { useEffect, useState } from "react";
import { groupLink } from "../group.js";

// Gruppens länk att skicka till föräldrarna, och som QR-kod att visa upp på t.ex. en träning.
export default function ShareCard({id,name}){
  const link=groupLink(id);
  const [qr,setQr]=useState(null);
  const [copied,setCopied]=useState(false);
  useEffect(()=>{
    let live=true;
    import("qrcode-generator").then(({default:qrcode})=>{
      const q=qrcode(0,"M"); q.addData(link); q.make();
      if(live) setQr(q.createSvgTag({cellSize:4,margin:8,scalable:true,alt:"QR-kod till gruppen"}));
    });
    return ()=>{live=false};
  },[link]);
  function copy(){navigator.clipboard.writeText(link).then(()=>{setCopied(true); setTimeout(()=>setCopied(false),2000);});}
  function share(){navigator.share({title:name,text:`Samåkning för ${name}: öppna länken, välj ditt barn och spara sidan på hemskärmen.`,url:link}).catch(()=>{});}
  return <div className="card share-card">
    <h3>Dela gruppen</h3>
    <p className="muted">Skicka länken till föräldrarna, t.ex. i lagets chatt. De öppnar den, väljer sitt barn och kan spara sidan på hemskärmen. Inget konto behövs. Alla som har länken kommer åt gruppen, så dela den bara med gruppens familjer.</p>
    <input className="share-link" readOnly value={link} onFocus={e=>e.target.select()}/>
    <div className="share-actions">
      <button className="primary" onClick={copy}>{copied?"✓ Kopierad":"Kopiera länk"}</button>
      {navigator.share && <button className="secondary" onClick={share}>Dela…</button>}
      <a className="secondary link-btn" href={link}>Öppna</a>
    </div>
    {qr && <div className="qr" dangerouslySetInnerHTML={{__html:qr}}/>}
  </div>;
}
