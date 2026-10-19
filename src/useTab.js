import { useCallback, useEffect, useState } from "react";

// Flikarna har egna adresser under gruppens adress (/g/{id}/korschema osv.) så att man stannar på samma flik
// vid omladdning och tillbaka-knappen fungerar. Hosting skickar alla adresser till index.html.
const paths={home:"",schedule:"/korschema",balance:"/korsaldo",settings:"/installningar"};
const tabFromPath=base=>{
  const rest=location.pathname.slice(base.length).replace(/\/+$/,"");
  return Object.keys(paths).find(t=>paths[t]===rest)??"home";
};

export function useTab(base){
  const [tab,setTabState]=useState(()=>tabFromPath(base));
  useEffect(()=>{
    const onPop=()=>setTabState(tabFromPath(base));
    addEventListener("popstate",onPop);
    return ()=>removeEventListener("popstate",onPop);
  },[base]);
  const setTab=useCallback(t=>{
    const path=base+paths[t];
    if(path!==location.pathname) history.pushState(null,"",path+location.search);
    setTabState(t);
    scrollTo(0,0);
  },[base]);
  return [tab,setTab];
}
