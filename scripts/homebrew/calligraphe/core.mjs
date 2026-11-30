import {MODULE_ID} from '../../core/constants.mjs';
import {SIGILS,TECHNIQUES,inkMax,sigilMax,techniqueMax,restoreMax,validateKnowledge,conjunction,CONJUNCTIONS,newTrace,traceLive} from './rules.mjs';
import {consumedSlot,usesSpent} from './trace-state.mjs';
import {oppressionEffect} from './oppression.mjs';
import {CLASS_IDS,LEGACY_CLASS,LEGACY_MODULE,LEGACY_RECORDS,legacyItem,canonicalItem,existingTechniqueIds,mappedActivities} from './legacy.mjs';
export const PACK=MODULE_ID+'.homebrew';
const STATE='calligraphy',AWAKE='calligraphyAwake',TRACE_MARKER='calligraphyTraceMarker',pending=new Set(),processed=new WeakSet();
export const calligrapheClass=a=>a?.items?.find(i=>i.type==='class'&&CLASS_IDS.includes(i.system.identifier));
export const level=a=>Number(calligrapheClass(a)?.system.levels??0);
export const isCalligraphe=a=>a?.type==='character'&&level(a)>0;
export const state=a=>a.getFlag(MODULE_ID,STATE)??{};
export const legacyClass=a=>calligrapheClass(a)?.system.identifier===LEGACY_CLASS;
export const ink=a=>a.items.find(i=>canonicalItem(i)==='calligraphe-encre');
export const techniquesKnown=a=>legacyClass(a)?existingTechniqueIds(a.items,TECHNIQUES):state(a).techniques??[];
export const available=a=>Math.max(0,Number(ink(a)?.system.uses?.max??0)-Number(ink(a)?.system.uses?.spent??0));
export const sigil=i=>i?.type==='spell'?SIGILS.find(s=>canonicalItem(i)==='calligraphe-'+s.id):null;
export const known=a=>a.items.filter(i=>!!sigil(i));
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
async function ensure(a,id){if(a.items.some(i=>canonicalItem(i)===id))return;await a.createEmbeddedDocuments('Item',[await fromPack(id)]);}
export async function initialize(a){
    own(a);if(!game.user.isGM)throw Error('MJ requis.');
    if(legacyClass(a))return migrateLegacy(a);
    return exclusive(a,async()=>{
        for(const [id,min] of [['trait-encre',1],['encrage',1],['encre',2],['restauration',5],['derniere-rature',11],['paragraphe-immuable',11],['silence-entre-les-lignes',11]])if(level(a)>=min)await ensure(a,'calligraphe-'+id);
    });
}

