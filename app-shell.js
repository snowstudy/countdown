const root=new URL('./',import.meta.url),page=location.pathname.split('/').pop()||'index.html';
document.body.classList.add('pwa-shell');
const inLINE=/Line\//i.test(navigator.userAgent);
const displayMode=matchMedia('(display-mode: standalone)');
let installed=displayMode.matches||navigator.standalone===true;
const install=document.createElement('button');install.type='button';install.className='quick-link';install.textContent='ホーム画面に追加';install.hidden=installed;
const account=document.createElement('a');account.className='quick-link';account.href=new URL('account.html',root).href;account.textContent='引き継ぎ・設定';
// Use the home page's existing button grid so appearance and interactions match.
if(page==='index.html')document.querySelector('.quick-links')?.append(install,account);
if(window.snowstudyUI){
 const ui=window.snowstudyUI,toolbar=document.createElement('div');toolbar.className='ui-toolbar';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='ui-switch';toggle.textContent='UI切り替え';toggle.setAttribute('aria-haspopup','dialog');toggle.setAttribute('aria-controls','ui-mode-dialog');toolbar.append(toggle);document.body.prepend(toolbar);
 const picker=document.createElement('dialog');picker.id='ui-mode-dialog';picker.className='app-dialog ui-mode-dialog';picker.setAttribute('aria-labelledby','ui-mode-title');
 const heading=document.createElement('h2');heading.id='ui-mode-title';heading.textContent='UI切り替え';
 const note=document.createElement('p');note.textContent='好きな見た目を選んでね。選んだUIは次に開いたときも使えます。';
 const choices=document.createElement('div');choices.className='ui-mode-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label','表示するUI');
 const status=document.createElement('p');status.className='ui-mode-status';status.setAttribute('role','status');
 const buttons=[];
 for(const [mode,label] of [['browser','ブラウザ用'],['app','アプリ用']]){
  const button=document.createElement('button');button.type='button';button.textContent=label;
  button.onclick=()=>{if(ui.setMode(mode))picker.close();else status.textContent='表示を切り替えましたが、選択を保存できませんでした。この画面を開き直すと元に戻る場合があります。'};
  choices.append(button);buttons.push([mode,label,button]);
 }
 function syncUI(){for(const [mode,label,button] of buttons){const active=ui.getMode()===mode;button.setAttribute('aria-pressed',String(active));if(active)toggle.setAttribute('aria-label','UI切り替え。現在は'+label)}}
 const close=document.createElement('button');close.type='button';close.textContent='閉じる';close.onclick=()=>picker.close();
 picker.append(heading,note,choices,status,close);document.body.append(picker);syncUI();window.addEventListener('snowstudy:ui-change',syncUI);
 toggle.onclick=()=>{status.textContent='';syncUI();if(!picker.open)picker.showModal()};
}
function syncDisplayMode(){
 installed=displayMode.matches||navigator.standalone===true;
 document.documentElement.classList.toggle('pwa-standalone',installed);
 install.hidden=installed;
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
