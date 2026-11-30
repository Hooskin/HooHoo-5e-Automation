import {brushFlow} from './trace-state.mjs';
import {MODULE_ID} from '../../core/constants.mjs';
import {SIGILS,SCHOOLS,CONJUNCTIONS,conjunction} from './rules.mjs';
export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export const ART_ORDER=Object.freeze(['brasier','sentence','fissure','courant','inspiration','refuge','effroi','regard','etreinte']);
const colors={desastre:'#743f3d',serenite:'#424175',tourment:'#536d3d'};
const art=id=>'modules/'+MODULE_ID+'/styles/calligraphe-assets/'+id+'.webp';
export const point=(r,a)=>[380+r*Math.sin(a*Math.PI/180),380-r*Math.cos(a*Math.PI/180)];
export const angle=id=>ART_ORDER.indexOf(id)*40-40;
export function traceSigilId(trace,items){
    if(!trace)return null;
    if(ART_ORDER.includes(trace.sigilId)&&SIGILS.find(s=>s.id===trace.sigilId)?.school===trace.school)return trace.sigilId;
    const matches=items.filter(x=>x.name===trace.name&&x.school===trace.school);
    return matches.length===1&&ART_ORDER.includes(matches[0].id)?matches[0].id:null;
}
export function liquidOffset(remaining,max){
    const n=Number(remaining),m=Number(max);
    return !Number.isFinite(n)||!Number.isFinite(m)||m<=0?70:70*(1-Math.max(0,Math.min(1,n/m)));
}
export function conjunctionArc(from,to){
    if(!ART_ORDER.includes(from)||!ART_ORDER.includes(to)||from===to)return '';
    const a=angle(from),b=angle(to),p=point(112,a),q=point(112,b),delta=((b-a+540)%360)-180;
    return 'M'+p.join(' ')+' A112 112 0 0 '+(delta>0?1:0)+' '+q.join(' ');
}
function effectMarkup(id,c){
 const sparks=(color,coords)=>coords.map(([x,y,r],j)=>`<circle class="spark" cx="${x}" cy="${y}" r="${r}" fill="${color}" style="animation-delay:${-j*.26}s"/>`).join('');
 const fx={
 brasier:`<g opacity=".92">${[[13,71,-20],[23,28,-35],[49,8,0],[81,29,25],[91,70,30]].map(([x,y,a],i)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path class="flame-tongue" style="animation-delay:${-i*.17}s" d="M-6 7Q-12 0 -4 -10Q-4 -5 0 -4Q5 -11 3 -18Q16 -3 8 7Q2 12 -6 7Z" fill="#b94a28"/><path class="flame-tongue" d="M-2 7Q-7 1 1 -7Q7 0 4 7Z" fill="#f0ad55"/></g>`).join('')}</g>${sparks('#d98738',[[15,22,1.4],[39,9,1.5],[65,11,1],[88,32,1.3],[92,73,1.2]])}`,
 sentence:`<g class="orbit" stroke="#a65f49" stroke-width="1.5" fill="none"><path d="M50 1L53 9L50 17L47 9Z M99 50L91 53L83 50L91 47Z M50 99L47 91L50 83L53 91Z M1 50L9 47L17 50L9 53Z" fill="#a65f49"/></g><circle class="ripple" cx="50" cy="50" r="40" stroke="#ab6a52" fill="none" stroke-width="1.5"/>`,
 fissure:`<g stroke="#8f5847" fill="none" stroke-width="2" stroke-linecap="round"><path class="shard" d="M7 25l9 5-6 7 9 2M77 8l-3 9 8 3-3 6M95 72l-8-4 3-7M26 94l4-8-8-4"/></g>`,
 courant:`<g class="orbit" fill="none" stroke="#6d85b6" stroke-linecap="round"><path d="M9 35Q16 9 42 5M91 65Q84 91 58 95" stroke-width="2.5"/><path d="M5 46Q8 21 28 13M95 54Q92 79 72 87" stroke-width=".9"/></g><circle class="ripple" cx="50" cy="50" r="40" stroke="#8da8c5" fill="none"/>`,
 inspiration:`${sparks('#b1a0e3',[[10,25,2],[36,9,1.8],[69,10,1.5],[91,40,2],[85,78,1.4],[23,89,1.5]])}<g class="orbit" fill="#c6b8eb"><path d="M50 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z M50 82l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/></g>`,
 refuge:`<path class="shadow-pulse" d="M50 4Q71 14 92 19V48Q92 77 50 96Q8 77 8 48V19Q29 14 50 4Z" stroke="#7976b5" stroke-width="2" fill="none"/><circle class="ripple" cx="50" cy="50" r="40" stroke="#a29bcc" stroke-width="1.5" fill="none"/>`,
 effroi:`<g class="shadow-pulse" fill="#52623e" opacity=".65"><path d="M6 38Q0 21 16 12Q8 27 19 34L14 47Z M94 63Q100 80 84 89Q92 74 81 67L86 54Z M40 5Q54 0 66 8Q53 7 48 18Z"/></g><circle class="ripple" cx="50" cy="50" r="40" stroke="#78875a" fill="none" stroke-width="1.5"/>`,
 regard:`<g class="shadow-pulse" fill="none" stroke="#677b43" stroke-width="2"><path d="M2 32V10H24M76 10H98V32M98 68V90H76M24 90H2V68"/><circle cx="50" cy="50" r="44" stroke-dasharray="1 8"/></g>`,
 etreinte:`<g class="orbit" fill="none" stroke="#63784b" stroke-width="2.2"><path d="M5 25Q30 2 51 9T95 36M95 75Q70 98 49 91T5 64" stroke-dasharray="6 3"/><ellipse cx="10" cy="50" rx="5" ry="9"/><ellipse cx="90" cy="50" rx="5" ry="9"/></g>`};
 return `<i class="sigil-fx" aria-hidden="true"><svg viewBox="0 0 100 100">${fx[id]??''}</svg></i>`;
}
const BOTTLE="<svg class=\"ink-vessel\" viewBox=\"0 0 80 100\" role=\"img\" aria-label=\"Niveau d’encre\"><defs><clipPath id=\"bottle-clip\"><path d=\"M28 20H52V32C67 38 72 49 72 76Q72 88 60 90H20Q8 88 8 76C8 49 13 38 28 32Z\"/></clipPath><linearGradient id=\"bottle-glass\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"#b5a98b\" stop-opacity=\".55\"/><stop offset=\".3\" stop-color=\"#fffdf2\" stop-opacity=\".32\"/><stop offset=\"1\" stop-color=\"#8d8061\" stop-opacity=\".4\"/></linearGradient><linearGradient id=\"ink-color\" x2=\".3\" y2=\"1\"><stop offset=\"0\" stop-color=\"#565044\"/><stop offset=\".3\" stop-color=\"#252721\"/><stop offset=\"1\" stop-color=\"#141713\"/></linearGradient></defs><path d=\"M28 20H52V32C67 38 72 49 72 76Q72 88 60 90H20Q8 88 8 76C8 49 13 38 28 32Z\" fill=\"#b7ac8e\" fill-opacity=\".15\"/><g clip-path=\"url(#bottle-clip)\"><g id=\"liquid\" class=\"liquid-level\"><path class=\"liquid-wave back\" d=\"M-30 29Q0 21 24 29T78 29T110 29V110H-30Z\" fill=\"#8b7b63\"/><path class=\"liquid-wave\" d=\"M-30 32Q0 39 27 32T80 32T110 32V110H-30Z\" fill=\"url(#ink-color)\"/><circle class=\"ink-bubble\" cx=\"33\" cy=\"69\" r=\"2\" fill=\"#d5c6a9\"/><circle class=\"ink-bubble b2\" cx=\"54\" cy=\"77\" r=\"1.3\" fill=\"#d5c6a9\"/></g></g><path d=\"M28 20H52V32C67 38 72 49 72 76Q72 88 60 90H20Q8 88 8 76C8 49 13 38 28 32Z\" fill=\"url(#bottle-glass)\" fill-opacity=\".42\" stroke=\"#625a4a\" stroke-width=\"1.6\"/><path d=\"M18 45Q14 59 16 75M59 43Q66 53 65 65\" fill=\"none\" stroke=\"#fffdf2\" stroke-width=\"2.6\" stroke-linecap=\"round\" opacity=\".68\"/><path d=\"M25 15H55V23H25Z\" fill=\"#8b7860\" stroke=\"#62523f\" stroke-width=\"1.2\"/><rect x=\"29\" y=\"7\" width=\"22\" height=\"10\" rx=\"2\" fill=\"#9c815b\" stroke=\"#6e5c43\"/><path d=\"M31 9l2 5m5-5 2 5m5-5 2 5\" stroke=\"#6e5c43\" opacity=\".65\"/></svg>";
const BRUSH="<svg class=\"brush-art\" viewBox=\"0 0 65 100\" aria-hidden=\"true\"><g class=\"brush-stem\"><path d=\"M49 8L29 48\" stroke=\"#554134\" stroke-width=\"7\" stroke-linecap=\"round\"/><path d=\"M49 8L29 48\" stroke=\"#ab7950\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M29 43L24 54\" stroke=\"#b5a481\" stroke-width=\"8\"/><path d=\"M20 50Q10 63 18 75Q27 67 29 54Z\" fill=\"#2c2923\"/><path d=\"M23 51Q15 63 18 71\" stroke=\"#94836b\" stroke-width=\"1.2\" fill=\"none\"/></g><path class=\"ink-drop\" d=\"M18 73Q12 81 18 84Q24 81 18 73Z\" fill=\"#262923\"/><path class=\"ink-drop second\" d=\"M18 73Q14 79 18 82Q22 79 18 73Z\" fill=\"#34332c\"/></svg>";

