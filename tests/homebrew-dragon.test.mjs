import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FORMS,shapeStats,hiddenIds,overflowDamage,restoreHP} from '../scripts/homebrew/dragon/rules.mjs';
test('Commoner and Enhanced differ from True Dragon only as specified',()=>{
    const c=shapeStats('commoner',2),e=shapeStats('enhanced',2),d=shapeStats('dragon',2);
    assert.equal(c.physical,10);assert.equal(c.hpMax,4);
    assert.equal(e.physical,null);assert.equal(e.hpMax,null);
    assert.equal(e.fly,0);assert.equal(e.size,'med');
    assert.equal(d.fly,30);assert.equal(d.size,'lg');
    assert.deepEqual({...e,fly:d.fly,size:d.size,tokenSize:d.tokenSize},d);
    assert.equal(shapeStats('dragon',20).fly,60);assert.equal(shapeStats('dragon',11).fire,'immune');
});
test('Filter preserves shape, Sorcerous Blood, spells, class, inventory and unrelated features',()=>{
    const item=(id,type='feat',book='MCII',root='class1')=>({id, type,system:{identifier:id,source:{book}},flags:{dnd5e:{advancementOrigin:root+'.abc'}}});
    const list=[item('change-shape'),item('sorcerous-blood'),item('fire-breath'),item('draconic-bite-dragon','weapon'),item('awkward-flight'),item('age'),item('fire-bolt','spell'),item('dragon','class'),item('quarterstaff','weapon','PHB','other'),item('unrelated','feat','PHB','other')];
    assert.deepEqual(hiddenIds(list,'commoner','class1'),['fire-breath','draconic-bite-dragon','awkward-flight','age']);
    assert.deepEqual(hiddenIds(list,'enhanced','class1'),['awkward-flight','age']);
    assert.deepEqual(hiddenIds(list,'dragon','class1'),['age']);
});
test('Damage overflow and HP restoration',()=>{
    assert.equal(overflowDamage(9,2,4),3);assert.equal(overflowDamage(3,0,4),0);
    assert.equal(restoreHP(14,3),11);assert.equal(restoreHP(3,9),0);
});
test('Native CAT pack has three activities and no consumption',()=>{
    const p=JSON.parse(readFileSync('packData/homebrew/change-shape.json','utf8'));
    assert.equal(p._id.length,16);assert.equal(p._key,'!items!'+p._id);
    assert.deepEqual(Object.values(p.system.activities).map(a=>a.visibility.identifier),Object.keys(FORMS).map(k=>'hoo-dragon-'+k));
    for(const a of Object.values(p.system.activities)){assert.equal(a._id.length,16);assert.equal(a.consumption.spellSlot,false);}
    assert.equal(p.flags.cat.automation.sourceType,'class:dragon');
});

test('Tidy sections filter only the shape-managed items',async()=>{
    const {filterDragonSheet}=await import('../scripts/homebrew/dragon/shape.mjs');
    const hidden={id:'hidden'},visible={id:'visible'};
    const a={type:'character',items:[{type:'class',system:{identifier:'dragon',source:{book:'MCII'}}},{type:'subclass',system:{classIdentifier:'dragon',identifier:'gold-dragon',source:{book:'MCII'}}}],
        getFlag:()=>({form:'commoner'}),effects:[{active:true,getFlag:()=>true,system:{changes:[{key:'items.hidden',value:'hidden'}]}}]};
    const context={features:[{items:[hidden,visible]}],sheetTabSections:[{items:[hidden,visible]}],inventory:[{items:[visible]}],itemContext:{hidden:{includeInCharacterSheetTab:true}}};
    filterDragonSheet(a,context);
    assert.deepEqual(context.features[0].items,[visible]);
    assert.deepEqual(context.sheetTabSections[0].items,[visible]);
    assert.deepEqual(context.inventory[0].items,[visible]);
    assert.equal(context.itemContext.hidden.includeInCharacterSheetTab,false);
});

test('Artwork changes preserve ring style and support distinct subject paths',async()=>{
    const {artworkOverrides,normalizeArtwork}=await import('../scripts/homebrew/dragon/rules.mjs');
    assert.deepEqual(artworkOverrides('dragon.webp'),{'token.texture.src':'dragon.webp','token.ring.subject.texture':'dragon.webp'});
    assert.deepEqual(artworkOverrides({token:'dragon.webp',subject:'subject.webp',scale:1.2}),{'token.texture.src':'dragon.webp','token.ring.subject.texture':'subject.webp','token.ring.subject.scale':1.2});
    assert.deepEqual(artworkOverrides(null),{});
    assert.throws(()=>normalizeArtwork({scale:0}));
});

test('Resolve all three forms after D&D5e drops unsupported top-level identifiers',async()=>{
    const {activityForm,FORM_ACTIVITIES}=await import('../scripts/homebrew/dragon/rules.mjs');
    for(const [id,form] of Object.entries(FORM_ACTIVITIES)){
        assert.equal(activityForm({_id:id,type:'utility',visibility:{level:{}},midiProperties:{identifier:''}}),form);
        assert.equal(activityForm({id,identifier:'',visibility:{}}),form);
        assert.equal(activityForm({id:'anotherActivity',visibility:{identifier:'hoo-dragon-'+form}}),form);
    }
    assert.equal(activityForm({id:'unknown',name:'Commoner Form'}),null);
    assert.equal(activityForm(undefined),null);
});
