import {MODULE_ID} from '../../../core/constants.mjs';
import {ruffianLevel} from './grit.mjs';
import {isRuffianFeature,findGrit} from './identity.mjs';
import {configureBarrage} from './barrage.mjs';
export const BARRAGE_ID = 'ruffian-barrage';
async function configure({document:item}) {
    if (!isRuffianFeature(item,2)) return;
    const level = ruffianLevel(item.actor);
    const grit = findGrit(item.actor);
    if (!grit || level>=9) return ui.notifications.warn('HooHoo: configure Barrage manually without a unique Grit item or at level 9+.');
    try { await configureBarrage(item,grit,level); }
    catch (error) { ui.notifications.warn('HooHoo Barrage: '+error.message); }
}
export const barrageMacro = {
    source:MODULE_ID,identifier:BARRAGE_ID,rules:'all',
    item:[{pass:'medkit',macro:configure,priority:50},{pass:'created',macro:configure,priority:50}]
};