let serial=0;
function vessel(remaining,max){
    const uid='hh-call-bottle-'+(++serial)+'-';
    const offset=liquidOffset(remaining,max);
    return BOTTLE.replaceAll('bottle-clip',uid+'clip').replaceAll('bottle-glass',uid+'glass').replaceAll('ink-color',uid+'ink').replace('id="liquid" class="liquid-level"','class="liquid-level" style="transform:translateY('+offset+'px)"'+(offset>=70?' visibility="hidden"':''));
}
function portrait(a){
    // TokenDocument for an unlinked actor first; otherwise prefer a token in the current scene.
    const token=a.isToken?a.token:(a.getActiveTokens?.(true,true)??[]).find(t=>t?.parent?.id===globalThis.canvas?.scene?.id)??a.prototypeToken;
    const src=token?.ring?.enabled&&token.ring.subject?.texture||token?.texture?.src||a.img;
    return src?'<img class="portrait" src="'+esc(src)+'" alt="'+esc(a.name)+'" draggable="false">':'<span class="portrait-fallback">'+esc(a.name?.slice(0,1)??'')+'</span>';
}
export function renderRosace({actor:a,items,selected,trace,awake,inkAvailable,inkMaximum,inkItem,awakeItem,awakeDisabled,awakeRemaining,awakeMax,motion,used,busy=false}){
    const ids=new Set(items.map(x=>x.id)),active=traceSigilId(trace,items);
    const chosen=SIGILS.find(s=>s.id===selected);
    const paths=[],nodes=[];
    const editResource=(item,value,max)=>a.isOwner&&item?'<button type="button" class="resource-edit" data-calligraphy-action="resource" data-id="'+esc(item.id)+'" title="Modifier la quantité restante" aria-label="Modifier la quantité restante">'+esc(value)+' / '+esc(max)+' <i class="fa-solid fa-pen" aria-hidden="true"></i></button>':'<strong>'+esc(value)+' / '+esc(max)+'</strong>';
    for(const id of ART_ORDER){
        const d=SIGILS.find(s=>s.id===id),c=colors[d.school],p=point(238,angle(id)),live=id===active,learned=ids.has(id),sel=id===chosen?.id,compatible=learned&&!!trace&&!used&&inkAvailable>0&&!!conjunction(trace.school,d.school);
        paths.push('<path d="M380 265 C355 240 310 171 311 116 Q312 70 380 36 Q448 70 449 116 C450 171 405 240 380 265 Z" transform="rotate('+angle(id)+' 380 380)" fill="'+c+'" fill-opacity="'+(live?.14:sel?.07:learned?.035:.012)+'" stroke="'+c+'" stroke-width="'+(sel?2:1.15)+'" stroke-opacity="'+(live?1:learned?.68:.27)+'" class="petal'+(live?' trace':'')+(compatible?' compatible':'')+'"/>');
        nodes.push('<button type="button" class="node '+(!learned?'locked ':'')+(live?'active ':'')+(compatible?' compatible ':'')+(sel?'selected':'')+'" style="left:'+p[0]/7.6+'%;top:'+p[1]/7.6+'%" data-calligraphy-action="select" data-id="'+id+'" aria-haspopup="dialog" aria-label="'+esc(d.name+(live?' — Trace active':compatible?' — Conjonction possible':learned?' — connu':' — non appris'))+'">'+effectMarkup(id,c)+'<img src="'+art(id)+'" alt="" draggable="false"><span style="color:'+c+'">'+esc(d.name.toLocaleUpperCase('fr'))+'</span></button>');
    }
    const visual=trace?.conjunctionVisual;
    const arc=visual&&Number.isFinite(visual.at)&&Math.abs(Date.now()-visual.at)<3500?conjunctionArc(visual.from,active):'';
    const arcMarkup=arc?'<path d="'+arc+'" stroke="#a27b3b" stroke-width="3.5" stroke-linecap="round" fill="none" pathLength="1" class="combo-arc"/>':'';
    return '<div class="calligraphy-art'+(motion?'':' motion-off')+'"><div class="meters"><div class="ink-meter">'+vessel(inkAvailable,inkMaximum)+'<div><small>Réserve d’encre</small>'+editResource(inkItem,inkAvailable,inkMaximum)+'</div></div>'+
        '<div class="sigil-meter"><small>Sigils connus</small><strong>'+ids.size+' / 9</strong></div>'+
        '<div class="awake-meter flow-'+brushFlow(awakeRemaining,awakeMax)+'"><button type="button" class="brush-control'+(awake?' is-awake':'')+'" data-calligraphy-action="awaken" data-id="'+esc(awakeItem?.id??'')+'" aria-pressed="'+awake+'" aria-label="Activer l’Encrage éveillé" title="Utiliser l’Encrage éveillé"'+(awakeDisabled?' disabled':'')+'>'+BRUSH+'</button><div><small>Encrage éveillé</small>'+editResource(awakeItem,awakeRemaining,awakeMax)+'<small>'+(awake?'Actif':awakeItem?(awakeDisabled?'Indisponible':'Cliquer sur le pinceau'):'Capacité absente')+'</small></div></div></div>'+
        '<div class="calligraphy-art-layout"><section class="calligraphy-diagram"><div class="wheel'+(awake?' awakened':'')+'"><svg class="rosace-lines" viewBox="0 0 760 760" aria-hidden="true"><circle cx="380" cy="380" r="103" fill="none" stroke="#9a8b70" stroke-width=".8" opacity=".5"/>'+paths.join('')+arcMarkup+'</svg><div class="center" title="'+esc(a.name)+'">'+portrait(a)+'</div>'+nodes.join('')+'</div>'+
        '<div class="legend"><span><i style="background:'+colors.desastre+'"></i>Désastre</span><span><i style="background:'+colors.serenite+'"></i>Sérénité</span><span><i style="background:'+colors.tourment+'"></i>Tourment</span><span>◌ Non appris</span><span class="trace-label">Halo doré : Trace active</span><span class="compatible-label">Contour pointillé : Conjonction possible</span></div></section>'+
        '</div>'+
        '<div class="calligraphy-art-footer"><span>Trace : '+esc(trace?trace.name+' · '+SCHOOLS[trace.school]:'Aucune')+'</span><button type="button" class="motion-control" data-calligraphy-action="motion" aria-pressed="'+motion+'">Animations : '+(motion?'ON':'OFF')+'</button></div></div>';
}

