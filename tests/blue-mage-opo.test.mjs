import test from 'node:test';
import assert from 'node:assert/strict';
import {isOpo,isLegacyOpoEffect,passiveData,syncOpo} from '../scripts/automations/classes/blue-mage/opo-passive.mjs';
const M='hoohoo-5e-automation';
const makeCollection=items=>Object.assign(items,{get(id){return this.find(i=>i.id===id);}});
const effect=data=>({...data,id:data._id,getFlag(scope,key){return this.flags?.[scope]?.[key];},async update(d){Object.assign(this,d);}});
test('Opo passive grants minimum proficiency in the initial phase without expiration',()=>{
    const item={uuid:'Actor.a.Item.b',img:'icons/svg/wing.svg',type:'spell',name:"Opo-opo's Agility",system:{sourceItem:'class:blue-mage',identifier:'new-spell'}};
    assert.equal(isOpo(item),true);
    assert.equal(isOpo({...item,system:{...item.system,sourceItem:'class:wizard'}}),false);
    const d=passiveData(item);
    assert.equal(d.type,'base');assert.equal(d.duration.expiry,null);assert.equal(d.duration.value,null);
    assert.deepEqual(d.system.changes.map(c=>[c.key,c.type,c.value,c.phase]),[
        ['system.skills.ath.value','upgrade',1,'initial'],['system.skills.acr.value','upgrade',1,'initial']]);
});
test('sync creates one effect, disables only legacy Opo, and removes passive on deattune',async()=>{
    globalThis.CONFIG={DND5E:{spellPreparationStates:{prepared:{value:1},always:{value:2}}}};
    const legacy=effect({_id:'old',name:"Opo-opo's Agility",disabled:false,system:{changes:[{key:'system.skills.ath.value'},{key:'system.skills.acr.value'}]}});
    const other=effect({_id:'other',name:"Other skill effect",disabled:false,system:{changes:[]}});
    const item={uuid:'Actor.a.Item.b',id:'b',type:'spell',name:"Opo-opo's Agility",system:{sourceItem:'class:blue-mage',identifier:'new-spell',prepared:1},effects:[legacy,other],async updateEmbeddedDocuments(t,updates){for(const u of updates)Object.assign(this.effects.find(e=>e.id===u._id),u);}};
    const actor={uuid:'Actor.a',isOwner:true,type:'character',items:[item,{type:'class',system:{identifier:'blue-mage'}}],effects:makeCollection([]),
        async createEmbeddedDocuments(t,entries){for(const e of entries)this.effects.push(effect(e));},
        async deleteEmbeddedDocuments(t,ids){this.effects=makeCollection(this.effects.filter(e=>!ids.includes(e.id)));}};
    assert.equal(isLegacyOpoEffect(legacy),true);assert.equal(isLegacyOpoEffect(other),false);
    await Promise.all([syncOpo(actor),syncOpo(actor)]);
    assert.equal(actor.effects.length,1);assert.equal(legacy.disabled,true);assert.equal(other.disabled,false);
    assert.equal(actor.effects[0].getFlag(M,'opoPassive'),true);
    item.system.prepared=0;await syncOpo(actor);assert.equal(actor.effects.length,0);
    item.system.prepared=1;await syncOpo(actor);assert.equal(actor.effects.length,1);
    actor.items=actor.items.filter(i=>i!==item);await syncOpo(actor);assert.equal(actor.effects.length,0);
});
