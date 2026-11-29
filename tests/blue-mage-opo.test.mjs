import test from 'node:test';
import assert from 'node:assert/strict';
import {isOpo,isLegacyOpoEffect,passiveData,syncOpo,preparedCondition,SKILL_MIMICRIES} from '../scripts/automations/classes/blue-mage/opo-passive.mjs';
const M='hoohoo-5e-automation';
const effect=d=>({...d,id:d._id,getFlag(scope,key){return this.flags?.[scope]?.[key];},toObject(){return this;},async update(data){Object.assign(this,data);}});
function embedded(d){return Object.assign(d,{effects:d.effects??[],async createEmbeddedDocuments(t,entries){this.effects.push(...entries.map(effect));},async deleteEmbeddedDocuments(t,ids){this.effects=this.effects.filter(e=>!ids.includes(e.id));}});}
globalThis.CONFIG={DND5E:{spellPreparationStates:{prepared:{value:1},always:{value:2}}}};
const opo=()=>embedded({uuid:'Actor.a.Item.b',id:'b',type:'spell',name:"Opo-opo's Agility",system:{sourceItem:'class:blue-mage',identifier:'new-spell',prepared:1}});
test('native transferable condition uses actual sourceItem prepared value, initial phase and upgrade',()=>{
    const i=opo(),d=passiveData(i);
    assert.equal(isOpo(i),true);
    assert.equal(isOpo({...i,system:{...i.system,sourceItem:'class:wizard'}}),false);
    assert.equal(d.transfer,true);assert.equal(d.disabled,false);assert.equal(d.duration.expiry,null);
    assert.deepEqual(JSON.parse(preparedCondition()),{k:'sourceItem.prepared',o:'in',v:[1,2]});
    assert.deepEqual(d.system.changes.map(c=>[c.key,c.type,c.value,c.phase]),[['system.skills.ath.value','upgrade',1,'initial'],['system.skills.acr.value','upgrade',1,'initial']]);
    assert.ok(Object.values(SKILL_MIMICRIES).every(s=>s.effectId.length===16));
});
test('migration removes old actor effects, installs one native transfer, preserves unrelated effects',async()=>{
    const i=opo(),legacy=effect({_id:'old',name:i.name,disabled:true,system:{changes:[{key:'system.skills.ath.value'},{key:'system.skills.acr.value'}]}}),other=effect({_id:'other',name:'Other',system:{changes:[]}});
    i.effects=[legacy,other];
    const cls={type:'class',system:{identifier:'blue-mage',levels:2}};
    const a=embedded({uuid:'Actor.a',type:'character',isOwner:true,items:[i,cls],effects:[effect({_id:'prior',flags:{[M]:{opoPassive:true}}}),other]});
    assert.equal(isLegacyOpoEffect(legacy),true);
    await Promise.all([syncOpo(a),syncOpo(a)]);
    assert.equal(a.effects.length,1);assert.equal(a.effects[0],other);
    assert.equal(i.effects.length,2);
    const e=i.effects.find(x=>x.getFlag(M,'azureSkillPassive'));
    assert.equal(e.transfer,true);assert.equal(e.disabled,false);
    i.system.prepared=0;await syncOpo(a);assert.equal(i.effects.find(x=>x===e),e);assert.equal(e.disabled,false);
    i.system.prepared=1;await syncOpo(a);assert.equal(i.effects.length,2);
    a.items=[i];await syncOpo(a);assert.equal(e.disabled,true);
});
