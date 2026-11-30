import {MODULE_ID} from '../../core/constants.mjs';
import {SIGILS,TECHNIQUES,SCHOOLS,sigilMax,techniqueMax} from './rules.mjs';
import {isCalligraphe,level,state,ink,available,known,sigil,initialize,chooseSigils,chooseTechniques,absorbSlot,awakened,legacyClass,techniquesKnown} from './core.mjs';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let registered=false;
const btn=(a,t,id='')=>'<button type="button" data-calligraphy-action="'+a+'" data-id="'+esc(id)+'">'+esc(t)+'</button>';
function render(a){
    if(!isCalligraphe(a))return '';
    const l=level(a),st=state(a),pool=ink(a),gm=game.user.isGM&&a.isOwner,items=known(a),selected=new Set(items.map(i=>sigil(i).id)),tech=new Set(techniquesKnown(a)),legacy=legacyClass(a),edit=gm&&!legacy;
    const rows=Object.entries(SCHOOLS).map(([id,name])=>'<section class="calligraphy-school" data-school="'+id+'"><h3>'+name+'</h3>'+SIGILS.filter(s=>s.school===id&&(edit||selected.has(s.id))).map(s=>{const i=items.find(i=>sigil(i).id===s.id);return '<div class="calligraphy-row">'+(edit?'<input type="checkbox" data-sigil="'+s.id+'" '+(selected.has(s.id)?'checked':'')+'>':'')+'<span>'+esc(s.name)+'</span>'+(i?btn('sheet','Fiche',i.id)+(a.isOwner?btn('cast','Lancer',i.id):''):'')+'</div>';}).join('')+'</section>').join('');
    return '<div class="hoohoo-calligraphy"><header><h2>Calligraphie</h2><small>Niveau '+l+'</small></header><section class="calligraphy-metrics"><div>Encre <strong>'+available(a)+' / '+(pool?.system.uses.max??0)+'</strong></div><div>Encrage éveillé : '+(awakened(a)?'Actif':'Inactif')+'</div><div>Trace : '+esc(st.trace?SCHOOLS[st.trace.school]+' — '+st.trace.name:'Aucune')+'</div></section>'+
    (gm?btn('init',legacy?'Rattacher / actualiser les automatisations':'Initialiser / compléter les capacités'):'')+(legacy?'<p>Progression et choix gérés par les avancements d’origine. Rattachez les automatismes après chaque montée de niveau.</p>':'')+
    (pool&&a.isOwner?'<div class="calligraphy-row"><select data-slot>'+Array.from({length:9},(_,i)=>i+1).filter(n=>a.system.spells['spell'+n]?.value>0).map(n=>'<option value="'+n+'">Niveau '+n+'</option>').join('')+'</select>'+btn('absorb','Absorber un emplacement')+'</div>':'')+
    '<h3>Sigils connus · '+items.length+' / '+sigilMax(l)+'</h3>'+rows+(edit?btn('sigils','Valider les Sigils'):'')+
    '<h3>Techniques connues · '+tech.size+' / '+techniqueMax(l)+'</h3><small>Application manuelle dans cette version.</small>'+TECHNIQUES.filter(t=>edit||tech.has(t.id)).map(t=>'<div class="calligraphy-row">'+(edit?'<input type="checkbox" data-technique="'+t.id+'" '+(tech.has(t.id)?'checked':'')+'>':'')+'<span>'+esc(t.name)+'</span><small>'+t.cost+' Encre</small></div>').join('')+(edit?btn('techniques','Valider les Techniques'):'')+'</div>';
}
function wire(root,a){
    if(!root||!isCalligraphe(a))return;
    root.onclick=async ev=>{const b=ev.target.closest('[data-calligraphy-action]');if(!b||b.disabled)return;b.disabled=true;
        try{const id=b.dataset.id;
            switch(b.dataset.calligraphyAction){
                case 'sheet':a.items.get(id)?.sheet.render(true);return;
                case 'cast':if(a.isOwner){const i=a.items.get(id);if(known(a).includes(i))await [...i.system.activities][0]?.use();}return;
                case 'init':{const n=await initialize(a);if(legacyClass(a))ui.notifications.info(n+' Items rattachés à HooHoo.');break;}
                case 'sigils':await chooseSigils(a,[...root.querySelectorAll('[data-sigil]:checked')].map(e=>e.dataset.sigil));break;
                case 'techniques':await chooseTechniques(a,[...root.querySelectorAll('[data-technique]:checked')].map(e=>e.dataset.technique));break;
                case 'absorb':await absorbSlot(a,Number(root.querySelector('[data-slot]')?.value));break;
            }
            root.innerHTML=render(a);wire(root,a);
        }catch(e){ui.notifications.warn(e.message);console.error('HooHoo | Calligraphie',e);}finally{b.disabled=false;}
    };
}
function register(api){if(registered||!api?.models?.HtmlTab||!api.registerCharacterTab)return;
    api.registerCharacterTab(new api.models.HtmlTab({tabId:MODULE_ID+'-calligraphy',title:'Calligraphie',iconClass:'fa-solid fa-pen-nib',enabled:c=>isCalligraphe(c?.actor??c?.document),getData:c=>({actor:c?.actor??c?.document}),html:({actor})=>'<div data-calligraphy-root>'+render(actor)+'</div>',onRender:({app,data,tabContentsElement})=>wire(tabContentsElement?.querySelector('[data-calligraphy-root]'),app?.actor??app?.document??data?.actor)}),{includeAsDefaultTab:true});registered=true;
}
Hooks.once('tidy5e-sheet.ready',register);
Hooks.once('ready',()=>register(game.modules.get('tidy5e-sheet')?.api));
