import test from 'node:test';
import assert from 'node:assert/strict';
import {consumedSlot,usesSpent,brushFlow} from '../scripts/homebrew/calligraphe/trace-state.mjs';
test('only actual D&D5e slot consumption qualifies',()=>{
    assert.equal(consumedSlot({actor:[{keyPath:'system.spells.spell1.value',delta:-1}]}),true);
    assert.equal(consumedSlot({actor:[{keyPath:'system.spells.pact.value',delta:-1}]}),true);
    assert.equal(consumedSlot({actor:[{keyPath:'system.spells.spell1.value',delta:1}]}),false);
    assert.equal(consumedSlot({actor:[{keyPath:'system.attributes.hp.value',delta:-1}]}),false);
    assert.equal(!!consumedSlot(undefined),false);
});
test('resource counts remain bounded and brush responds to actual remaining uses',()=>{
    assert.equal(usesSpent(5,3),2);assert.equal(usesSpent(2,0),2);
    assert.throws(()=>usesSpent(2,3));assert.throws(()=>usesSpent(2,0.5));
    assert.equal(brushFlow(0,2),'dry');assert.equal(brushFlow(1,2),'low');assert.equal(brushFlow(2,2),'full');
});

import {traceMarkerData} from '../scripts/homebrew/calligraphe/trace-marker.mjs';
import {existsSync} from 'node:fs';
test('Trace marker is decorative, visible and uses packaged school icon',()=>{
    for(const school of ['desastre','serenite','tourment']){
        const effect=traceMarkerData({school,name:'Test'});
        assert.match(effect.name,/^Trace : /);
        assert.equal(effect.showIcon,1);
        assert.deepEqual(effect.system.changes,[]);
        assert.equal(effect.transfer,false);
        assert.equal(effect.flags['hoohoo-5e-automation'].calligraphyTraceMarker,true);
        const relative=effect.img.replace('modules/hoohoo-5e-automation/','');
        assert.ok(existsSync(new URL('../'+relative,import.meta.url)));
    }
    assert.throws(()=>traceMarkerData({school:'unknown',name:'Test'}));
});
