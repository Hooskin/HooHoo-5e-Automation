import {compilePack} from '@foundryvtt/foundryvtt-cli';
import {mkdir,rm} from 'node:fs/promises';
await mkdir('packs',{recursive:true});
await rm('packs/ruffian',{recursive:true,force:true});
await compilePack('packData/ruffian','packs/ruffian',{log:true});
