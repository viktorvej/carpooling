import { useEffect } from "react";
import { useDeviceValue } from "../storage.js";

// "light" eller "dark" tvingar ett tema; utan värde följer appen enhetens inställning. Gäller alla grupper.
export function useTheme(){
  const [theme,setTheme]=useDeviceValue("theme");
  useEffect(()=>{
    if(theme) document.documentElement.dataset.theme=theme; else delete document.documentElement.dataset.theme;
  },[theme]);
  return [theme,setTheme];
}

// Enkel sida utan flikar: startsidan, /admin och "hittar inte gruppen".
export function Page({title,subtitle,children}){
  useTheme();
  return <div className="app simple">
    <header><div className="header-inner"><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div></header>
    <main>{children}</main>
  </div>;
}

export function NotFound(){
  return <Page title="🚗 Samåkning">
    <div className="card"><h3>Hittar inte gruppen</h3>
      <p className="muted">Länken stämmer inte, eller så har gruppen tagits bort. Kontrollera att du fått med hela länken, eller be den som skickade den om en ny.</p>
      <a className="link-btn" href="/">Till startsidan</a></div>
  </Page>;
}
