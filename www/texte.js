// « Mon texte » : on colle un article ou une histoire, l'application le lit.
// Une ligne « Femme : … », « Vieux : … » utilise la voix de ce personnage ; les autres, la voix du présentateur.
window.TEXTE=(function(){
  const $=id=>document.getElementById(id);
  const names={'présentateur':'anchor','vieux':'oldman','vieille':'oldwoman'};
  Object.values(I18N).forEach(d=>['anchor','man','woman','oldman','oldwoman','boy','girl'].forEach(k=>names[d[k].toLowerCase()]=k));
  const plugins=()=>(window.Capacitor&&window.Capacitor.Plugins)||{};
  const lang=()=>store.get('textLang','fr');
  let current='',full=false,lock=null,press,longPress=false;

  function segments(){
    const out=[],l=lang(),seg=new Intl.Segmenter(l,{granularity:'sentence'});
    store.get('text','').split('\n').forEach(line=>{
      let voice='anchor';
      const m=line.match(/^\s*([^:：]{2,20}?)\s*[:：]\s*(.+)$/);
      if(m&&names[m[1].toLowerCase()]){voice=names[m[1].toLowerCase()];line=m[2]}
      for(const s of seg.segment(line))VOIX.split(s.segment).forEach(t=>out.push({text:t,lang:l,voice,mine:true}));
    });
    return out;
  }
  function show(text){
    current=text;
    ['now','stageText'].forEach(id=>{const e=$(id);if(e){e.textContent=text;e.dir=lang()==='ar'?'rtl':'ltr'}});
  }
  function play(){
    if(VOIX.state==='pause')VOIX.toggle();
    else if(VOIX.state==='stop')VOIX.start(segments());
  }
  function pause(){if(VOIX.state==='play')VOIX.toggle()}
  async function paste(){
    let t='';
    try{t=plugins().Clipboard?(await plugins().Clipboard.read()).value:await navigator.clipboard.readText()}catch(e){}
    const box=$('tBox');if(!box)return;
    if(!t){box.focus();return} // presse-papiers inaccessible : coller à la main
    VOIX.stop();box.value=t;store.set('text',t);show('');
  }
  async function enter(){
    full=true;$('stage').style.display='flex';show(current||(segments()[0]||{}).text||'');
    try{await plugins().StatusBar?.hide()}catch(e){}
    try{lock=await navigator.wakeLock?.request('screen')}catch(e){}
  }
  async function leave(){
    if(!full)return false;
    full=false;$('stage').style.display='none';
    try{await plugins().StatusBar?.show()}catch(e){}
    try{await lock?.release()}catch(e){}
    return true;
  }
  // Plein écran sans boutons : toucher = lire / pause, appui long = quitter
  const stage=$('stage');
  stage.addEventListener('pointerdown',()=>{longPress=false;press=setTimeout(()=>{longPress=true},700)});
  stage.addEventListener('pointerup',()=>{clearTimeout(press);if(longPress)leave();else VOIX.state==='play'?pause():play()});
  stage.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('keydown',e=>{if(e.key==='Escape')leave()});

  function render(main,L){
    current='';
    const rate=store.get('textRate',1);
    main.innerHTML='<textarea id="tBox" dir="auto" placeholder="'+L('textPh')+'"></textarea>'
      +'<div class="row">'+[['paste','📋'],['play','▶'],['pause','⏸'],['stop','⏹'],['clear','🗑'],['full','⛶']].map(([k,i])=>'<button class="ctl" data-t="'+k+'">'+i+' '+L(k)+'</button>').join('')+'</div>'
      +'<label class="field">'+L('readLang')+'<select class="ctl" id="tLang"><option value="fr">Français</option><option value="ar">العربية</option></select></label>'
      +'<label class="field">'+L('rate')+'<input type="range" id="tRate" min="0.6" max="1.5" step="0.05" value="'+rate+'"></label>'
      +'<div id="now"></div><p class="note">'+L('storyHelp')+'</p><p class="note">'+L('fullHelp')+'</p>';
    $('tBox').value=store.get('text','');$('tLang').value=lang();
    $('tBox').addEventListener('input',e=>{VOIX.stop();store.set('text',e.target.value)});
    $('tLang').onchange=e=>{VOIX.stop();store.set('textLang',e.target.value);show('')};
    $('tRate').onchange=e=>{store.set('textRate',+e.target.value);VOIX.restart()};
    main.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>({
      paste,play,pause,stop:()=>VOIX.stop(),full:enter,
      clear:()=>{VOIX.stop();$('tBox').value='';store.set('text','');show('')}
    })[b.dataset.t]());
    window.scrollTo(0,0);
  }
  return {render,show,leave};
})();
