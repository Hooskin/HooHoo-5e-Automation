import {MODULE_ID, TITLE} from '../core/constants.mjs';
import {gritMacro, physiqueMacro, applyRuffian, removeRuffian} from '../automations/classes/ruffian/index.mjs';
export function registerCAT() {
    const api = globalThis.cat?.api;
    if (!api?.registerFnMacro || !api?.registerSourceName) {
        console.error(TITLE + ': CAT API unavailable.');
        return;
    }
    api.registerSourceName(MODULE_ID, TITLE);
    if (api.registerFnMacro(gritMacro) === false) {
        console.error(TITLE + ': Grit registration failed.');
        return;
    }
    if (api.registerFnMacro(physiqueMacro) === false) {
        console.error(TITLE + ': Quick Reflexes registration failed.');
        return;
    }
    game.modules.get(MODULE_ID).api = {applyRuffian, removeRuffian};
}
