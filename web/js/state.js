// Estado compartilhado da sessão e navegação entre telas.
// Os módulos não se importam em ciclo: cada um registra em `nav` as funções que os outros chamam (main.js liga tudo).
import { db, doc, collection } from './firebase.js';

export const S={
  user:null,        // conta do Firebase Auth
  profile:null,     // users/{uid}: { name, familyId, createdAt }
  familyId:null,
  family:null,      // families/{familyId}
  members:new Map(),// uid → members/{uid}, em tempo real com o diário aberto
  leaving:false,    // saída ou exclusão feita pela própria pessoa (não é perda de acesso)
};
export const isOwner=()=>!!(S.family&&S.user&&S.family.ownerUid===S.user.uid);
export const myName=()=>S.profile&&S.profile.name||'';

export const nav={};   // route, openDiary, closeDiary, welcome, invite, feedSaved…: preenchidos em main.js

export const refs={
  user:()=>doc(db,'users',S.user.uid),
  family:(f=S.familyId)=>doc(db,'families',f),
  member:(uid=S.user.uid,f=S.familyId)=>doc(db,'families',f,'members',uid),
  members:(f=S.familyId)=>collection(db,'families',f,'members'),
  feeds:(f=S.familyId)=>collection(db,'families',f,'feeds'),
  growth:(f=S.familyId)=>collection(db,'families',f,'growth'),
  now:(f=S.familyId)=>doc(db,'families',f,'state','now'),
  invites:()=>collection(db,'invites'),
  invite:code=>doc(db,'invites',code),
};