/** Read-only dialog content. Native DialogV2 buttons own all actions. */
export function renderSigilDetail({id,items,trace,inkAvailable,used}){
    const chosen=SIGILS.find(s=>s.id===id);
    if(!chosen)return '';
    const current=items.find(i=>i.id===id),active=traceSigilId(trace,items);
    const combo=trace?conjunction(trace.school,chosen.school):null;
    const descriptions={dechirure:'1d8 dégâts psychiques à une cible ennemie admissible à 60 ft.',reverberation:'BM + CHA PV temporaires (minimum 1) à un allié visible à 30 ft.',oppression:'Vitesse −10 ft jusqu’au début de votre prochain tour, sur un ennemi ciblé à 60 ft.'};
    const status=combo?(used?'Déjà utilisée ce tour':inkAvailable<1?'Encre insuffisante':!current?'Sigil non appris':'Proposée après résolution si une cible est admissible'):'';
    return '<div class="hoohoo-calligraphy-dialog"><div class="calligraphy-detail"><div class="eyebrow" style="color:'+colors[chosen.school]+'">Écrit du '+esc(SCHOOLS[chosen.school])+'</div><img class="preview" src="'+art(id)+'" alt="" draggable="false"><h3>'+esc((current?.name??chosen.name).toLocaleUpperCase('fr'))+'</h3><span class="tag">'+(current?'Sigil connu':'Sigil non appris')+' · Niveau 1'+(active===id?' · Trace active':'')+'</span><p>'+esc(chosen.description)+'</p><div class="rule"><h4>Conjonction</h4><p>'+esc(combo?CONJUNCTIONS[combo]+' · 1 Encre':trace?'Même Écrit : aucune Conjonction':'Aucune Trace active')+'</p>'+(combo?'<p>'+esc(descriptions[combo])+'</p><small>'+esc(status)+'</small>':'')+'</div></div></div>';
}
