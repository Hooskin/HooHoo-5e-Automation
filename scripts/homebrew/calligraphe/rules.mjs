export const SIGILS=Object.freeze([
  {
    "id": "brasier",
    "name": "Brasier",
    "school": "desastre",
    "description": "Attaque de sort à distance : 3d8 feu, +1d8 par niveau supérieur. Emplacement 5+ : une autre créature à 5 ft de la cible subit CHA feu (min. 1), si l’attaque touche."
  },
  {
    "id": "sentence",
    "name": "Sentence",
    "school": "desastre",
    "description": "Ligne de 60 × 5 ft depuis vous, sauvegarde DEX, 2d8 force (moitié en réussite), +1d8 par niveau supérieur. Emplacement 5+ : largeur jusqu’à 10 ft."
  },
  {
    "id": "fissure",
    "name": "Fissure",
    "school": "desastre",
    "description": "Rayon 10 ft, sauvegarde DEX, 2d6 nécrotique (moitié en réussite), +1d6 par niveau supérieur. Terrain difficile jusqu’au début du prochain tour du lanceur, sans dégâts supplémentaires. Emplacement 5+ : rayon 15 ft."
  },
  {
    "id": "courant",
    "name": "Courant",
    "school": "serenite",
    "description": "Créature consentante visible : déplacement immédiat de 15 ft sans attaque d’opportunité, sans consommer sa Vitesse, ni traverser obstacle ou créature. +1 cible par tranche de 2 niveaux au-delà de 1. Emplacement 5+ : 30 ft."
  },
  {
    "id": "refuge",
    "name": "Refuge",
    "school": "serenite",
    "description": "Réaction avant application des dégâts à une créature visible (vous compris) : réduction de 1d10 + CHA (minimum 1), +1d10 par niveau supérieur. Emplacement 5+ : même réduction à une seconde créature visible à 10 ft de la première subissant simultanément les dégâts de même source."
  },
  {
    "id": "inspiration",
    "name": "Inspiration",
    "school": "serenite",
    "description": "Créature consentante visible : 1d8 + CHA PV temporaires (minimum 1), +1d8 par niveau supérieur, pendant 1 minute. Avantage à sa prochaine attaque avant fin de son prochain tour. Emplacement 5+ : deux cibles."
  },
  {
    "id": "effroi",
    "name": "Effroi",
    "school": "tourment",
    "description": "Sauvegarde SAG : Effrayé de vous jusqu’à la fin de votre prochain tour. +1 cible par tranche de 2 niveaux au-delà de 1. Emplacement 5+ : aucune Réaction tant qu’Effrayé par ce sort."
  },
  {
    "id": "regard",
    "name": "Regard",
    "school": "tourment",
    "description": "Sauvegarde SAG : Vitesse 0 jusqu’au début de votre prochain tour ; téléportation et déplacement forcé possibles. +1 cible par tranche de 2 niveaux au-delà de 1. Emplacement 5+ : 2d8 psychiques en échec."
  },
  {
    "id": "etreinte",
    "name": "Étreinte",
    "school": "tourment",
    "description": "Créature visible de taille Grande ou inférieure : sauvegarde FOR, en échec traction de 10 ft vers un point au sol visible, sans obstacle ni case occupée. +5 ft par niveau supérieur. Emplacement 3+ : À terre après déplacement si surface porteuse. Emplacement 5+ : Très Grande ou inférieure."
  }
]);
export const TECHNIQUES=Object.freeze([
  {
    "id": "arc-prolonge",
    "name": "Arc prolongé",
    "cost": 1
  },
  {
    "id": "cadre-preserve",
    "name": "Cadre préservé",
    "cost": 1
  },
  {
    "id": "courbe-insistante",
    "name": "Courbe insistante",
    "cost": 3
  },
  {
    "id": "ecriture-secrete",
    "name": "Écriture secrète",
    "cost": 1
  },
  {
    "id": "ligne-impromptue",
    "name": "Ligne impromptue",
    "cost": 2
  },
  {
    "id": "pli-protecteur",
    "name": "Pli protecteur",
    "cost": 1
  },
  {
    "id": "pointe-incisive",
    "name": "Pointe incisive",
    "cost": 1
  },
  {
    "id": "pas-de-cote",
    "name": "Pas de côté",
    "cost": 1
  },
  {
    "id": "encre-persistante",
    "name": "Encre persistante",
    "cost": 2
  },
  {
    "id": "signe-altere",
    "name": "Signe altéré",
    "cost": 1
  }
]);
export const SCHOOLS=Object.freeze({desastre:'Désastre',serenite:'Sérénité',tourment:'Tourment'});
export const inkMax=l=>l>=2?Math.min(20,l):0;
export const sigilMax=l=>l<1?0:l<3?3:l<5?4:l<9?5:l<13?6:l<17?7:l<20?8:9;
export const techniqueMax=l=>l<2?0:l<10?2:l<17?4:6;
export const restoreMax=l=>l>=5?Math.floor(l/2):0;
export function validateKnowledge(ids,level){
    if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length!==sigilMax(level))throw Error('Sélectionnez exactement '+sigilMax(level)+' Sigils.');
    const entries=ids.map(id=>SIGILS.find(s=>s.id===id));
    if(entries.some(s=>!s)||new Set(entries.map(s=>s.school)).size!==3)throw Error('Choisissez au moins un Sigil de chaque Écrit.');
    return entries;
}
export function conjunction(a,b){
    if(a===b)return null;
    return ({'desastre-tourment':'dechirure','desastre-serenite':'reverberation','serenite-tourment':'oppression'})[[a,b].sort().join('-')]??null;
}
export const CONJUNCTIONS=Object.freeze({dechirure:'Déchirure',reverberation:'Réverbération',oppression:'Oppression'});
export function traceLive(trace,combatId,ended){return !!trace&&trace.combatId===combatId&&Number.isInteger(ended)&&ended<trace.expires;}
export function newTrace(school,combatId,ended,onOwnTurn,extended=false){
    return {school,combatId,expires:ended+(onOwnTurn?2:1)+(extended?1:0)};
}
export const SLOT_COST=Object.freeze({1:2,2:3,3:5,4:6,5:7});
export const SLOT_LEVEL=Object.freeze({1:2,2:3,3:5,4:7,5:9});
