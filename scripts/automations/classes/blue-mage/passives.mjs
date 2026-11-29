import {SKILL_MIMICRIES,syncOpo} from './opo-passive.mjs';
import {MODULE_ID} from '../../../core/constants.mjs';
import {catalogEntry} from './catalog.mjs';
const KEY='azurePassive';
const jobs=new Map();
export const PASSIVES=Object.freeze({
  "adamantoise-shell": {
    "name": "Adamantoise Shell",
    "level": 3,
    "summary": "AC fixed at 17",
    "full": true,
    "effectId": "HooBluePass00001"
  },
  "goblins-operations": {
    "name": "Goblin's Operations",
    "level": 3,
    "summary": "Sleight of Hand and Stealth proficiency",
    "full": true,
    "effectId": "HooBluePass00002"
  },
  "gremlins-tongue": {
    "name": "Gremlin's Tongue",
    "level": 1,
    "summary": "Deception proficiency; Vicious Mockery manual",
    "full": false,
    "effectId": "HooBluePass00003"
  },
  "bats-echolocation": {
    "name": "Bat's Echolocation",
    "level": 5,
    "summary": "Blindsight 30 ft while not Deafened",
    "full": true,
    "effectId": "HooBluePass00004"
  },
  "antlions-antennae": {
    "name": "Antlion's Antennae",
    "level": 11,
    "summary": "Tremorsense 30 ft; ground contact adjudicated manually",
    "full": false,
    "effectId": "HooBluePass00005"
  },
  "sahagins-gills": {
    "name": "Sahagin's Gills",
    "level": 5,
    "summary": "Swim speed; underwater breathing adjudicated manually",
    "full": false,
    "effectId": "HooBluePass00006"
  }
});
export function passiveId(item){
    if(item?.type!=='spell'||item.system?.sourceItem!=='class:blue-mage')return;
    const id=catalogEntry(item)?.id;
    return Object.hasOwn(PASSIVES,id)?id:undefined;
}
const getClass=a=>a?.items?.find(i=>i.type==='class'&&i.system.identifier==='blue-mage');
const managed=e=>typeof e.getFlag(MODULE_ID,KEY)==='string'&&Object.hasOwn(PASSIVES,e.getFlag(MODULE_ID,KEY));
const attuned=i=>[CONFIG.DND5E.spellPreparationStates.prepared.value,CONFIG.DND5E.spellPreparationStates.always?.value].includes(i.system.prepared);
const change=(key,type,value,priority=40,conditions='{}')=>({key,type,value,priority,phase:'initial',conditions,replacement:''});
const skill=k=>change('system.skills.'+k+'.value','upgrade',1);
const notDeafened=JSON.stringify({o:'NOT',v:{k:'statuses.deafened',o:'gte',v:1}});
function feet(actor,value){
    const units=actor.system.attributes.senses.units||dnd5e.utils.defaultUnits('length');
    return units==='ft'?value:dnd5e.utils.convertLength(value,'ft',{to:units,legacy:false}).value;
}
export function passiveChanges(id,actor){
    switch(id){
        case 'adamantoise-shell':return [change('system.attributes.ac.override','override',17,99)];
        case 'goblins-operations':return ['slt','ste'].map(skill);
        case 'gremlins-tongue':return [skill('dec')];
        case 'bats-echolocation':return [change('system.attributes.senses.ranges.blindsight','upgrade',feet(actor,30),40,notDeafened)];
        case 'antlions-antennae':return [change('system.attributes.senses.ranges.tremorsense','upgrade',feet(actor,30))];
        case 'sahagins-gills':return [change('system.attributes.movement.speeds.swim','upgrade','@attributes.movement.speed')];
        default:return [];
    }
}
export function passiveData(item,id,actor){
    const spec=PASSIVES[id];
    return {_id:spec.effectId,name:spec.name,type:'base',img:item.img||'icons/svg/book.svg',transfer:false,disabled:false,
        origin:item.uuid,duration:{value:null,units:'seconds',expiry:null},
        system:{magical:true,origin:{item:item.uuid},changes:passiveChanges(id,actor)},
        flags:{[MODULE_ID]:{[KEY]:id,sourceItem:item.uuid,revision:1}}};
}
export function desiredPassives(actor){
    const level=Number(getClass(actor)?.system.levels??0);
    const desired=new Map();
    if(actor?.type!=='character')return desired;
    for(const item of actor.items){
        const id=passiveId(item);
        if(id&&!Object.hasOwn(SKILL_MIMICRIES,id)&&level>=PASSIVES[id].level&&attuned(item)&&!desired.has(id))desired.set(id,item);
    }
    return desired;
}
async function reconcile(actor){
    if(actor?.type!=='character'||!actor.isOwner)return;
    const desired=desiredPassives(actor);
    const current=actor.effects.filter(e=>managed(e)&&!Object.hasOwn(SKILL_MIMICRIES,e.getFlag(MODULE_ID,KEY)));
    const remove=current.filter(e=>!desired.has(e.getFlag(MODULE_ID,KEY))||e.id!==PASSIVES[e.getFlag(MODULE_ID,KEY)].effectId);
    if(remove.length)await actor.deleteEmbeddedDocuments('ActiveEffect',remove.map(e=>e.id));
    for(const [id,item] of desired){
        const data=passiveData(item,id,actor), existing=actor.effects.get(data._id);
        if(existing&&!managed(existing))throw Error('Azure passive effect ID collision: '+id);
        if(!existing){await actor.createEmbeddedDocuments('ActiveEffect',[data],{keepId:true});continue;}
        const source=existing.toObject();
        const normalize=cs=>cs.map(c=>[c.key,c.type,String(c.value),c.phase,c.priority,c.conditions??'{}']);
        if(existing.disabled||existing.duration?.expired||existing.duration?.expiry!=null||existing.duration?.value!=null||
            existing.getFlag(MODULE_ID,'sourceItem')!==item.uuid||existing.getFlag(MODULE_ID,'revision')!==1||
            JSON.stringify(normalize(source.system.changes??[]))!==JSON.stringify(normalize(data.system.changes)))await existing.update(data);
    }
}
export function syncPassives(actor){
    if(!actor?.isOwner)return Promise.resolve();
    const key=actor.uuid,task=(jobs.get(key)??Promise.resolve()).catch(()=>{}).then(()=>reconcile(actor));
    jobs.set(key,task);
    return task.finally(()=>{if(jobs.get(key)===task)jobs.delete(key);});
}
const report=e=>console.error('HooHoo | Azure passives',e);
export function registerPassiveHooks(){
    const relevant=a=>a?.type==='character'&&(!!getClass(a)||a.effects.some(managed));
    const changed=(item,options,userId)=>{if(userId===game.user.id&&relevant(item.actor))syncPassives(item.actor).catch(report);};
    Hooks.on('createItem',changed);Hooks.on('deleteItem',changed);
    Hooks.on('updateItem',(item,changes,options,userId)=>{
        if(['system.prepared','system.identifier','system.sourceItem','system.levels'].some(k=>Object.hasOwn(changes,k)||foundry.utils.hasProperty(changes,k)))changed(item,options,userId);
    });
    Hooks.on('updateActor',(actor,changes,options,userId)=>{
        if(userId===game.user.id&&relevant(actor)&&['system.attributes.senses.units','system.attributes.movement.units'].some(k=>Object.hasOwn(changes,k)||foundry.utils.hasProperty(changes,k)))syncPassives(actor).catch(report);
    });
    Hooks.once('ready',()=>{
        if(game.user.isGM&&game.users.activeGM?.id===game.user.id)
            for(const actor of game.actors)if(relevant(actor))syncPassives(actor).catch(report);
    });
}
export const passiveMacro={source:MODULE_ID,identifier:'blue-mage-passive',rules:'2014',
    item:['medkit','created','updated'].map(pass=>({pass,macro:async ({document:item})=>{await syncOpo(item.actor);await syncPassives(item.actor);},priority:50}))};
