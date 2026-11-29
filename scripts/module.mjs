import {registerCAT} from './integrations/cat.mjs';
Hooks.once('catReady', registerCAT);
