export const APP_VERSION='2026.12.11-trial1';
export const PRIVATE_BASE='snowstudy_log_private_v1';
export const TIMER_BASE='snowstudy_log_timer_v1';
export const LEGACY_OWNER='snowstudy_app_legacy_owner_v1';
export const ACTIVE_USER='snowstudy_app_user_v1';
export const INTERNAL_DOMAIN='accounts.invalid';
export const firebaseConfig={apiKey:'AIzaSyDAfU0ISnB1aAAsrNeB1vKCflqIQ-MiiGk',authDomain:'snowstudy-3fd16.firebaseapp.com',projectId:'snowstudy-3fd16',storageBucket:'snowstudy-3fd16.firebasestorage.app',messagingSenderId:'253202554905',appId:'1:253202554905:web:dd812c84a34e8b369dca88',measurementId:'G-2995QPBZKF'};

export function bindStudyStorage(uid,storage=localStorage){
 if(typeof uid!=='string'||!uid||uid.includes('/'))throw Error('アカウントを確認できません。');
 const keys={localKey:PRIVATE_BASE+':'+uid,timerKey:TIMER_BASE+':'+uid};
 // Claim old, device-only data once, before any account switch. Keep the old
 // values untouched for rollback; another account must never inherit them.
 let owner=storage.getItem(LEGACY_OWNER);
 if(!owner&&(storage.getItem(PRIVATE_BASE)!==null||storage.getItem(TIMER_BASE)!==null)){
  owner=storage.getItem(ACTIVE_USER)||uid;storage.setItem(LEGACY_OWNER,owner);
 }
 if(owner===uid)for(const [oldKey,newKey] of [[PRIVATE_BASE,keys.localKey],[TIMER_BASE,keys.timerKey]]){
  if(storage.getItem(newKey)===null&&storage.getItem(oldKey)!==null)storage.setItem(newKey,storage.getItem(oldKey));
 }
 storage.setItem(ACTIVE_USER,uid);return keys;
}
export function parseJSON(text,fallback){try{return JSON.parse(text)??fallback}catch{return fallback}}
export function normalizeId(value){return String(value).trim().toUpperCase().replace(/[\s-]/g,'')}
export function internalEmail(id){
 const normalized=normalizeId(id);
 if(!/^[A-HJ-NP-Z2-9]{20}$/.test(normalized))throw Error('引き継ぎIDを確認してね。');
 return normalized.toLowerCase()+'@'+INTERNAL_DOMAIN;
}
export function displayId(email){
 if(typeof email!=='string'||!email.endsWith('@'+INTERNAL_DOMAIN))return '';
 const id=email.split('@')[0].toUpperCase();
 return /^[A-HJ-NP-Z2-9]{20}$/.test(id)?id.match(/.{4}/g).join('-'):'';
}
export function generateCredentials(random=globalThis.crypto){
 const bytes=random.getRandomValues(new Uint8Array(52));
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const id=Array.from(bytes.slice(0,20),b=>alphabet[b&31]).join('');
 const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
 const password=Array.from(bytes.slice(20,48),b=>chars[b&63]).join('')+'Aa2!';
 return {id:id.match(/.{4}/g).join('-'),email:internalEmail(id),password};
}
export function runningTimer(uid,storage=localStorage){
 const keys=bindStudyStorage(uid,storage),timer=parseJSON(storage.getItem(keys.timerKey),{});
 return Number.isFinite(timer.startedAt)&&timer.startedAt>0;
}
function validPrivate(data){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('振り返りのデータ形式が違います。');
 const out={goal:typeof data.goal==='string'?data.goal.slice(0,2000):'',days:{}};
 const entries=Object.entries(data.days||{});if(entries.length>5000)throw Error('保存日数が多すぎます。');
 for(const [date,day] of entries){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!day||typeof day!=='object'||!Array.isArray(day.todos)||day.todos.length>1000)throw Error('振り返りの日付やToDoを確認してね。');
  out.days[date]={good:typeof day.good==='string'?day.good.slice(0,5000):'',improve:typeof day.improve==='string'?day.improve.slice(0,5000):'',todos:day.todos.map(t=>{
   if(!t||typeof t.text!=='string')throw Error('ToDoの形式が違います。');
   return {text:t.text.slice(0,120),done:t.done===true};
  })};
 }
 return out;
}
export function exportLocalBackup(uid,storage=localStorage){
 const keys=bindStudyStorage(uid,storage);
 if(runningTimer(uid,storage))throw Error('勉強記録でタイマーを一時停止してから保存してね。');
 const words={};
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i),value=storage.getItem(key);
  if(key?.startsWith('word20_done_')&&key.length<=150&&value==='1')words[key]='1';
 }
 const seen=parseJSON(storage.getItem('word20_seen_words_v1'),[]);
 if(Array.isArray(seen))words.word20_seen_words_v1=JSON.stringify(seen.filter(x=>typeof x==='string'&&x.length<=100).slice(0,3000));
 const rawTimer=parseJSON(storage.getItem(keys.timerKey),{elapsed:0,startedAt:null});
 const timer={elapsed:Number.isFinite(rawTimer.elapsed)?Math.max(0,Math.min(86400000,rawTimer.elapsed)):0,startedAt:null};
 return {format:'snow-study-local-backup',version:1,uid,createdAt:new Date().toISOString(),private:validPrivate(parseJSON(storage.getItem(keys.localKey),{goal:'',days:{}})),timer,words};
}
export function importLocalBackup(backup,uid,storage=localStorage){
 if(!backup||backup.format!=='snow-study-local-backup'||backup.version!==1)throw Error('このアプリのバックアップファイルを選んでね。');
 if(backup.uid!==uid)throw Error('保存元と同じ引き継ぎIDでログインしてから読み込んでね。');
 if(runningTimer(uid,storage))throw Error('タイマーを一時停止してから読み込んでね。');
 const privateData=validPrivate(backup.private),timer=backup.timer;
 if(!timer||!Number.isFinite(timer.elapsed)||timer.elapsed<0||timer.elapsed>86400000||timer.startedAt!==null)throw Error('タイマーのデータを確認してね。');
 const wordEntries=Object.entries(backup.words||{});if(wordEntries.length>3001)throw Error('単語データが多すぎます。');
 for(const [key,value] of wordEntries){
  if(key==='word20_seen_words_v1'){
   const words=parseJSON(value,null);if(!Array.isArray(words)||words.length>3000||words.some(w=>typeof w!=='string'||w.length>100))throw Error('単語履歴の形式が違います。');
  }else if(!key.startsWith('word20_done_')||key.length>150||value!=='1')throw Error('この形式のデータは読み込めません。');
 }
 const keys=bindStudyStorage(uid,storage),updates=[[keys.localKey,JSON.stringify(privateData)],[keys.timerKey,JSON.stringify(timer)],...wordEntries];
 const previous=updates.map(([key])=>[key,storage.getItem(key)]);
 try{for(const [key,value] of updates)storage.setItem(key,value)}
 catch(e){for(const [key,value] of previous.reverse()){try{if(value===null)storage.removeItem(key);else storage.setItem(key,value)}catch{}}throw Error('端末の保存容量を確認して、もう一度試してね。')}
 return {days:Object.keys(privateData.days).length,words:wordEntries.filter(([key])=>key.startsWith('word20_done_')).length};
}
