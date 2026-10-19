import { useEffect, useState } from "react";
import { mockToday } from "./clock.js";

const suffix=mockToday ? "-test" : "";
const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
const write=(k,v)=>{try{if(v) localStorage.setItem(k,v); else localStorage.removeItem(k);}catch{}};

// Värden som bara gäller den här enheten (t.ex. vem som använder den), inte den gemensamma datan.
// Med groupId gäller värdet bara i den gruppen, så att samma förälder kan vara med i flera grupper.
export function useDeviceValue(name,groupId){
  const storageKey="carpooling-"+name+(groupId?"-"+groupId:"")+suffix;
  const [value,setValue]=useState(()=>read(storageKey));
  useEffect(()=>write(storageKey,value),[storageKey,value]);
  return [value,setValue];
}

// Grupper som öppnats på den här enheten, senast öppnade först: [{id, name}].
const groupsKey="carpooling-groups"+suffix;
export function knownGroups(){
  try{const list=JSON.parse(read(groupsKey)); return Array.isArray(list) ? list : [];}catch{return [];}
}
export function rememberGroup(id,name){
  const list=knownGroups();
  if(list[0]?.id===id && list[0]?.name===name) return;
  write(groupsKey,JSON.stringify([{id,name},...list.filter(g=>g.id!==id)]));
}
export function forgetGroup(id){write(groupsKey,JSON.stringify(knownGroups().filter(g=>g.id!==id)))}
