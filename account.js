import {getApps,getApp,initializeApp} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import {getAuth,onAuthStateChanged,EmailAuthProvider,linkWithCredential,signInWithEmailAndPassword,signInWithPopup,GoogleAuthProvider,signOut} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import {getFirestore,doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import {firebaseConfig,bindStudyStorage,generateCredentials,internalEmail,displayId,runningTimer,exportLocalBackup,importLocalBackup,ACTIVE_USER} from './app-core.js';

const app=getApps().length?getApp():initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const $=id=>document.getElementById(id);
const inLINE=/Line\//i.test(navigator.userAgent);
$('save-credentials').hidden=inLINE;
if(inLINE)$('credential-save-note').textContent='LINE内ではファイルに保存できません。「ID・パスワードをコピー」を押し、端末のメモに貼り付けてね。コピーできない場合は、IDとパスワードの欄をそれぞれ長押ししてコピーできます。両方を保管できるまで、この画面を閉じたり再読み込みしたりしないでね。';
let user=null,profile=null,epoch=0,ready=false,working=false,newCredentials=null,maintenance=false;
function message(id,text,error=false){const el=$(id);el.textContent=text;el.classList.toggle('error',error)}
function ownId(){return displayId(user?.email)}
function protectedAnonymous(){return !!user?.isAnonymous&&profile?.nicknameLocked===true}
function updateControls(){
 const disabled=!ready||working,protectedData=protectedAnonymous();
 $('login-button').disabled=disabled||protectedData;$('google-login').disabled=disabled||protectedData;
 $('create-credentials').disabled=disabled||maintenance||!protectedData;
 $('logout').disabled=disabled||protectedData||!!newCredentials&&!$('credentials-saved').checked;
 $('export-backup').disabled=disabled||!user;$('import-file').disabled=disabled||!user;$('import-backup').disabled=disabled||!user||!$('import-file').files.length;
 $('login-note').textContent=protectedData?'この画面の記録を残すため、先に上のボタンで引き継ぎ設定をしてね。設定後に別のIDへ切り替えられます。':'今まで使っていた画面で発行した情報を入力してね。';
}
function showCredentials(){
 const visible=!!newCredentials&&newCredentials.uid===user?.uid;
 $('new-credentials').hidden=!visible;
 $('create-section').hidden=!protectedAnonymous()&&!visible;
 if(visible){$('generated-id').value=newCredentials.id;$('generated-password').value=newCredentials.password;}
}
function describeError(error){
 const code=error?.code||'';
 if(code==='auth/operation-not-allowed')return '引き継ぎ設定がまだ有効になっていません。運営に連絡してね。';
 if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-login-credentials'].includes(code))return 'IDかパスワードを確認してね。';
 if(['auth/email-already-in-use','auth/credential-already-in-use','auth/provider-already-linked'].includes(code))return 'すでに引き継ぎ設定があるようです。ページを再読み込みして確認してね。';
 if(code==='auth/too-many-requests')return '試行回数が多くなっています。少し時間を置いて試してね。';
 if(code==='auth/network-request-failed'||!navigator.onLine)return '通信できる状態でもう一度試してね。';
 if(code==='auth/popup-closed-by-user')return 'Googleログインを閉じました。';
 if(code==='auth/popup-blocked'||code==='auth/operation-not-supported-in-this-environment')return 'このブラウザでは進めませんでした。外部ブラウザで開いてね。';
 if(code==='auth/user-disabled')return 'このアカウントは利用できません。運営に確認してね。';
 if(code==='auth/weak-password'||code==='auth/password-does-not-meet-requirements')return 'パスワードの条件を確認できませんでした。運営に連絡してね。';
 if(code==='auth/invalid-email')return '引き継ぎIDを認証用に設定できませんでした。運営に連絡してね。';
 return error?.code?'設定を完了できませんでした。少し時間を置いて試してね。':error.message||'もう一度試してね。';
}
async function action(messageId,fn){
 if(working||!ready)return;working=true;updateControls();message(messageId,'確認しています…');
 try{await fn()}catch(e){message(messageId,describeError(e),true)}finally{working=false;updateControls()}
}
onAuthStateChanged(auth,async current=>{
 const ticket=++epoch;ready=false;user=current;profile=null;
 if(newCredentials?.uid!==current?.uid)newCredentials=null;
 $('current-account').textContent=current?'登録情報を確認しています…':'このブラウザではログインしていません。';
 $('current-detail').textContent='';$('create-section').hidden=true;$('linked-section').hidden=true;$('logout').hidden=!current;showCredentials();updateControls();
 try{
  if(current)bindStudyStorage(current.uid);
  else localStorage.removeItem(ACTIVE_USER);
  const setting=await getDoc(doc(db,'settings','studyLog'));
  if(ticket!==epoch)return;maintenance=setting.exists()&&setting.data().maintenance===true;
  if(current){
   const ban=await getDoc(doc(db,'accessBans',current.uid));if(ticket!==epoch)return;
   if(ban.exists())throw Error('このアカウントは利用停止中です。運営に確認してね。');
   const snap=await getDoc(doc(db,'users',current.uid));if(ticket!==epoch)return;
   profile=snap.exists()?snap.data():null;
   $('current-account').textContent=profile?.nickname?profile.nickname+' のアカウント':'ニックネームはまだ登録されていません。';
   const id=ownId();
   $('current-detail').textContent=maintenance?'現在はメンテナンス中です。':id?'引き継ぎIDでログイン中です。':current.isAnonymous?'この端末の記録です。引き継ぎ設定をすると別のブラウザでも使えます。':'Googleなどで連携済みのアカウントです。';
   $('linked-section').hidden=!id;$('linked-id').value=id;
   if(!profile?.nicknameLocked&&current.isAnonymous)$('current-detail').textContent='先に「勉強記録」でニックネームを登録してね。';
  }
  ready=true;showCredentials();updateControls();
 }catch(e){if(ticket!==epoch)return;$('current-account').textContent=describeError(e);$('current-detail').textContent='通信状態を確認し、必要なら勉強記録ページから利用状態を確認してね。';ready=false;updateControls();}
});
$('create-credentials').onclick=()=>action('create-message',async()=>{
 if(!protectedAnonymous()||maintenance)throw Error('登録した記録を確認してから試してね。');
 const current=auth.currentUser,credentials=generateCredentials();
 if(current?.uid!==user?.uid)throw Error('アカウントが切り替わったため、ページを開き直してね。');
 const result=await linkWithCredential(current,EmailAuthProvider.credential(credentials.email,credentials.password));
 // Linking must retain the UID; do not create a replacement account or copy
 // public nickname reservations into a new user document.
 if(result.user.uid!==current.uid||auth.currentUser?.uid!==current.uid)throw Error('アカウントを確認できませんでした。運営に確認してね。');
 user=result.user;newCredentials={...credentials,uid:user.uid};
 $('credentials-saved').checked=false;showCredentials();$('linked-section').hidden=false;$('linked-id').value=credentials.id;
 message('create-message','設定できたよ！IDとパスワードを保存してね。');
});
function credentialsText(){if(!newCredentials)throw Error('発行した画面から保存してね。');return `高校受験生勉強会 引き継ぎ情報\n\n引き継ぎID：${newCredentials.id}\nパスワード：${newCredentials.password}\n\nアプリの「引き継ぎ・設定」で入力します。\n他の人には送らず、大切に保管してください。\n`}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('copy-credentials').onclick=async()=>{
 try{await navigator.clipboard.writeText(credentialsText());message('create-message','コピーしました。端末のメモに貼り付けて、IDとパスワードの両方を保管してね。')}
 catch{
  message('create-message',inLINE?'自動コピーが使えませんでした。IDとパスワードの欄をそれぞれ長押しし、「コピー」でメモに残してね。保存できるまでは、この画面を閉じたり再読み込みしたりしないでね。':'コピーできませんでした。「ファイルに保存」か、表示中のIDとパスワードをそれぞれ長押ししてコピーしてね。',true);
  if(inLINE&&newCredentials){$('generated-id').focus();$('generated-id').select()}
 }
};
$('save-credentials').onclick=()=>{
 if(inLINE){message('create-message','LINE内ではファイルに保存できません。「ID・パスワードをコピー」で端末のメモに貼り付けてね。');return}
 try{download('study-login.txt',credentialsText(),'text/plain;charset=utf-8');message('create-message','保存操作を開始しました。ダウンロード先にファイルがあることを確認してね。')}
 catch{message('create-message','ファイルを保存できませんでした。コピーして端末のメモに貼り付けてね。',true)}
};
$('credentials-saved').onchange=updateControls;
$('login-form').onsubmit=e=>{e.preventDefault();void action('login-message',async()=>{
 if(protectedAnonymous())throw Error('先に現在の記録の引き継ぎ設定をしてね。');
 if(newCredentials&&!$('credentials-saved').checked)throw Error('発行したIDとパスワードを保存してから切り替えてね。');
 const email=internalEmail($('login-id').value),password=$('login-password').value;
 if(user&&runningTimer(user.uid))throw Error('勉強記録でタイマーを一時停止してから切り替えてね。');
 if(user&&user.email!==email&&!confirm('別のアカウントに切り替える？今の引き継ぎ情報を保存したことを確認してね。')){message('login-message','切り替えを中止しました。');return}
 await signInWithEmailAndPassword(auth,email,password);$('login-password').value='';
 message('login-message','ログインできたよ！勉強記録で履歴を確認してね。');
 })};
$('google-login').onclick=()=>action('login-message',async()=>{
 if(protectedAnonymous())throw Error('先に現在の記録の引き継ぎ設定をしてね。');
 if(newCredentials&&!$('credentials-saved').checked)throw Error('発行したIDとパスワードを保存してから切り替えてね。');
 if(/Line\//i.test(navigator.userAgent))throw Error('GoogleログインはChromeやSafariで開いてから試してね。');
 if(user&&runningTimer(user.uid))throw Error('タイマーを一時停止してから切り替えてね。');
 if(user&&!confirm('Googleで連携済みのアカウントへ切り替える？今の引き継ぎ情報を保存したことを確認してね。')){message('login-message','切り替えを中止しました。');return}
 await signInWithPopup(auth,new GoogleAuthProvider());message('login-message','Googleでログインしました。');
});
$('logout').onclick=()=>action('login-message',async()=>{
 if(protectedAnonymous())throw Error('引き継ぎ情報を発行・保存してからログアウトしてね。');
 if(newCredentials&&!$('credentials-saved').checked)throw Error('IDとパスワードを保存したことを確認してね。');
 if(user&&runningTimer(user.uid))throw Error('タイマーを一時停止してからログアウトしてね。');
 if(!confirm('ログアウトする？保存したID・パスワードやGoogle連携で、またログインできます。')){message('login-message','ログアウトを中止しました。');return}
 await signOut(auth);newCredentials=null;$('generated-password').value='';message('login-message','ログアウトしました。');
});
$('export-backup').onclick=()=>action('backup-message',async()=>{
 if(!user)throw Error('先にログインしてね。');
 const backup=exportLocalBackup(user.uid);download('study-local-backup.json',JSON.stringify(backup,null,2),'application/json');
 message('backup-message','端末内データの保存用ファイルを作りました。引き継ぎ先では同じIDでログインして読み込んでね。');
});
$('import-file').onchange=updateControls;
$('import-backup').onclick=()=>action('backup-message',async()=>{
 const file=$('import-file').files[0];if(!file||!user)throw Error('ファイルとログイン状態を確認してね。');
 if(file.size>5*1024*1024)throw Error('5MB以内のバックアップファイルを選んでね。');
 let backup;try{backup=JSON.parse(await file.text())}catch{throw Error('バックアップファイルを読み込めませんでした。')}
 if(backup.uid!==user.uid)throw Error('保存元と同じ引き継ぎIDでログインしてね。');
 if(!confirm('この端末のToDo・振り返り・一時停止中のタイマーを、ファイルの内容で置き換える？勉強時間の履歴は変更しません。')){message('backup-message','読み込みを中止しました。');return}
 const result=importLocalBackup(backup,user.uid);message('backup-message',`${result.days}日分の端末内データと単語の習得チェックを読み込んだよ！`);
});
$('install-app').onclick=()=>window.dispatchEvent(new Event('snowstudy:install'));
$('test-notification').onclick=async()=>{
 const id='notification-message';
 try{
  if(!('Notification' in window)||!('serviceWorker' in navigator))throw Error('この環境では通知を使えません。ホーム画面に追加したアプリや対応ブラウザで試してね。');
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw Error('通知は許可されていません。必要なときに端末やブラウザの設定から変更できます。');
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('アプリの準備ができてから、もう一度試してね。')),8000))]);
  await reg.showNotification('高校受験生勉強会',{body:'通知の表示テストです。今日も一歩ずつ！',icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:'snow-study-notification-test',data:{url:new URL('index.html',location.href).href}});
  message(id,'テスト通知を表示しました。端末の集中モードなどで表示されない場合もあります。');
 }catch(e){message(id,e.message,true)}
};
window.addEventListener('pagehide',()=>{newCredentials=null;$('generated-password').value='';$('login-password').value='';$('new-credentials').hidden=true});
window.addEventListener('beforeunload',event=>{if(newCredentials&&!$('credentials-saved').checked){event.preventDefault();event.returnValue=''}});
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[href]');
 if(newCredentials&&!$('credentials-saved').checked&&link&&!link.download){event.preventDefault();message('create-message','発行したIDとパスワードを保存し、「保存しました」をチェックしてから移動してね。',true);$('new-credentials').scrollIntoView({behavior:'smooth',block:'center'})}
});
