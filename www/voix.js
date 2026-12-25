// Lecture à voix haute : moteur natif sur Android, speechSynthesis dans un navigateur
window.VOIX=(function(){
  const PRESETS={anchor:{pitch:0.95,rate:1},man:{pitch:0.85,rate:1},woman:{pitch:1.15,rate:1},oldman:{pitch:0.65,rate:0.8},oldwoman:{pitch:0.95,rate:0.78},boy:{pitch:1.45,rate:1.05},girl:{pitch:1.75,rate:1.05}};
  const native=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.TextToSpeech;
  const web=window.speechSynthesis;
  let voices=[],queue=[],pos=0,state='stop',run=0,onChange=()=>{};

  async function loadVoices(){
    try{voices=native?(await native.getSupportedVoices()).voices:(web?web.getVoices():[])}catch(e){voices=[]}
    return voices;
  }
  if(!native&&web)web.onvoiceschanged=loadVoices;
  const voicesFor=lang=>voices.map((v,index)=>({v,index})).filter(x=>x.v.lang.toLowerCase().replace('_','-').split('-')[0]===lang);

  const prefs=id=>Object.assign({},PRESETS[id],(store.get('voices',{})||{})[id]);
  function setPref(id,key,val){const all=store.get('voices',{});all[id]=Object.assign({},all[id],{[key]:val});store.set('voices',all)}
  function resetPref(id){const all=store.get('voices',{});delete all[id];store.set('voices',all)}
  const current=()=>store.get('preset','man');

  function say(item){
    const {text,lang}=item,p=prefs(item.voice||current());
    if(item.mine)p.rate*=store.get('textRate',1); // réglage de l’écran « Mon texte »
    const uri=p['voice_'+lang],found=uri&&voicesFor(lang).find(x=>x.v.voiceURI===uri);
    const tag={ar:'ar-SA',fr:'fr-FR',en:'en-US'}[lang];
    if(native){
      const o={text,lang:found?found.v.lang:tag,pitch:p.pitch,rate:p.rate,volume:1,category:'playback'};
      if(found)o.voice=found.index;
      return native.speak(o);
    }
    if(!web)return Promise.reject(new Error('no tts'));
    return new Promise((ok,ko)=>{
      const u=new SpeechSynthesisUtterance(text);
      u.lang=tag;u.pitch=p.pitch;u.rate=p.rate;if(found)u.voice=found.v;
      u.onend=ok;u.onerror=ko;web.speak(u);
    });
  }
  async function halt(){try{if(native)await native.stop();else if(web)web.cancel()}catch(e){}}

  // Coupe les longs paragraphes : les moteurs vocaux limitent la longueur d'un texte
  function split(text,max=250){
    const out=[];let cur='';
    (text.replace(/\s+/g,' ').trim().match(/[^.!?؟؛:]+[.!?؟؛:»"﴾)]*\s*|[.!?؟؛:]+\s*/g)||[]).forEach(s=>{
      if(cur&&(cur+s).length>max){out.push(cur);cur=''}
      cur+=s;
      while(cur.length>max){let i=cur.lastIndexOf(' ',max);if(i<1)i=max;out.push(cur.slice(0,i));cur=cur.slice(i+1)}
    });
    if(cur.trim())out.push(cur);
    return out.map(s=>s.trim()).filter(s=>/[\p{L}\p{N}]/u.test(s));
  }

  async function loop(){
    const me=++run;
    await halt();
    while(me===run&&state==='play'&&pos<queue.length){
      const item=queue[pos];onChange(state,item);
      try{await say(item)}
      catch(e){if(me===run){state='stop';onChange('error',item)}return}
      if(me===run&&state==='play')pos++;
    }
    if(me===run&&state==='play'){state='stop';onChange(state,null)}
  }
  return {
    PRESETS,loadVoices,voicesFor,prefs,setPref,resetPref,current,split,
    canInstall:!!(native&&/Android/i.test(navigator.userAgent)),
    install:()=>native&&native.openInstall().catch(()=>{}),
    set onchange(f){onChange=f},
    get state(){return state},
    start(items){queue=items;pos=0;if(!queue.length)return;state='play';loop()},
    toggle(){if(state==='play'){state='pause';run++;halt();onChange(state,queue[pos])}else if(state==='pause'){state='play';loop()}},
    skip(d){if(state==='stop')return;pos=Math.max(0,Math.min(queue.length-1,pos+d));if(state==='play')loop();else onChange(state,queue[pos])},
    restart(){if(state==='play')loop()},
    stop(){const was=state;state='stop';run++;halt();if(was!=='stop')onChange(state,null)}
  };
})();
