import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {SIGILS,TECHNIQUES,inkMax,sigilMax,techniqueMax,restoreMax,validateKnowledge,conjunction,newTrace,traceLive} from '../scripts/homebrew/calligraphe/rules.mjs';
test('Class progression matches PDF',()=>{assert.equal(inkMax(1),0);assert.equal(inkMax(20),20);assert.deepEqual([1,3,5,9,13,17,20].map(sigilMax),[3,4,5,6,7,8,9]);assert.deepEqual([1,2,10,17].map(techniqueMax),[0,2,4,6]);assert.equal(restoreMax(5),2);assert.equal(TECHNIQUES.length,10);});
test('Knowledge requires three schools and exact count',()=>{assert.equal(validateKnowledge(['brasier','courant','regard'],1).length,3);assert.throws(()=>validateKnowledge(['brasier','sentence','regard'],1));assert.throws(()=>validateKnowledge(['brasier','courant','courant'],1));});
test('Conjunctions independent of order',()=>{assert.equal(conjunction('tourment','desastre'),'dechirure');assert.equal(conjunction('desastre','serenite'),'reverberation');assert.equal(conjunction('tourment','serenite'),'oppression');assert.equal(conjunction('desastre','desastre'),null);});
test('Trace expiration differs for reaction and own turn',()=>{const t=newTrace('desastre','c',3,true);assert.ok(traceLive(t,'c',4));assert.ok(!traceLive(t,'c',5));assert.ok(!traceLive(t,'d',3));const r=newTrace('tourment','c',3,false);assert.ok(!traceLive(r,'c',4));});
test('Native records have stable IDs, class source and real spell slots',()=>{const records=readdirSync('packData/homebrew').filter(n=>n.startsWith('calligraphe-')).map(n=>JSON.parse(readFileSync('packData/homebrew/'+n,'utf8')));assert.equal(records.length,17);assert.equal(new Set(records.map(x=>x._id)).size,records.length);for(const r of records){assert.equal(r._id.length,16);assert.equal(r.system.source.rules,'2024');for(const a of Object.values(r.system.activities??{})){assert.equal(a._id.length,16);if(r.type==='spell')assert.equal(a.consumption.spellSlot,r.system.level>0);}}assert.equal(records.filter(r=>r.type==='spell'&&r.system.level===1).length,SIGILS.length);});

test('Legacy identity requires original source, not a matching ordinary spell name',async()=>{
    const {legacyItem,canonicalItem,mappedActivities,existingTechniqueIds,LEGACY_RECORDS,CLASS_IDS}=await import('../scripts/homebrew/calligraphe/legacy.mjs');
    assert.ok(CLASS_IDS.includes('hoohoo-calligraphe'));
    const i={type:'spell',system:{identifier:'brasier',source:{book:'HooHoo - Le Calligraphe'}},flags:{hoohoo:{kind:'sigil'}}};
    assert.ok(legacyItem(i));assert.equal(canonicalItem(i),'calligraphe-brasier');
    assert.equal(canonicalItem({...i,flags:{},system:{identifier:'brasier',source:{book:'PHB'}}}),null);
    const src={type:'spell',system:{identifier:'brasier'},_stats:{compendiumSource:'Compendium.hoohoo-le-calligraphe.sigils.Item.7673c22d7e81ef0b'}};
    assert.ok(legacyItem(src));
    const a=mappedActivities({'b81b3ae1c5e269cc':{}},{new:{_id:'new',type:'attack'}},LEGACY_RECORDS.brasier);
    assert.deepEqual(a,{b81b3ae1c5e269cc:{_id:'b81b3ae1c5e269cc',type:'attack'}});
    assert.throws(()=>mappedActivities({a:{},b:{}},{new:{_id:'new'}},LEGACY_RECORDS.brasier));
    assert.deepEqual(existingTechniqueIds([{type:'feat',system:{identifier:'arc-prolonge',source:{book:'HooHoo - Le Calligraphe'}},flags:{hoohoo:{kind:'technique'}}}],TECHNIQUES),['arc-prolonge']);
});
