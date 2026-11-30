import {MODULE_ID} from '../../core/constants.mjs';
import {SIGILS,TECHNIQUES,inkMax,sigilMax,techniqueMax,restoreMax,validateKnowledge,conjunction,CONJUNCTIONS,newTrace,traceLive} from './rules.mjs';
export const PACK=MODULE_ID+'.homebrew';
const STATE='calligraphy',AWAKE='calligraphyAwake',pending=new Set();
export const calligrapheClass=a=>a?.items?.find(i=>i.type==='class'&&i.system.identifier==='calligraphe');
export const level=a=>Number(calligrapheClass(a)?.system.levels??0);
export const isCalligraphe=a=>a?.type==='character'&&level(a)>0;
export const state=a=>a.getFlag(MODULE_ID,STATE)??{};
export const ink=a=>a.items.find(i=>i.system.identifier==='calligraphe-encre');
export const available=a=>Math.max(0,Number(ink(a)?.system.uses?.max??0)-Number(ink(a)?.system.uses?.spent??0));
export const known=a=>a.items.filter(i=>i.type==='spell'&&i.system.sourceItem==='class:calligraphe'&&SIGILS.some(s=>i.system.identifier==='calligraphe-'+s.id));
export const sigil=i=>i?.type==='spell'&&i.system.sourceItem==='class:calligraphe'?SIGILS.find(s=>i.system.identifier==='calligraphe-'+s.id):null;
const own=a=>{if(!isCalligraphe(a)||!a.isOwner)throw Error('Calligraphe propriétaire requis.');};
const U=()=>globalThis.cat.utils;
const path='flags.'+MODULE_ID+'.'+STATE;
async function exclusive(a,fn){if(pending.has(a.uuid))throw Error('Une opération de Calligraphie est déjà en cours.');pending.add(a.uuid);try{return await fn();}finally{pending.delete(a.uuid);}}
async function fromPack(id){
    const pack=game.packs.get(PACK),idx=await pack?.getIndex({fields:['system.identifier']});
    const entry=idx?.find(i=>i.system.identifier===id),doc=entry&&await pack.getDocument(entry._id);
    if(!doc)throw Error('Compendium introuvable : '+id);
    const data=doc.toObject();delete data._id;delete data._stats;delete data.folder;return data;
}
async function ensure(a,id){if(a.items.some(i=>i.system.identifier===id))return;await a.createEmbeddedDocuments('Item',[await fromPack(id)]);}
export async function initialize(a){
    own(a);if(!game.user.isGM)throw Error('MJ requis.');
    return exclusive(a,async()=>{
        for(const [id,min] of [['trait-encre',1],['encrage',1],['encre',2],['restauration',5],['derniere-rature',11],['paragraphe-immuable',11],['silence-entre-les-lignes',11]])if(level(a)>=min)await ensure(a,'calligraphe-'+id);
    });
}
export async function chooseSigils(a,ids){
    own(a);if(!game.user.isGM)throw Error('Le MJ valide les choix de progression.');
    validateKnowledge(ids,level(a));
    return exclusive(a,async()=>{
        const existing=known(a),existingIds=existing.map(i=>sigil(i).id);
        if(new Set(existingIds).size!==existingIds.length)throw Error('Sigils en double : corrigez-les avant de poursuivre.');
        const added=ids.filter(id=>!existingIds.includes(id)),removed=existing.filter(i=>!ids.includes(sigil(i).id));
        if(removed.length>1)throw Error('Un seul remplacement par niveau ; retirez les anciens doublons manuellement.');
        const data=await Promise.all(added.map(id=>fromPack('calligraphe-'+id)));
        if(data.length)await a.createEmbeddedDocuments('Item',data);
        // Only remove identified, managed Sigils, not the old module's unrecognized Items.
        if(removed.length)await a.deleteEmbeddedDocuments('Item',removed.map(i=>i.id));
    });
}
export async function chooseTechniques(a,ids){
    own(a);if(!game.user.isGM)throw Error('MJ requis.');
    if(ids.length!==techniqueMax(level(a))||new Set(ids).size!==ids.length||ids.some(id=>!TECHNIQUES.some(t=>t.id===id)))throw Error('Choix de Techniques invalide.');
    const previous=state(a).techniques??[];if(previous.filter(id=>!ids.includes(id)).length>1)throw Error('Un seul remplacement par niveau.');
    await a.update({[path+'.techniques']:ids});
}
export async function changeInk(a,delta){
    own(a);const item=ink(a);if(!item||!Number.isInteger(delta))throw Error('Réserve d’Encre manquante.');
    const spent=Number(item.system.uses.spent),max=Number(item.system.uses.max);
    if(!Number.isFinite(max)||spent-delta<0&&delta<0||delta<0&&spent-delta>max)throw Error('Encre insuffisante.');
    await item.update({'system.uses.spent':Math.max(0,Math.min(max,spent-delta))});
}
export async function absorbSlot(a,n){
    own(a);return exclusive(a,async()=>{
        if(level(a)<2||!Number.isInteger(n)||n<1||n>9||!ink(a))throw Error('Conversion invalide.');
        const key='spell'+n,slot=a.system.spells[key];if(!slot||slot.value<1||available(a)>=inkMax(level(a)))throw Error('Aucun emplacement disponible ou réserve pleine.');
        await a.update({['system.spells.'+key+'.value']:slot.value-1});
        try{await changeInk(a,n);}catch(e){await a.update({['system.spells.'+key+'.value']:slot.value});throw e;}
    });
}
const awakeEffect=a=>a.effects.find(e=>e.getFlag(MODULE_ID,AWAKE)===true&&!e.disabled&&e.active);
export const awakened=a=>!!awakeEffect(a)&&!a.statuses?.has('incapacitated');
async function awaken({document:i,workflow:w}){
    if(i?.actor&&!w?.aborted&&w?.item?.uuid===i.uuid&&isCalligraphe(i.actor)){
        const a=i.actor;if(a.statuses.has('incapacitated'))return;
        const old=a.effects.filter(e=>e.getFlag(MODULE_ID,AWAKE)===true);
        if(old.length)await U().documentUtils.deleteEmbeddedDocuments(a,'ActiveEffect',old.map(e=>e.id));
        await U().effectUtils.createEffects(a,[{name:'Encrage éveillé',img:i.img,type:'base',origin:i.uuid,transfer:false,duration:{seconds:60,rounds:10},flags:{[MODULE_ID]:{[AWAKE]:true}}}]);
    }
}
async function restore({document:i,workflow:w}){
    if(i?.actor&&!w?.aborted&&w?.item?.uuid===i.uuid&&level(i.actor)>=5)await changeInk(i.actor,restoreMax(level(i.actor)));
}
function isSpell(i){return i?.type==='spell'&&i.system.sourceItem==='class:calligraphe'&&isCalligraphe(i.actor);}
function preCast({document:i,workflow:w}){
    if(!isSpell(i)||w.item?.uuid!==i.uuid||!awakened(i.actor))return;
    if(w.activity?.type==='save'){
        const data=w.activity.toObject();
        data.save.dc={calculation:'',formula:'9 + @prof + @abilities.cha.mod'};
        U().workflowUtils.setActivity(w,data);
    }
}
function attack({document:i,workflow:w}){
    if(isSpell(i)&&w.item?.uuid===i.uuid&&awakened(i.actor)&&U().workflowUtils.isAttackType(w,'spellAttack'))w.tracker?.advantage?.add('calligraphe-awake','Encrage éveillé');
}
function combatFor(a,w){const c=w?.tokenDocument?.combatant?.combat??w?.token?.document?.combatant?.combat??game.combat;return c?.started&&c.combatants.some(x=>x.actor?.uuid===a.uuid)?c:null;}
const turnKey=c=>c.id+':'+c.round+':'+c.turn;
const list=w=>w.targets?.documents??[];
const enemy=(s,t)=>s&&t&&s.parent?.id===t.parent?.id&&s.disposition!==0&&t.disposition!==0&&s.disposition!==t.disposition;
const ally=(s,t)=>s&&t&&s.parent?.id===t.parent?.id&&s.disposition!==0&&s.disposition===t.disposition;
const near=(s,t,n)=>s&&t&&s.parent?.id===t.parent?.id&&U().tokenUtils.isWithinDistance(s,t,n);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function resolveConjunction(a,i,w,c,old,current){
    const kind=conjunction(old.school,current.school);if(!kind||available(a)<1||state(a).lastConjunction===turnKey(c))return false;
    const source=w.tokenDocument??w.token?.document;if(!source)return false;
    const ids=new Set(kind==='dechirure'?[...(old.eligible??[]),...current.eligible]:[...(old.targets??[]),...current.targets]);
    let candidates=source.parent.tokens.filter(t=>t.actor&&(kind==='reverberation'?ally(source,t)&&t.actor.uuid!==a.uuid&&near(source,t,30):ids.has(t.uuid)&&enemy(source,t)&&near(source,t,60)));
    if(!candidates.length)return false;
    const userId=U().queryUtils.firstOwner(a,true);if(!userId)return false;
    const selected=await U().dialogUtils.selectDialog(CONJUNCTIONS[kind],'Dépenser 1 Encre ? Confirmez une cible légale et visible si nécessaire.',{label:'Cible',name:'target',options:{options:[{value:'',label:'Ne pas déclencher'},...candidates.map(t=>({value:t.uuid,label:esc(t.name)}))]}},{userId});
    const target=candidates.find(t=>t.uuid===selected);if(!target||available(a)<1||state(a).lastConjunction===turnKey(c))return false;
    // Oppression needs source-turn expiry and speed semantics; keep explicit manual resolution in v0.9.
    if(kind==='oppression'&&!await U().dialogUtils.confirm('Oppression','Appliquer manuellement −10 ft à la Vitesse jusqu’au début de votre prochain tour ?', {userId}))return false;
    await changeInk(a,-1);
    await a.update({[path+'.lastConjunction']:turnKey(c)});
    if(kind==='dechirure'){
        const r=await new Roll('1d8').evaluate();await r.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:'Déchirure'});await U().workflowUtils.applyDamage([target],r.total,'psychic');
    }else if(kind==='reverberation'){
        const value=Math.max(1,a.system.attributes.prof+a.system.abilities.cha.mod),hp=target.actor.system.attributes.hp;
        if(value>hp.temp)await U().documentUtils.update(target.actor,{'system.attributes.hp.temp':value});
    }else await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:'Oppression — '+esc(target.name)+' : Vitesse −10 ft jusqu’au début du prochain tour du Calligraphe (application manuelle).'});
    return true;
}
async function cast({document:i,workflow:w}){
    const entry=sigil(i),a=i?.actor;if(!entry||!isSpell(i)||level(a)<2||w?.item?.uuid!==i.uuid||w.aborted||w.countered||Number(w.castData?.castLevel)<1||U().workflowUtils.isSustainedRoll(w))return;
    const c=combatFor(a,w);if(!c)return;
    const ended=Number(state(a).ended??0),ownTurn=c.combatant?.actor?.uuid===a.uuid;
    const current={...newTrace(entry.school,c.id,ended,ownTurn),name:i.name,targets:list(w).map(t=>t.uuid),eligible:list(w).filter(t=>U().workflowUtils.getDamageDealt(w,t)>0||w.failedSaves?.documents?.some(x=>x.uuid===t.uuid)).map(t=>t.uuid)};
    const old=state(a).trace;
    if(traceLive(old,c.id,ended))await resolveConjunction(a,i,w,c,old,current);
    await a.update({[path+'.trace']:current});
}
export const calligrapheMacros=[
    {source:MODULE_ID,identifier:'calligraphe-cast',rules:'2024',roll:[{pass:'itemPreItemRoll',macro:preCast,priority:50},{pass:'itemAttackRollConfig',macro:attack,priority:50},{pass:'itemRollFinished',macro:cast,priority:80}]},
    {source:MODULE_ID,identifier:'calligraphe-awaken',rules:'2024',roll:[{pass:'itemRollFinished',macro:awaken,priority:50}]},
    {source:MODULE_ID,identifier:'calligraphe-restore',rules:'2024',roll:[{pass:'itemRollFinished',macro:restore,priority:50}]}
];
export function registerCalligrapheHooks(){
    // End of previous combatant's turn, with one writer (active GM). Clear traces when a combat ends.
    Hooks.on('updateCombat',(c,changes,options,userId)=>{
        if(game.users.activeGM?.id!==game.user.id||!c.started||!('turn' in changes||'round' in changes))return;
        const prev=c.previous;if(!prev?.combatantId)return;
        const a=c.combatants.get(prev.combatantId)?.actor;if(!isCalligraphe(a))return;
        const key=c.id+':'+prev.round+':'+prev.turn;
        const st=state(a);if(st.lastEnded===key)return;
        const ended=Number(st.ended??0)+1;
        a.update({[path+'.ended']:ended,[path+'.lastEnded']:key,...(!traceLive(st.trace,c.id,ended)?{[path+'.trace']:null}:{})}).catch(console.error);
    });
    Hooks.on('deleteCombat',c=>{if(game.users.activeGM?.id!==game.user.id)return;for(const a of new Set(c.combatants.map(x=>x.actor)))if(isCalligraphe(a)&&state(a).trace?.combatId===c.id)a.update({[path+'.trace']:null}).catch(console.error);});
    Hooks.on('createActiveEffect',(e)=>{const a=e.parent;if(game.users.activeGM?.id!==game.user.id||!isCalligraphe(a)||!a.statuses.has('incapacitated'))return;const old=a.effects.filter(x=>x.getFlag(MODULE_ID,AWAKE)===true);if(old.length)a.deleteEmbeddedDocuments('ActiveEffect',old.map(x=>x.id)).catch(console.error);});
}
