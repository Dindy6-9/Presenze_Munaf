// STORAGE.JS - Firebase Firestore per Presenze MUNAF (come Agenda/Scrivania)
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";
import { getFirestore, collection, doc, setDoc, getDoc, getDocs, deleteDoc } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
const firebaseConfig = { apiKey: "AIzaSyCyCcHTttXQkPXgXlWSDGonjCr1CT_fk2A",
  authDomain: "agenda-personale-a541c.firebaseapp.com",
  projectId: "agenda-personale-a541c",
  storageBucket: "agenda-personale-a541c.firebasestorage.app",
  messagingSenderId: "725759340576",
  appId: "1:725759340576:web:4e70a7806a1af9d97acc45" };
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
let ready=null;
let userKey=null;
async function ensureUserKey(){
  if(userKey) return userKey;
  let code=localStorage.getItem('presenze_codice_personale');
  if(!code){
    while(true){
      code=prompt('Codice personale Presenze MUNAF\n\nScegli un codice tuo, almeno 8 caratteri con lettere e numeri (non il tuo nome, non solo cifre), e usalo su telefono e PC. Maiuscole e minuscole non contano. Ogni collega deve usare un codice diverso: così ognuno vede solo le proprie presenze.\n\nNon dimenticarlo: senza codice i dati non si ritrovano.');
      if(code===null) throw new Error('Codice personale non inserito');
      code=code.trim().toLowerCase().replace(/\s+/g,'');
      if(code.length>=8 && /[a-zàèéìòù]/.test(code) && /\d/.test(code)) break;
      alert('Codice troppo corto o senza numeri: servono almeno 8 caratteri, con lettere e numeri.');
    }
    localStorage.setItem('presenze_codice_personale',code);
  } else {
    code=code.trim().toLowerCase().replace(/\s+/g,'');
    localStorage.setItem('presenze_codice_personale',code);
  }
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('presenze-munaf:'+code));
  userKey=[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);
  return userKey;
}
function settingsCollection(){ return 'presenze_'+userKey+'_settings'; }
function entriesCollection(){ return 'presenze_'+userKey+'_entries'; }
function cambiaCodicePresenze(){
  if(confirm('Cambiare codice personale?\n\nVedrai le presenze collegate al nuovo codice. Quelle del codice attuale restano salvate e le ritrovi reinserendo quel codice.')){
    localStorage.removeItem('presenze_codice_personale');
    location.reload();
  }
}
async function initDB(){ await ensureUserKey(); if(!ready) ready=signInAnonymously(auth); await ready; return db; }
function generateId(){ return Date.now().toString(36)+Math.random().toString(36).substr(2); }
async function saveSetting(key,value){ await initDB(); await setDoc(doc(db,settingsCollection(),key),{key,value}); }
async function getSetting(key){ await initDB(); const s=await getDoc(doc(db,settingsCollection(),key)); return s.exists()?s.data().value:null; }
async function getAllSettings(){ await initDB(); const snap=await getDocs(collection(db,settingsCollection())); const o={}; snap.forEach(d=>o[d.data().key]=d.data().value); return o; }
async function saveEntry(entry){ await initDB(); if(!entry.id) entry.id=generateId(); await setDoc(doc(db,entriesCollection(),entry.id),entry); return entry; }
async function getEntry(id){ await initDB(); const s=await getDoc(doc(db,entriesCollection(),id)); return s.exists()?s.data():null; }
async function getAllEntries(){ await initDB(); const snap=await getDocs(collection(db,entriesCollection())); const a=[]; snap.forEach(d=>a.push(d.data())); return a.sort((x,y)=>x.date.localeCompare(y.date)); }
async function getEntryByDate(date){ const all=await getAllEntries(); return all.find(e=>e.date===date)||null; }
async function getEntriesByMonth(year,month){ const all=await getAllEntries(); const p=`${year}-${String(month).padStart(2,'0')}`; return all.filter(e=>e.date.startsWith(p)); }
async function deleteEntry(id){ await initDB(); await deleteDoc(doc(db,entriesCollection(),id)); }
async function exportBackup(){ const entries=await getAllEntries(); const settings=await getAllSettings(); const blob=new Blob([JSON.stringify({version:1,exportDate:new Date().toISOString(),settings,entries},null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`backup_presenze_${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url); }
async function importBackup(file){ return new Promise((resolve,reject)=>{ const r=new FileReader(); r.onload=async e=>{ try{ const b=JSON.parse(e.target.result); for(const [k,v] of Object.entries(b.settings)) await saveSetting(k,v); for(const en of b.entries) await saveEntry(en); resolve(b); }catch(err){reject(err);} }; r.onerror=()=>reject(new Error('Errore lettura file')); r.readAsText(file); }); }
Object.assign(window,{initDB,cambiaCodicePresenze,saveSetting,getSetting,getAllSettings,saveEntry,getEntry,getEntryByDate,getAllEntries,getEntriesByMonth,deleteEntry,exportBackup,importBackup,generateId});
