import { createContext, useContext } from "react";
import { weekdays } from "./dates.js";

// En samåkningsgrupp. Inställningarna ligger i gruppens dokument ({root}/{id}, se firestoreState.js):
//   name          visas överst i appen
//   children      barnens namn, i den ordning de visas
//   neighbours    barn som bor nära varandra och helst åker i samma bil (se assignCars)
//   trainings     {veckodag: {start, end, from?}}; from = första datum när dagen lagts till under säsongen
//   seasonStart/seasonEnd  "ÅÅÅÅ-MM-DD"
//   sameDriver    den som kör dit kör i första hand även hem (man stannar kvar under träningen)
//   admins        uid för de inloggade som får ändra gruppen
//   migratedFrom  (bara handbollsgruppen) laget i den gamla appen som gruppen flyttades från, se legacy.js
// Gruppens id är hemligt och slumpat: den som har länken (/g/{id}) kommer åt gruppen, utan konto.
export const GroupContext=createContext(null);
export const useGroup=()=>useContext(GroupContext);

export const trainingDays=trainings=>weekdays.filter(d=>trainings[d]);

// id, days (träningsdagarna i veckoordning) och fromMain läggs till här och sparas inte.
export function groupFromDoc(id,data,{fromMain=false}={}){
  return {id,name:data.name,children:data.children,neighbours:data.neighbours||[],trainings:data.trainings,
    seasonStart:data.seasonStart,seasonEnd:data.seasonEnd,sameDriver:!!data.sameDriver,admins:data.admins||[],
    ...(data.migratedFrom?{migratedFrom:data.migratedFrom}:{}),fromMain,days:trainingDays(data.trainings)};
}
export function groupToDoc(g){
  const {name,children,neighbours,trainings,seasonStart,seasonEnd,sameDriver,admins,migratedFrom}=g;
  return {name,children,neighbours,trainings,seasonStart,seasonEnd,sameDriver:!!sameDriver,admins,...(migratedFrom?{migratedFrom}:{})};
}

// 14 tecken utan förväxlingsbara tecken (0/O, 1/l/I): ungefär 80 bitar, går inte att gissa.
const idChars="abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newGroupId(){return [...crypto.getRandomValues(new Uint8Array(14))].map(b=>idChars[b%idChars.length]).join("")}

export const groupPath=id=>"/g/"+id;
export const groupLink=id=>location.origin+groupPath(id);
