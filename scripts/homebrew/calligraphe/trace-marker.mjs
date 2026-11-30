import {MODULE_ID} from '../../core/constants.mjs';
import {SCHOOLS} from './rules.mjs';
export function traceMarkerData(trace){
    if(!trace||!Object.hasOwn(SCHOOLS,trace.school))throw Error('Écrit de Trace invalide.');
    return {name:'Trace : '+SCHOOLS[trace.school]+' — '+trace.name,
        img:'modules/'+MODULE_ID+'/styles/calligraphe-assets/trace-'+trace.school+'.svg',
        type:'base',transfer:false,showIcon:1,tint:'#ffffff',statuses:[],
        system:{changes:[]},
        description:'Marqueur visuel de la Trace. Expiration gérée par HooHoo à la fin du prochain tour du lanceur.',
        flags:{[MODULE_ID]:{calligraphyTraceMarker:true}}
    };
}
