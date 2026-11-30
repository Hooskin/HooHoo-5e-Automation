// D&D5e 6.1 ActorDeltasField records exact resource changes on the activity chat card.
export function consumedSlot(deltas){
    return Array.isArray(deltas?.actor)&&deltas.actor.some(d=>/^system\.spells\.[^.]+\.value$/.test(d.keyPath)&&Number(d.delta)<0);
}
export function usesSpent(max,remaining){
    const m=Number(max),n=Number(remaining);
    if(!Number.isInteger(m)||m<0||!Number.isInteger(n)||n<0||n>m)throw Error('Quantité invalide : utilisez un entier entre 0 et '+m+'.');
    return m-n;
}
export function brushFlow(remaining,max){
    const n=Number(remaining),m=Number(max);
    return n<=0||m<=0?'dry':n>=m?'full':'low';
}