/** Explicit GM migration, preserving actor, class, advancement, embedded item and activity IDs. */
export async function migrateLegacy(a){
    own(a);
    if(!game.user.isGM||!legacyClass(a))throw Error('MJ et ancienne classe Calligraphe requis.');
    const legacy=game.modules.get(LEGACY_MODULE);
    if(!legacy?.active||legacy.esmodules?.size||legacy.esmodules?.length)throw Error('Installez et activez le module de données Calligraphe sans ancien script (1.0.1).');
    if(legacy.version!=='1.0.1')throw Error('Version du module de données attendue : 1.0.1.');
    if(game.combat?.started&&game.combat.combatants.some(c=>c.actor?.uuid===a.uuid))throw Error('Terminez le combat avant la migration.');
    if(a.effects.some(e=>['encrage','oppression','sigilEffect'].includes(e.flags?.hoohoo?.kind)))throw Error('Des effets de l’ancien module sont encore actifs sur ce personnage. Laissez-les expirer avant la migration.');
    return exclusive(a,async()=>{
        const items=a.items.filter(legacyItem),seen=new Set();
        for(const i of a.items){const id=canonicalItem(i);if(!id)continue;if(seen.has(id))throw Error('Doublon : '+i.name+'. Résolvez-le avant la migration.');seen.add(id);}
        const updates=[];
        for(const i of items){
            const id=canonicalItem(i),template=await fromPack(id),sys=template.system,old=i.toObject().system;
            const update={_id:i.id};
            if(i.type==='spell'){
                update['system.sourceItem']='class:'+LEGACY_CLASS;
                update['system.prepared']=CONFIG.DND5E.spellPreparationStates.always.value;
                update['system.method']='spell';
                update['system.properties']=sys.properties;
                update['system.materials']=sys.materials;
                // Keep native activity IDs. Class-specific cantrip scaling is supplied by its existing class level.
                const activities=mappedActivities(old.activities,sys.activities,LEGACY_RECORDS[i.system.identifier]);
                if(id==='calligraphe-trait-encre'){
                    const act=Object.values(activities)[0];
                    act.damage.parts[0].custom={enabled:true,formula:(1+Math.floor((level(a)+1)/6))+'d8'};
                }
                update['system.activities']=activities;
            }else{
                update['system.uses.max']=id==='calligraphe-encre'?'@classes.'+LEGACY_CLASS+'.levels':sys.uses.max;
                update['system.uses.recovery']=sys.uses.recovery;
                // Existing spent values are deliberately not overwritten.
                if(Object.keys(sys.activities??{}).length)update['system.activities']=mappedActivities(old.activities,sys.activities,LEGACY_RECORDS[i.system.identifier]);
            }
            if(template.flags?.cat){
                if(i.flags.cat?.automation?.source&&i.flags.cat.automation.source!==MODULE_ID)throw Error('Automatisation CAT externe : '+i.name);
                update['flags.cat.automation']=template.flags.cat.automation;
                update['flags.cat.macros.roll']=template.flags.cat.macros.roll;
            }
            update['flags.'+MODULE_ID+'.calligraphe']=template.flags[MODULE_ID].calligraphe;
            updates.push(update);
        }
        // Never create a duplicate class or grant missing spells outside the native advancement.
        if(updates.length)await a.updateEmbeddedDocuments('Item',updates);
        for(const i of items){
            // Disable only old module's effect templates; do not delete user or other module effects.
            const effects=i.effects.filter(e=>e.flags?.hoohoo?.activeOnUse||e.flags?.hoohoo?.manualSaveValidation||e.flags?.hoohoo?.status);
            if(effects.length)await i.updateEmbeddedDocuments('ActiveEffect',effects.map(e=>({_id:e.id,disabled:true})));
        }
        await a.update({[path+'.legacyMigrated']:true,[path+'.techniques']:techniquesKnown(a)});
        return updates.length;
    });
}

