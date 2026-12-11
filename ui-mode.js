// Run in the head before rendering so navigation keeps the chosen appearance.
(()=>{
 if(window.snowstudyUI)return;
 const KEY='snowstudy_ui_mode_v1',root=document.documentElement;
 const valid=mode=>mode==='browser'||mode==='app';
 function read(){try{const mode=localStorage.getItem(KEY);return valid(mode)?mode:'browser'}catch{return 'browser'}}
 let current=read();
 function apply(mode){current=valid(mode)?mode:'browser';root.setAttribute('data-ui',current)}
 function changed(saved){window.dispatchEvent(new CustomEvent('snowstudy:ui-change',{detail:{mode:current,saved}}))}
 apply(current);
 window.snowstudyUI=Object.freeze({
  getMode:()=>current,
  setMode(mode){
   if(!valid(mode))throw new TypeError('Unknown UI mode');
   let saved=true;try{localStorage.setItem(KEY,mode)}catch{saved=false}
   apply(mode);changed(saved);return saved;
  }
 });
 window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null){apply(read());changed(true)}});
})();
