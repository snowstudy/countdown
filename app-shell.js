const root=new URL('./',import.meta.url),page=location.pathname.split('/').pop()||'index.html';
document.body.classList.add('pwa-shell');
const inLINE=/Line\//i.test(navigator.userAgent);
const displayMode=matchMedia('(display-mode: standalone)');
let installed=displayMode.matches||navigator.standalone===true;
const svg=path=>`<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const items=[['index.html','ホーム',svg('<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>')],['words.html','英単語',svg('<path d="M12 5v16M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2Z"/>')],['study.html','勉強記録',svg('<circle cx="12" cy="14" r="8"/><path d="M12 10v5l3 2M9 2h6M12 2v4m6 1 2-2"/>')],['schedule.html','入試日程',svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>')]];
const nav=document.createElement('nav');nav.className='app-bottom-nav';nav.hidden=true;nav.setAttribute('aria-label','アプリのメニュー');
for(const [file,label,icon] of items){const link=document.createElement('a');link.href=new URL(file,root).href;link.innerHTML=icon;const text=document.createElement('span');text.textContent=label;link.append(text);if(page===file)link.setAttribute('aria-current','page');nav.append(link)}
document.body.append(nav);
const install=document.createElement('button');install.type='button';install.className='quick-link';install.textContent='ホーム画面に追加';install.hidden=installed;
const account=document.createElement('a');account.className='quick-link';account.href=new URL('account.html',root).href;account.textContent='引き継ぎ・設定';
// Use the home page's existing button grid so appearance and interactions match.
if(page==='index.html')document.querySelector('.quick-links')?.append(install,account);
function syncDisplayMode(){
 installed=displayMode.matches||navigator.standalone===true;
 document.documentElement.classList.toggle('pwa-standalone',installed);
 nav.hidden=!installed;install.hidden=installed;
}
syncDisplayMode();
if(displayMode.addEventListener)displayMode.addEventListener('change',syncDisplayMode);
else if(displayMode.addListener)displayMode.addListener(syncDisplayMode);
window.addEventListener('pageshow',syncDisplayMode);
const banner=document.createElement('p');banner.className='app-connection-banner';banner.hidden=true;document.body.prepend(banner);
function connection(){banner.hidden=navigator.onLine;banner.textContent='オフライン：保存済みの内容を表示しています。記録の同期には通信が必要です。'}
connection();window.addEventListener('online',connection);window.addEventListener('offline',connection);
const dialog=document.createElement('dialog');dialog.className='app-dialog';dialog.setAttribute('aria-label','ホーム画面に追加');document.body.append(dialog);
let installEvent=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;install.hidden=installed});
window.addEventListener('appinstalled',()=>{install.hidden=true;installEvent=null});
function installHelp(){
 dialog.replaceChildren();const title=document.createElement('h2');title.textContent='ホーム画面に追加';dialog.append(title);
 const info=document.createElement('p');
 if(inLINE){
  info.className='app-link-note';info.textContent='LINE内で勉強記録を使っている方は、先に「引き継ぎ・設定」でIDとパスワードを保存してね。外部ブラウザで同じIDを使うと、今の記録を引き継げます。';dialog.append(info);
  const settings=document.createElement('a');settings.href=new URL('account.html',root).href;settings.textContent='先に引き継ぎを設定';dialog.append(settings);
  const open=document.createElement('a'),url=new URL('index.html',root);url.searchParams.set('openExternalBrowser','1');open.href=url.href;open.textContent='外部ブラウザで開く';dialog.append(open);
 }else{
  info.textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?'共有ボタンから「ホーム画面に追加」を選んでね。「Webアプリとして開く」が表示されたらオンにします。':'ブラウザのメニューから「アプリをインストール」または「ホーム画面に追加」を選んでね。';dialog.append(info);
 }
 const close=document.createElement('button');close.type='button';close.textContent='閉じる';close.onclick=()=>dialog.close();dialog.append(close);dialog.showModal();
}
install.onclick=async()=>{if(installEvent&&!inLINE){const event=installEvent;installEvent=null;await event.prompt();await event.userChoice}else installHelp()};
window.addEventListener('snowstudy:install',()=>install.click());
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
 navigator.serviceWorker.register(new URL('sw.js',root).href,{scope:root.pathname}).then(reg=>{
  function offerUpdate(){
   if(!reg.waiting||!navigator.serviceWorker.controller||document.querySelector('.app-update'))return;
   const bar=document.createElement('div');bar.className='app-update';bar.setAttribute('role','status');
   const button=document.createElement('button');button.textContent='更新';button.type='button';button.onclick=()=>{if(confirm('入力中の内容を保存してから更新してね。アプリを更新する？')){navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});reg.waiting?.postMessage({type:'SKIP_WAITING'})}};
   bar.textContent='新しいバージョンを使えます。';bar.append(button);document.body.append(bar);
  }
  offerUpdate();reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')offerUpdate()})});
 }).catch(()=>{ /* The current online pages remain usable if installation fails. */ });
}