export async function chooseSigils(a,ids){
    own(a);if(!game.user.isGM)throw Error('Le MJ valide les choix de progression.');
    if(legacyClass(a))throw Error('Utilisez les choix d’avancement natifs de l’ancienne classe.');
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
    if(legacyClass(a))throw Error('Utilisez les choix d’avancement natifs de l’ancienne classe.');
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
function isSpell(i){return i?.type==='spell'&&!!canonicalItem(i)&&isCalligraphe(i.actor)&&i.system.sourceItem==='class:'+calligrapheClass(i.actor).system.identifier;}
function preCast({document:i,workflow:w}){
    if(!isSpell(i)||w.item?.uuid!==i.uuid)return;
    if(legacyClass(i.actor)&&canonicalItem(i)==='calligraphe-trait-encre'&&w.activity?.type==='attack'){
        const data=w.activity.toObject();data.damage.parts[0].custom={enabled:true,formula:(1+Math.floor((level(i.actor)+1)/6))+'d8'};U().workflowUtils.setActivity(w,data);
    }
    if(awakened(i.actor)&&w.activity?.type==='save'){
        const data=w.activity.toObject();
        data.save.dc={calculation:'',formula:'9 + @prof + @abilities.cha.mod'};
        U().workflowUtils.setActivity(w,data);
    }
}
function attack({document:i,workflow:w}){
    if(isSpell(i)&&w.item?.uuid===i.uuid&&awakened(i.actor)&&U().workflowUtils.isAttackType(w,'spellAttack'))w.tracker?.advantage?.add('calligraphe-awake','Encrage éveillé');
}
function combatFor(a,w){
    const token=w?.tokenDocument??w?.token?.document;
    const matches=c=>c?.started&&c.combatants.some(x=>x.actor?.uuid===a.uuid||(token?.uuid&&x.token?.uuid===token.uuid));
    return [token?.combatant?.combat,game.combat,...(game.combats??[])].find(matches)??null;
}
export async function setRemaining(a,id,remaining){
    own(a);
    const i=a.items.get(id);
    if(!i||!['calligraphe-encre','calligraphe-encrage'].includes(canonicalItem(i)))throw Error('Ressource de Calligraphie introuvable.');
    return exclusive(a,()=>i.update({'system.uses.spent':usesSpent(i.system.uses.max,remaining)}));
}
async function syncTraceMarker(a,trace){
    const markers=a.effects.filter(e=>e.getFlag(MODULE_ID,TRACE_MARKER)===true);
    if(markers.length)await U().documentUtils.deleteEmbeddedDocuments(a,'ActiveEffect',markers.map(e=>e.id));
    if(!trace)return;
    const img='modules/'+MODULE_ID+'/styles/calligraphe-assets/'+trace.sigilId+'.webp';
    await U().documentUtils.createEmbeddedDocuments(a,'ActiveEffect',[{
        name:'Trace : '+SCHOOLS[trace.school]+' — '+trace.name,img,type:'base',transfer:false,
        system:{changes:[]},description:'Marqueur visuel de la Trace. Expiration gérée par HooHoo à la fin du prochain tour du lanceur.',
        flags:{[MODULE_ID]:{[TRACE_MARKER]:true}}
    }]);
}
async function clearTrace(a,updates={}){
    await a.update({...updates,[path+'.trace']:null});
    try{await syncTraceMarker(a,null);}catch(e){console.error('HooHoo | Trace marker cleanup',e);}
}
function traceDiagnostic(a,w,reason){
    console.warn('HooHoo | Trace non créée',reason,{actor:a?.uuid,item:w?.item?.uuid,castData:w?.castData,consumption:w?.activity?.consumption?.spellSlot,card:w?.chatCard?.uuid});
    if(a?.isOwner)ui.notifications.warn('Calligraphie — Trace non créée : '+reason);
}
const tokenDocs=collection=>Array.from(collection?.documents??collection??[]).map(t=>t?.document??t).filter(t=>t?.uuid&&t.actor);

const turnKey=c=>c.id+':'+c.round+':'+c.turn;
const list=w=>tokenDocs(w.targets);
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
    if(kind==='oppression'&&!c.combatants.some(x=>x.actor?.uuid===a.uuid))return false;
    await changeInk(a,-1);
    await a.update({[path+'.lastConjunction']:turnKey(c)});
    if(kind==='dechirure'){
        const r=await new Roll('1d8').evaluate();await r.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:'Déchirure'});await U().workflowUtils.applyDamage([target],r.total,'psychic');
    }else if(kind==='reverberation'){
        const value=Math.max(1,a.system.attributes.prof+a.system.abilities.cha.mod),hp=target.actor.system.attributes.hp;
        if(value>hp.temp)await U().documentUtils.update(target.actor,{'system.attributes.hp.temp':value});
    }else{
        // Native system expiry follows the source actor, not the target's next turn.
        // Refresh this source's own prior effect only; never remove another module's effects.
        const existing=target.actor.effects.filter(e=>e.getFlag(MODULE_ID,'calligraphyOppression')===a.uuid);
        const amount=target.actor.system.attributes.movement.units==='m'?3:10;
        const data=oppressionEffect(a.uuid,i.uuid,i.img,amount);
        const applied=await U().documentUtils.createEmbeddedDocuments(target.actor,'ActiveEffect',[data]);
        if(!applied?.length){
            ui.notifications.warn('Oppression : effet non créé. Appliquez manuellement la réduction de Vitesse.');
            await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:'Oppression — '+esc(target.name)+' : Vitesse −10 ft jusqu’au début du prochain tour du Calligraphe (effet non créé, application manuelle).'});
        }else if(existing.length){
            await U().documentUtils.deleteEmbeddedDocuments(target.actor,'ActiveEffect',existing.map(e=>e.id));
        }
    }
    return true;
}
async function cast(w){
    if(!w||processed.has(w)||w.aborted||w.countered)return;
    const a=w.actor??w.item?.actor,i=a?.items?.get(w.item?.id)??w.item,entry=sigil(i);
    if(!entry||!isCalligraphe(a)||level(a)<2||!a.isOwner)return;
    // The known managed Sigil identity is sufficient; a legacy spell may have a missing or stale sourceItem.
    // Never accept a synthetic repeat, free cast, or an activity without a real expenditure.
    if(U().workflowUtils.isSustainedRoll(w))return;
    const c=combatFor(a,w);
    if(!c){traceDiagnostic(a,w,'aucun combat actif contenant le lanceur');return;}
    const card=w.chatCard;
    if(!consumedSlot(card?.system?.deltas)){
        traceDiagnostic(a,w,'aucune dépense d’emplacement détectée dans le message de lancement');return;
    }
    const cardId=card?.uuid;
    if(cardId&&state(a).lastTraceCard===cardId)return;
    processed.add(w);
    const ended=Number(state(a).ended??0),ownTurn=c.combatant?.actor?.uuid===a.uuid;
    const targets=list(w),failed=new Set(tokenDocs(w.failedSaves).map(t=>t.uuid));
    const current={...newTrace(entry.school,c.id,ended,ownTurn),name:i.name,sigilId:entry.id,targets:targets.map(t=>t.uuid),eligible:targets.filter(t=>U().workflowUtils.getDamageDealt(w,t)>0||failed.has(t.uuid)).map(t=>t.uuid)};
    const old=state(a).trace;
    try{
        if(traceLive(old,c.id,ended)&&await resolveConjunction(a,i,w,c,old,current)){
            const from=old.sigilId??SIGILS.find(s=>s.school===old.school&&s.name===old.name)?.id;
            if(from)current.conjunctionVisual={from,at:Date.now()};
        }
    }catch(e){console.error('HooHoo | Conjonction',e);ui.notifications.warn('Erreur de Conjonction : vérifiez la console et les ressources.');}
    // An error in the optional conjunction must not discard the new Trace.
    const latest=state(a);
    if(!c.started||!traceLive(current,c.id,Number(latest.ended??0)))return;
    await a.update({[path+'.trace']:current,...(cardId?{[path+'.lastTraceCard']:cardId}:{})});
    try{await syncTraceMarker(a,current);}catch(e){console.error('HooHoo | Trace marker',e);}
}
export const calligrapheMacros=[
    {source:MODULE_ID,identifier:'calligraphe-cast',rules:'2024',roll:[{pass:'itemPreItemRoll',macro:preCast,priority:50},{pass:'itemAttackRollConfig',macro:attack,priority:50}]},
    {source:MODULE_ID,identifier:'calligraphe-awaken',rules:'2024',roll:[{pass:'itemRollFinished',macro:awaken,priority:50}]},
    {source:MODULE_ID,identifier:'calligraphe-restore',rules:'2024',roll:[{pass:'itemRollFinished',macro:restore,priority:50}]}
];
export function registerCalligrapheHooks(){
    // Same finished event used by CAT, independent of individual Item macro attachment.
    Hooks.on('midi-qol.premades.postRollFinished',w=>cast(w).catch(e=>{console.error('HooHoo | Trace',e);ui.notifications.error('Calligraphie : erreur de Trace, voir console.');}));
    // End of previous combatant's turn, with one writer (active GM). Clear traces when a combat ends.
    Hooks.on('updateCombat',(c,changes,options,userId)=>{
        if(game.users.activeGM?.id!==game.user.id||!c.started||!('turn' in changes||'round' in changes))return;
        const prev=c.previous;if(!prev?.combatantId)return;
        const a=c.combatants.get(prev.combatantId)?.actor;if(!isCalligraphe(a))return;
        const key=c.id+':'+prev.round+':'+prev.turn;
        const st=state(a);if(st.lastEnded===key)return;
        const ended=Number(st.ended??0)+1;
        const updates={[path+'.ended']:ended,[path+'.lastEnded']:key};
        (st.trace&&!traceLive(st.trace,c.id,ended)?clearTrace(a,updates):a.update(updates)).catch(console.error);
    });
    Hooks.on('deleteCombat',c=>{if(game.users.activeGM?.id!==game.user.id)return;for(const a of new Set(c.combatants.map(x=>x.actor)))if(isCalligraphe(a)&&state(a).trace?.combatId===c.id)clearTrace(a).catch(console.error);});
    Hooks.on('createActiveEffect',(e)=>{const a=e.parent;if(game.users.activeGM?.id!==game.user.id||!isCalligraphe(a)||!a.statuses.has('incapacitated'))return;const old=a.effects.filter(x=>x.getFlag(MODULE_ID,AWAKE)===true);if(old.length)a.deleteEmbeddedDocuments('ActiveEffect',old.map(x=>x.id)).catch(console.error);});
}
