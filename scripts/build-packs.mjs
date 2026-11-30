import {compilePack} from '@foundryvtt/foundryvtt-cli';
import {mkdir,rm} from 'node:fs/promises';
await mkdir('packs',{recursive:true});
for(const pack of ['ruffian','blue-mage','items','homebrew']){
    await rm('packs/'+pack,{recursive:true,force:true});
    await compilePack('packData/'+pack,'packs/'+pack,{log:true});
}
