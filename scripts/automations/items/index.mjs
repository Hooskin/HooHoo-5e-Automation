import {MODULE_ID} from '../../core/constants.mjs';

// Native Save activity owns the DC, targeting, bonus action and charge.
// Do not request a second save or spend a second use here.
export async function hurlement({document:item,workflow}) {
    if (!item?.actor || item.system?.identifier!=='collier-du-molosse' ||
        workflow?.item?.uuid!==item.uuid || workflow.activity?.identifier!=='hurlement') return;
    const source=workflow.token?.document ?? globalThis.cat.utils.actorUtils.getFirstToken(item.actor);
    if (!source || !workflow.failedSaves?.documents) return;
    const failed=new Set();
    for (const target of workflow.failedSaves.documents) {
        if (!target?.actor || !target.uuid || target.uuid===source.uuid ||
            target.parent?.id!==source.parent?.id || failed.has(target.uuid)) continue;
        failed.add(target.uuid);
        await globalThis.cat.utils.tokenUtils.slideToken(target,{sourceToken:source,distance:10});
    }
}
export const itemMacros=[{source:MODULE_ID,identifier:'item-collier-du-molosse',rules:'all',
    roll:[{pass:'itemRollFinished',macro:hurlement,priority:50}]}];
