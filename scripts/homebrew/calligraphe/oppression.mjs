// Same native change/duration as the D&D5e 6.1 SRD Ray of Frost effect.
export function oppressionEffect(sourceActorUuid,itemUuid,img,amount=10){
    return {name:'Oppression',img,type:'base',origin:itemUuid,transfer:false,
        system:{origin:{actor:sourceActorUuid,item:itemUuid},magical:true,changes:[
            {key:'system.attributes.movement.bonus',type:'add',value:String(-amount),phase:'initial',priority:null,conditions:'{}',replacement:''}
        ]},
        duration:{value:null,units:'rounds',expiry:'sourceStart',expired:false},
        description:'Vitesse réduite de 10 pieds jusqu’au début du prochain tour du Calligraphe.',
        flags:{'hoohoo-5e-automation':{calligraphyOppression:sourceActorUuid}}};
}
