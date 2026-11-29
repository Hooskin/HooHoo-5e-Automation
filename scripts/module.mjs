import {registerCAT} from './integrations/cat.mjs';
Hooks.once('catReady', registerCAT);
import './integrations/tidy.mjs';
