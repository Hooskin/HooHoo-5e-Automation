import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,capacity,knowledgeAllowance,preparationCost,catalogEntry} from '../scripts/automations/classes/blue-mage/catalog.mjs';
import {blueMageMacros} from '../scripts/automations/classes/blue-mage/mimicries.mjs';
import {readFileSync,readdirSync} from 'node:fs';
test('Full source-revision mimicry catalogue, unique keys and CAT and passive implementations',()=>{
    assert.equal(CATALOG.length,43);
    assert.equal(new Set(CATALOG.map(e=>e.id)).size,CATALOG.length);
    assert.equal(CATALOG.filter(e=>e.automated).length,10);
    assert.equal(CATALOG.filter(e=>e.partial).length,4);
    assert.equal(CATALOG.filter(e=>e.passive).length,6);
    assert.equal(catalogEntry({type:'spell',name:"Moogle's Pom Cure",system:{identifier:'new-spell',sourceItem:'class:blue-mage'}}).id,'moogles-pom-cure');
    assert.equal(catalogEntry({type:'spell',name:"Moogle's Pom Cure",system:{identifier:'new-spell',sourceItem:'class:wizard'}}),undefined);
});
test('Preparation and learning budget for the selected revision',()=>{
    assert.equal(capacity(2,4),6);assert.equal(capacity(1,-3),1);
    assert.equal(knowledgeAllowance(1),6);assert.equal(knowledgeAllowance(2),8);
    assert.equal(preparationCost([{mimicry:true},{mimicry:true},{mimicry:false}]),5);
});
test('CAT records use 2014 and Blue Mage source',()=>{
    const ids=new Set(blueMageMacros.map(m=>m.identifier));
    for(const path of readdirSync('packData/blue-mage')){
        const i=JSON.parse(readFileSync('packData/blue-mage/'+path,'utf8'));
        assert.equal(i._id.length,16);assert.equal(i._key,'!items!'+i._id);
        assert.equal(i.system.source.rules,'2014');assert.equal(i.flags.cat.automation.sourceType,'class:blue-mage');
        for(const refs of Object.values(i.flags.cat.macros))for(const r of refs)assert.ok(ids.has(r.identifier));
        for(const a of Object.values(i.system.activities))assert.equal(a._id.length,16);
    }
});
