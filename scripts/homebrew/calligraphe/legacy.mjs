// Identity map extracted from hoohoo-le-calligraphe 1.0.0, data/*.json.
export const LEGACY_MODULE='hoohoo-le-calligraphe';
export const LEGACY_CLASS='hoohoo-calligraphe';
export const LEGACY_CLASS_DOC='babaa2acfc37a937';
export const LEGACY_RECORDS=Object.freeze({
  "brasier": [
    "7673c22d7e81ef0b",
    "b81b3ae1c5e269cc",
    "sigil"
  ],
  "courant": [
    "53095a3573bc39d6",
    "2ad4bfe642603444",
    "sigil"
  ],
  "derniere-rature": [
    "b01c64b86bd5f4e9",
    "c8a7d9b91074afbc",
    "grande-oeuvre"
  ],
  "effroi": [
    "6926df9dfe2a60d1",
    "7018464f4a349155",
    "sigil"
  ],
  "fissure": [
    "e64ed3177a46570a",
    "097ee46d026b1db6",
    "sigil"
  ],
  "inspiration": [
    "d2d85cb27c669b1f",
    "5706daecd04e7ef9",
    "sigil"
  ],
  "paragraphe-immuable": [
    "c9e367ada9937305",
    "d7d2dc1cbd45bf42",
    "grande-oeuvre"
  ],
  "refuge": [
    "a343ebbd4d9c3a91",
    "00feb57af56d92e7",
    "sigil"
  ],
  "regard": [
    "e13f5fbf94fbaaef",
    "df6a12f21685cdee",
    "sigil"
  ],
  "sentence": [
    "fdf38ab08e4ad562",
    "853512e0cdfc2ab4",
    "sigil"
  ],
  "silence-entre-les-lignes": [
    "4770dee51ba20eae",
    "2c35cdffb49936e9",
    "grande-oeuvre"
  ],
  "trait-d-encre": [
    "ec7e6e807f00c87a",
    "4cf0d9a29ed6efd9",
    "cantrip"
  ],
  "etreinte": [
    "4709a7bfbddf9a0d",
    "13a7b210e2ec60ab",
    "sigil"
  ],
  "encrage-eveille": [
    "3e2bcf8ce7234134",
    "b37debf9416de9c9",
    "feature"
  ],
  "source-d-encre": [
    "5adf7163312df26f",
    null,
    "feature"
  ],
  "restauration-de-l-encre": [
    "ad17c2e18a832b4d",
    null,
    "feature"
  ]
});
export const CLASS_IDS=Object.freeze(['calligraphe',LEGACY_CLASS]);
const aliases={'source-d-encre':'encre','encrage-eveille':'encrage','restauration-de-l-encre':'restauration','trait-d-encre':'trait-encre'};
export const canonicalLegacy=id=>'calligraphe-'+(aliases[id]??id);
export function legacyItem(i){
    const id=i?.system?.identifier,r=Object.hasOwn(LEGACY_RECORDS,id)?LEGACY_RECORDS[id]:null;
    if(!r)return false;
    const source=i._stats?.compendiumSource??i.flags?.core?.sourceId??'';
    const pack=r[2]==='feature'?'capacites':'sigils';
    return i.type===(r[2]==='feature'?'feat':'spell')&&(source==='Compendium.'+LEGACY_MODULE+'.'+pack+'.Item.'+r[0]||i.flags?.hoohoo?.kind===r[2]&&i.system.source?.book==='HooHoo - Le Calligraphe');
}
export function canonicalItem(i){
    if(legacyItem(i))return canonicalLegacy(i.system.identifier);
    const id=i?.system?.identifier;
    return typeof id==='string'&&id.startsWith('calligraphe-')&&i.system.source?.book==='Calligraphe'?id:null;
}
export function existingTechniqueIds(items,techniques){
    return techniques.filter(t=>items.some(i=>i.type==='feat'&&i.system.identifier===t.id&&i.flags?.hoohoo?.kind==='technique'&&i.system.source?.book==='HooHoo - Le Calligraphe')).map(t=>t.id);
}
export function mappedActivities(existing,template,record){
    const activities=structuredClone(template??{});
    const oldIds=Object.keys(existing??{}),newIds=Object.keys(activities);
    if(newIds.length!==1)return activities;
    if(oldIds.length>1)throw Error('Plusieurs activités : vérification manuelle requise.');
    const id=oldIds[0]??record?.[1]??newIds[0],value=activities[newIds[0]];
    return {[id]:{...value,_id:id}};
}
