// Journaux (flux RSS officiels : titre et résumé) et liens vers des documentaires
window.MEDIAS={
sources:{
  fr:[['France 24','https://www.france24.com/fr/rss'],['RFI','https://www.rfi.fr/fr/rss'],['BBC Afrique','https://feeds.bbci.co.uk/afrique/rss.xml'],['DW','https://rss.dw.com/rdf/rss-fr-all']],
  ar:[['الجزيرة','https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9'],['BBC عربي','https://feeds.bbci.co.uk/arabic/rss.xml'],['فرانس 24','https://www.france24.com/ar/rss'],['DW عربية','https://rss.dw.com/rdf/rss-ar-all']],
  en:[['BBC World','https://feeds.bbci.co.uk/news/world/rss.xml'],['France 24','https://www.france24.com/en/rss'],['DW','https://rss.dw.com/rdf/rss-en-all']]
},
docs:{
  fr:[['ARTE','https://www.arte.tv/fr/'],['France 24 : émissions','https://www.france24.com/fr/%C3%A9missions/'],['TV5MONDE Plus','https://www.tv5mondeplus.com/']],
  ar:[['الجزيرة الوثائقية','https://doc.aljazeera.net/'],['DW وثائقية','https://www.youtube.com/@dwdocarabia']],
  en:[['DW Documentary','https://www.youtube.com/@DWDocumentary'],['Al Jazeera documentaries','https://www.aljazeera.com/documentaries/']]
},
async fetch(url){
  const http=window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()&&window.Capacitor.Plugins.CapacitorHttp;
  let xml;
  if(http){ // requête native : pas de blocage CORS
    const r=await http.get({url,responseType:'text',connectTimeout:15000,readTimeout:15000});
    if(r.status>=400)throw new Error(r.status);xml=r.data;
  }else{const r=await fetch(url);if(!r.ok)throw new Error(r.status);xml=await r.text()}
  const items=this.parse(xml);
  if(!items.length)throw new Error('empty');
  return items;
},
parse(xml){
  const doc=new DOMParser().parseFromString(xml,'text/xml');
  const plain=s=>(new DOMParser().parseFromString(s,'text/html').body.textContent||'').replace(/\s+/g,' ').trim();
  const get=(el,...names)=>{for(const n of names){const c=el.getElementsByTagName(n)[0];if(c)return c}return null};
  return [...doc.querySelectorAll('item, entry')].slice(0,30).map(el=>{
    const t=get(el,'title'),d=get(el,'description','summary'),l=get(el,'link'),date=get(el,'pubDate','dc:date','updated');
    const link=l?(l.getAttribute('href')||l.textContent).trim():'';
    return {title:t?plain(t.textContent):'',text:d?plain(d.textContent):'',link:/^https?:\/\//.test(link)?link:'',date:date?date.textContent.trim():''};
  }).filter(x=>x.title);
}
};
