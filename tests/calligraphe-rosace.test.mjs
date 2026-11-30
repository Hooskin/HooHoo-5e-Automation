import test from 'node:test';
import assert from 'node:assert/strict';
import {ART_ORDER,traceSigilId,liquidOffset,conjunctionArc,point,angle,renderRosace,renderSigilDetail} from '../scripts/homebrew/calligraphe/rosace.mjs';
test('all nine sigils and stable Trace identity',()=>{
    assert.equal(new Set(ART_ORDER).size,9);
    assert.equal(traceSigilId({school:'desastre',sigilId:'brasier',name:'Custom'},[]),'brasier');
    assert.equal(traceSigilId({school:'tourment',name:'Custom'},[{id:'regard',name:'Custom',school:'tourment'}]),'regard');
    assert.equal(traceSigilId({school:'tourment',name:'Unknown'},[]),null);
    assert.equal(traceSigilId({school:'tourment',sigilId:'brasier'},[]),null);
});
test('ink meter is bounded and arc stays in inner annulus',()=>{
    assert.equal(liquidOffset(0,5),70);assert.equal(liquidOffset(5,5),0);
    assert.equal(liquidOffset(2,4),35);assert.equal(liquidOffset(3,0),70);
    assert.equal(liquidOffset(8,4),0);assert.equal(liquidOffset(-1,4),70);
    assert.match(conjunctionArc('brasier','regard'),/A112 112/);
    assert.equal(conjunctionArc('brasier','brasier'),'');
    for(const id of ART_ORDER){const [x,y]=point(238,angle(id));assert.ok(Math.abs(Math.hypot(x-380,y-380)-238)<1e-8);}
});
test('render uses real state, no simulated cast controls, and escapes actor/token text',()=>{
    const args={actor:{name:'<Actor>',img:'actor.webp',prototypeToken:{texture:{src:'token.webp'}},isOwner:true},items:[{id:'regard',name:'Regard',itemId:'id1',school:'tourment'}],selected:'regard',trace:{school:'tourment',sigilId:'regard',name:'Regard'},awake:true,inkAvailable:2,inkMaximum:5,awakeItem:{id:'awake'},awakeDisabled:true,awakeRemaining:1,awakeMax:2,motion:true,used:false};
    const h=renderRosace(args),h2=renderRosace(args);
    assert.equal((h.match(/data-calligraphy-action="select"/g)||[]).length,9);
    assert.match(h,/src="token.webp"/);assert.match(h,/&lt;Actor&gt;/);
    assert.match(h,/2 \/ 5/);assert.match(h,/class="petal trace"/);
    assert.match(h,/wheel awakened/);assert.doesNotMatch(h,/calligraphy-detail/);assert.doesNotMatch(h,/data-calligraphy-action="cast"/);assert.match(h,/REGARD/);assert.match(renderSigilDetail({id:'regard',items:args.items,trace:args.trace,inkAvailable:2,used:false}),/Trace active/);
    assert.doesNotMatch(h,/Simuler/);assert.notEqual(h.match(/clipPath id="([^"]+)"/)[1],h2.match(/clipPath id="([^"]+)"/)[1]);
});

import {oppressionEffect} from '../scripts/homebrew/calligraphe/oppression.mjs';
test('Oppression uses native movement bonus and source-start expiry',()=>{
    const e=oppressionEffect('Actor.caster','Actor.caster.Item.spell','icon.webp');
    assert.equal(e.system.origin.actor,'Actor.caster');
    assert.equal(e.duration.expiry,'sourceStart');
    assert.equal(e.system.changes[0].key,'system.attributes.movement.bonus');
    assert.equal(e.system.changes[0].value,'-10');
    assert.equal(oppressionEffect('a','i','x',3).system.changes[0].value,'-3');
    assert.equal(e.flags['hoohoo-5e-automation'].calligraphyOppression,'Actor.caster');
});
