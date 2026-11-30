export const FORMS=Object.freeze({commoner:'Commoner Form',enhanced:'Enhanced Form',dragon:'True Dragon Form'});
export const DRAGON_IDS=new Set(['draconic-bite','draconic-bite-dragon','dragon-claws','dragon-claws-dragon','perfect-body','awkward-flight','draconic-element','diamond-sensing','breath-weapon','breath-weapon-fire-breath','fire-breath','detect','frightening-presence','extra-attack','alternate-breath-weapon-weakening-breath','weakening-breath','future-sight','unlock-destiny','legendary-action','draconic-growth','legendary-action-improvement','legendary-resistance','dragon-sense','improved-frightening-presence','focused-prescience','with-age-comes-power']);
const TABAXI_IDS=new Set(['cats-claws','cats-talent','feline-agility','darkvision','speed']);
const INFO_IDS=new Set(['ability-score-increase','creature-type','age','alignment','languages','size','racial-features','dragon-color']);
export function hiddenIds(items,form,dragonClassId,subclassIds=[]){
    const roots=new Set([dragonClassId,...subclassIds]);
    return items.filter(i=>{
        const id=i.system?.identifier,root=i.flags?.dnd5e?.advancementOrigin?.split('.')[0];
        if(i.type==='class'||i.type==='subclass'||i.type==='spell'||id==='change-shape'||id==='sorcerous-blood')return false;
        if(i.type==='feat'&&INFO_IDS.has(id)&&(roots.has(root)||i.system?.source?.book==='MCII'))return true;
        if(i.type==='feat'&&TABAXI_IDS.has(id)&&(i.system?.source?.book==='MPMM'||i.flags?.plutonium?.source==='MPMM'))return true;
        if(form==='commoner'&&(roots.has(root)||DRAGON_IDS.has(id)&&i.system?.source?.book==='MCII'))return true;
        if(form==='enhanced'&&id==='awkward-flight'&&(roots.has(root)||i.system?.source?.book==='MCII'))return true;
        return false;
    }).map(i=>i.id??i._id);
}
export function shapeStats(form,level){
    if(!Object.hasOwn(FORMS,form))throw Error('Unknown dragon form');
    return {physical:form==='commoner'?10:null,hpMax:form==='commoner'?4:null,
        naturalAC:form==='commoner'?null:'14 + @attributes.prof',
        size:form==='dragon'?(level>=20?'huge':'lg'):'med',
        tokenSize:form==='dragon'?(level>=20?3:2):1,
        walk:30,fly:form==='dragon'?(level>=20?60:30):0,
        darkvision:form==='commoner'?0:level>=20?120:60,
        fire:form==='commoner'?'none':level>=11?'immune':'resist'};
}
export function overflowDamage(amount,temp,hp){return Math.max(0,Math.floor(Number(amount)||0)-Math.max(0,Number(temp)||0)-Math.max(0,Number(hp)||0));}
export function restoreHP(saved,overflow=0){return Math.max(0,Number(saved)-Math.max(0,Number(overflow)||0));}

/** Accept legacy texture strings and optional separate dynamic-ring artwork. */
export function normalizeArtwork(value){
    if(value==null||value==='')return null;
    if(typeof value==='string')value={token:value};
    if(typeof value!=='object'||Array.isArray(value))throw Error('Artwork must be a path or configuration object.');
    const clean=x=>typeof x==='string'?x.trim():'';
    const token=clean(value.token),subject=clean(value.subject)||token;
    const result={token,subject};
    if(value.scale!=null){
        const scale=Number(value.scale);
        if(!Number.isFinite(scale)||scale<=0)throw Error('Ring subject scale must be a positive number.');
        result.scale=scale;
    }
    return result;
}
export function artworkOverrides(value){
    const art=normalizeArtwork(value),changes={};
    if(!art)return changes;
    if(art.token)changes['token.texture.src']=art.token;
    if(art.subject)changes['token.ring.subject.texture']=art.subject;
    if(art.scale!=null)changes['token.ring.subject.scale']=art.scale;
    return changes;
}

export const FORM_ACTIVITIES=Object.freeze({
    HooDragonAct0001:'commoner',
    HooDragonAct0002:'enhanced',
    HooDragonAct0003:'dragon'
});
/** IDs survive D&D5e 6.1 serialization and CAT replacement; visibility.identifier is the native optional identifier. */
export function activityForm(activity){
    const id=activity?.id??activity?._id;
    if(Object.hasOwn(FORM_ACTIVITIES,id))return FORM_ACTIVITIES[id];
    for(const key of [activity?.visibility?.identifier,activity?.identifier,activity?.midiProperties?.identifier]){
        if(typeof key!=='string'||!key.startsWith('hoo-dragon-'))continue;
        const form=key.slice('hoo-dragon-'.length);
        if(Object.hasOwn(FORMS,form))return form;
    }
    return null;
}
