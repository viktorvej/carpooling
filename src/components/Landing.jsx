import { knownGroups } from "../storage.js";
import { groupPath } from "../group.js";
import { Page } from "./Page.jsx";

// Startsidan (/). Grupperna nås bara via sina länkar; här visas de som öppnats på den här enheten.
export default function Landing(){
  const groups=knownGroups();
  return <Page title="🚗 Samåkning" subtitle="Gemensamt körschema">
    {groups.length>0 && <div className="card"><h3>Dina grupper</h3><p className="muted">Grupper du öppnat på den här enheten.</p>
      <div className="group-list">{groups.map(g=><a key={g.id} className="group-link" href={groupPath(g.id)}>{g.name}<span>›</span></a>)}</div></div>}
    <div className="card"><h3>{groups.length ? "Saknas en grupp?" : "Öppna din grupps länk"}</h3>
      <p className="muted">Varje samåkningsgrupp har en egen länk. Öppna länken du fått, t.ex. i lagets chatt, och spara sidan på hemskärmen så hittar du rätt direkt nästa gång.</p></div>
  </Page>;
}
