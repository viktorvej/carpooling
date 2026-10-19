import { useState } from "react";
import { weekdays, isoDate } from "../dates.js";
import { now } from "../clock.js";

const shortDay=day=>day.slice(0,3);
// Säsongen slutar som standard i slutet av maj (nästa år om vi redan är förbi juni).
function defaultSeasonEnd(){const d=now(); return `${d.getFullYear()+(d.getMonth()>=5?1:0)}-05-31`}

// Formulär för en grupps inställningar (se group.js), både för en ny grupp och för att ändra en befintlig.
// onSave({name, children, neighbours, trainings, seasonStart, seasonEnd, sameDriver}) ska returnera ett promise.
export default function GroupEditor({initial,onSave,onCancel,saveLabel="Spara"}){
  const today=isoDate(now());
  const [name,setName]=useState(initial?.name??"");
  const [children,setChildren]=useState(initial?.children??[]);
  const [neighbours,setNeighbours]=useState(initial?.neighbours??[]);
  const [trainings,setTrainings]=useState(initial?.trainings??{});
  const [seasonStart,setSeasonStart]=useState(initial?.seasonStart??today);
  const [seasonEnd,setSeasonEnd]=useState(initial?.seasonEnd??defaultSeasonEnd());
  const [sameDriver,setSameDriver]=useState(!!initial?.sameDriver);
  const [newChild,setNewChild]=useState("");
  const [error,setError]=useState(null);
  const [saving,setSaving]=useState(false);

  function addChild(e){
    e.preventDefault();
    const n=newChild.trim();
    if(!n) return;
    if(children.includes(n)) return setError(`${n} finns redan i gruppen.`);
    setChildren([...children,n]); setNewChild(""); setError(null);
  }
  function removeChild(n){
    if(initial?.children?.includes(n) && !confirm(`Ta bort ${n} ur gruppen? ${n} försvinner ur körschemat och körsaldot. Genomförda träningar räknas inte om.`)) return;
    setChildren(children.filter(c=>c!==n)); setNeighbours(neighbours.filter(c=>c!==n));
  }
  const toggleNeighbour=n=>setNeighbours(neighbours.includes(n)?neighbours.filter(c=>c!==n):children.filter(c=>c===n||neighbours.includes(c)));
  // En dag som läggs till i en pågående säsong gäller från idag, så att inga träningar bakåt i tiden
  // räknas in. En dag som togs bort och läggs tillbaka innan man sparat får tillbaka sina gamla värden.
  function toggleDay(day){
    setTrainings(t=>{
      const n={...t};
      if(n[day]) delete n[day];
      else{
        const last=Object.values(t).at(-1);
        n[day]=initial?.trainings?.[day] ?? {start:last?.start??"17:00",end:last?.end??"18:30",...(initial && today>seasonStart?{from:today}:{})};
      }
      return n;
    });
  }
  const setTime=(day,field,value)=>setTrainings(t=>({...t,[day]:{...t[day],[field]:value}}));

  function problem(){
    if(!name.trim()) return "Ge gruppen ett namn.";
    if(!children.length) return "Lägg till minst ett barn.";
    const days=weekdays.filter(d=>trainings[d]);
    if(!days.length) return "Välj minst en träningsdag.";
    for(const d of days) if(!trainings[d].start || !trainings[d].end || trainings[d].start>=trainings[d].end) return `Kontrollera tiderna för ${d.toLowerCase()}: träningen måste sluta efter att den börjat.`;
    if(!seasonStart || !seasonEnd || seasonStart>seasonEnd) return "Säsongen måste sluta efter att den börjat.";
    return null;
  }
  async function save(){
    const p=problem();
    if(p) return setError(p);
    setSaving(true); setError(null);
    try{await onSave({name:name.trim(),children,neighbours:neighbours.filter(n=>children.includes(n)),trainings,seasonStart,seasonEnd,sameDriver});}
    catch(e){setError("Kunde inte spara ("+e.message+")");}
    finally{setSaving(false);}
  }

  return <div className="group-editor">
    <label className="field"><span>Gruppens namn</span>
      <input value={name} onChange={e=>setName(e.target.value)} placeholder="t.ex. 🤾 Handboll F15" maxLength={60}/></label>

    <div className="field"><span>Barn</span>
      <div className="chips">{children.map(c=><span key={c} className="chip on removable">{c}<button type="button" aria-label={"Ta bort "+c} onClick={()=>removeChild(c)}>✕</button></span>)}</div>
      <form className="pin-row" onSubmit={addChild}><input value={newChild} onChange={e=>setNewChild(e.target.value)} placeholder="Barnets namn" maxLength={30}/><button className="secondary" type="submit">Lägg till</button></form>
      {initial && <small className="muted">Namnen används som nycklar i schemat; byt inte namn på ett barn som redan är med.</small>}
    </div>

    {children.length>1 && <div className="field"><span>Grannar</span>
      <small className="muted">Barn som bor nära varandra. De åker i samma bil när en av dem kör och alla får plats.</small>
      <div className="chips">{children.map(c=><button type="button" key={c} className={"chip"+(neighbours.includes(c)?" on":"")} onClick={()=>toggleNeighbour(c)}>{c}</button>)}</div>
    </div>}

    <div className="field"><span>Träningar</span>
      <small className="muted">Bilarna åker dit till starttiden och hem från sluttiden.</small>
      <div className="training-rows">{weekdays.map(day=>{const t=trainings[day]; return <div key={day} className={"training-row"+(t?" on":"")}>
        <label><input type="checkbox" checked={!!t} onChange={()=>toggleDay(day)}/><span className="day-full">{day}</span><span className="day-short">{shortDay(day)}</span></label>
        {t && <><input type="time" value={t.start} onChange={e=>setTime(day,"start",e.target.value)} aria-label={day+" start"}/>–<input type="time" value={t.end} onChange={e=>setTime(day,"end",e.target.value)} aria-label={day+" slut"}/></>}
      </div>;})}</div>
    </div>

    <label className="toggle same-driver"><input type="checkbox" checked={sameDriver} onChange={e=>setSameDriver(e.target.checked)}/><span className="switch"/>
      <span><b>Samma förare dit och hem</b><small className="muted">Den som kör dit kör i första hand även hem, t.ex. när man stannar kvar under träningen. Kan föraren inte köra hem väljs någon annan.</small></span></label>

    <div className="field"><span>Säsong</span>
      <div className="season-row"><input type="date" value={seasonStart} onChange={e=>setSeasonStart(e.target.value)} aria-label="Säsongen börjar"/>–<input type="date" value={seasonEnd} onChange={e=>setSeasonEnd(e.target.value)} aria-label="Säsongen slutar"/></div>
    </div>

    {error && <p className="pin-error">{error}</p>}
    <div className="modal-actions">{onCancel && <button className="secondary" onClick={onCancel}>Avbryt</button>}<span className="spacer"/><button className="primary" disabled={saving} onClick={save}>{saving?"Sparar…":saveLabel}</button></div>
  </div>;
}
