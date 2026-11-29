import {MODULE_ID} from '../../../core/constants.mjs';
import {catalogEntry,normalizeName} from './catalog.mjs';
export const SKILL_MIMICRIES=Object.freeze({
    'opo-opos-agility':{name:"Opo-opo's Agility",level:1,skills:['ath','acr'],effectId:'HooBlueOpoItem01'},
    'goblins-operations':{name:"Goblin's Operations",level:3,skills:['slt','ste'],effectId:'HooBlueGobItem01'},
    'gremlins-tongue':{name:"Gremlin's Tongue",level:1,skills:['dec'],effectId:'HooBlueGreItem01'}
});
const KEY='azureSkillPassive';
const jobs=new Map();
function classOf(actor){return actor?.items?.find(i=>i.type==='class'&&i.system.identifier==='blue-mage');}
function skillMimicry(item){
    if(item?.type!=='spell')return;
    // Recognize canonical identifiers or the original imported name. Never match a spell explicitly belonging to a different class.
    if(item.system.sourceItem&&item.system.sourceItem!=='class:blue-mage')return;
    const id=catalogEntry(item)?.id??normalizeName(item.name);
    return Object.hasOwn(SKILL_MIMICRIES,id)?id:undefined;
}
export function isOpo(item){return skillMimicry(item)==='opo-opos-agility';}
function getFlag(doc,key){return doc.getFlag(MODULE_ID,key);}
export function isLegacyOpoEffect(e){return isLegacySkillEffect(e,'opo-opos-agility');}
function isLegacySkillEffect(e,id){
    if(getFlag(e,KEY)===id)return true;
    if(id==='opo-opos-agility'&&getFlag(e,'opoAgility')===true)return true;
    const spec=SKILL_MIMICRIES[id],keys=spec.skills.map(k=>'system.skills.'+k+'.value');
    const changes=e.system?.changes??[];
    return normalizeName(e.name)===id&&changes.length===keys.length&&
        keys.every(k=>changes.some(c=>c.key===k))&&!(e.statuses?.size);
}
export function preparedCondition(states=globalThis.CONFIG?.DND5E?.spellPreparationStates){
    const values=[states?.prepared?.value??1,states?.always?.value??2];
    return JSON.stringify({k:'sourceItem.prepared',o:'in',v:values});
}
export function passiveData(item,id=skillMimicry(item),{eligible=true}={}){
    const spec=SKILL_MIMICRIES[id];
    if(!spec)throw Error('Unknown skill mimicry');
    return {_id:spec.effectId,name:spec.name,type:'base',img:item.img||'icons/svg/book.svg',transfer:true,disabled:!eligible,
        origin:item.uuid,duration:{value:null,units:'seconds',expiry:null,expired:false},start:null,
        system:{magical:true,origin:{item:item.uuid},conditions:preparedCondition(),
            changes:spec.skills.map(skill=>({key:'system.skills.'+skill+'.value',type:'upgrade',value:1,
                phase:'initial',priority:40,conditions:'{}',replacement:''}))},
        flags:{[MODULE_ID]:{[KEY]:id,revision:2}}};
}
function valid(e,data){
    const raw=e.toObject(),changes=raw.system?.changes??[],wanted=data.system.changes;
    return e.type==='base'&&e.transfer===true&&e.disabled===data.disabled&&
        !e.duration?.expired&&e.duration?.expiry==null&&e.duration?.value==null&&
        getFlag(e,'revision')===2&&getFlag(e,KEY)===data.flags[MODULE_ID][KEY]&&
        raw.system?.conditions===data.system.conditions&&changes.length===wanted.length&&
        wanted.every(c=>changes.some(x=>x.key===c.key&&x.type==='upgrade'&&Number(x.value)===1&&x.phase==='initial'));
}
function oldActorEffect(e,items){
    if(getFlag(e,'opoPassive')===true)return true;
    const id=getFlag(e,'azurePassive');
    if(Object.hasOwn(SKILL_MIMICRIES,id))return true;
    // Imported non-transfer copies: only remove exact same-name, same-skill effects originating from a recognized item.
    return items.some(i=>e.origin===i.uuid&&isLegacySkillEffect(e,skillMimicry(i)));
}
async function reconcile(actor){
    if(!actor?.isOwner||actor.type!=='character')return;
    const cls=classOf(actor),level=Number(cls?.system.levels??0);
    const items=actor.items.filter(i=>skillMimicry(i));
    // Replace the old actor-owned effects. No writes to base proficiency.
    const obsolete=actor.effects.filter(e=>oldActorEffect(e,items));
    if(obsolete.length)await actor.deleteEmbeddedDocuments('ActiveEffect',obsolete.map(e=>e.id));
    for(const item of items){
        const id=skillMimicry(item),eligible=!!cls&&level>=SKILL_MIMICRIES[id].level;
        // Handle original imported items with missing source; no rewrite of identity or preparation.
        if(!cls&&!item.effects.some(e=>getFlag(e,KEY)===id))continue;
        const data=passiveData(item,id,{eligible});
        const effects=item.effects.filter(e=>isLegacySkillEffect(e,id));
        const current=effects.find(e=>getFlag(e,KEY)===id);
        const redundant=effects.filter(e=>e.id!==current?.id);
        if(redundant.length)await item.deleteEmbeddedDocuments('ActiveEffect',redundant.map(e=>e.id));
        if(current){
            if(!valid(current,data)){const {_id,...update}=data;await current.update(update);}
        }else{
            if(item.effects.some(e=>e.id===data._id))throw Error('Azure skill effect ID collision: '+id);
            await item.createEmbeddedDocuments('ActiveEffect',[data],{keepId:true});
        }
    }
}
export function syncOpo(actor){
    if(!actor?.isOwner)return Promise.resolve();
    const key=actor.uuid,task=(jobs.get(key)??Promise.resolve()).catch(()=>{}).then(()=>reconcile(actor));
    jobs.set(key,task);
    return task.finally(()=>{if(jobs.get(key)===task)jobs.delete(key);});
}
const report=e=>console.error('HooHoo | Azure skill passives',e);
export function registerOpoHooks(){
    const relevant=a=>a?.type==='character'&&(!!classOf(a)||a.items.some(i=>skillMimicry(i))||a.effects.some(e=>getFlag(e,'opoPassive')===true||Object.hasOwn(SKILL_MIMICRIES,getFlag(e,'azurePassive'))));
    const changed=(item,options,userId)=>{
        if(userId===game.user.id&&relevant(item.actor))syncOpo(item.actor).catch(report);
    };
    Hooks.on('createItem',changed);Hooks.on('deleteItem',changed);
    Hooks.on('updateItem',(item,changes,options,userId)=>{
        if(['system.identifier','system.sourceItem','system.levels','flags.'+MODULE_ID+'.blueMageMimicry','effects'].some(k=>Object.hasOwn(changes,k)||foundry.utils.hasProperty(changes,k)))changed(item,options,userId);
    });
    Hooks.once('ready',()=>{
        if(game.user.isGM&&game.users.activeGM?.id===game.user.id)
            for(const actor of game.actors)if(relevant(actor))syncOpo(actor).catch(report);
    });
}
// Read-only diagnostic, suitable for testing an actual Foundry actor with no mutations.
export function inspectSkillPassives(actor){
    return {actor:actor.name,classLevel:classOf(actor)?.system.levels,
        skills:Object.fromEntries(['ath','acr','slt','ste','dec'].map(k=>[k,{base:actor._source.system.skills[k]?.value,derived:actor.system.skills[k]?.value,total:actor.system.skills[k]?.total}])),
        items:actor.items.filter(i=>skillMimicry(i)).map(i=>({name:i.name,identifier:i.system.identifier,sourceItem:i.system.sourceItem,prepared:i.system.prepared,
            effects:i.effects.map(e=>({name:e.name,transfer:e.transfer,disabled:e.disabled,active:e.active,suppressed:e.isSuppressed,condition:e.toObject().system?.conditions,changes:e.toObject().system?.changes}))})),
        legacyActorEffects:actor.effects.filter(e=>oldActorEffect(e,actor.items.filter(i=>skillMimicry(i)))).map(e=>e.name)};
}
