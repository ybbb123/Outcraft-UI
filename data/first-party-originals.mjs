import { originals } from "../site/demos/originals/catalogue.mjs";

const repo = "https://github.com/ybbb123/Outcraft-UI";
const live = "https://ybc-ui-components.vercel.app/";
const folder = repo + "/tree/main/site/demos/originals";
const readme = repo + "/blob/main/site/demos/originals/README.md";
const license = { id:"MIT",scope:"Outcraft-authored",url:repo+"/blob/main/LICENSE" };

const alternativesFor = {
  "elastic-basic": ["react-bits/elastic-slider"],
  "specimen-shelf": ["react-bits/depth-carousel"],
  "magnetic-ink": ["react-bits/ferrofluid"],
  "gradient-tide": ["aceternity/aurora-background","react-bits/aurora","react-bits/soft-aurora"],
  "cursor-lantern": ["aceternity/spotlight","aceternity/card-spotlight","react-bits/spotlight-card"],
  "depth-deck": ["aceternity/3d-card"],
  "kinetic-heading": ["react-bits/split-text","react-bits/blur-text"],
  "circuit-trace": ["aceternity/moving-border"],
  "mosaic-sweep": ["aceternity/background-boxes"],
  "elastic-rail": ["aceternity/tabs"],
  "orbit-signals": ["react-bits/orbit-images"],
  "revision-wipe": ["aceternity/compare","aceternity/compare-slider"],
  "waypoint-story": ["aceternity/carousel","aceternity/apple-cards-carousel"],
  "order-board": ["aceternity/draggable-card","aceternity/draggable-cards"],
  "milestone-meter": ["aceternity/multi-step-loader"],
  "tool-harbor": ["aceternity/floating-dock"],
  "survey-lines": ["aceternity/background-grid-with-dots","aceternity/background-lines"],
  "terrain-board": ["aceternity/bento-grid","aceternity/layout-grid"],
  "catalog-scout": [],
  "dispatch-card": ["magic-ui/tweet-card","magic-ui/client-tweet-card"],
  "field-lens": ["aceternity/lens"],
};
export function extendOriginals(components,libraries){
  const library="ybc-originals",framework="HTML / CSS / JS";
  const models=Object.entries(originals);
  const upstreamIds=new Set(components.map(r=>r.id));
  libraries.push({id:library,name:"Outcraft Originals",homepage:live,feed:folder,repository:repo,framework,license,
    syncedAt:"2026-12-17T10:15:00.000Z",order:libraries.length,count:models.length});
  for(const [name,[title,description,family,category="Motion"]] of models){
    const id=library+"/"+name;
    if(components.some(r=>r.id===id))throw new Error("Duplicate Outcraft original "+id);
    const standalone = ["magnetic-ink", "specimen-shelf"].includes(name);
    const atelier = ["terrain-board","catalog-scout","dispatch-card"].includes(name);
    const studio = ["order-board","milestone-meter","tool-harbor","survey-lines"].includes(name);
    const utility = ["revision-wipe","waypoint-story","field-lens"].includes(name);
    components.push({id,library,name,title,description:description+" Independent Outcraft implementation, not a publisher port.",family,category,
      terms:family.replaceAll("-"," "),framework,kind:"component",authorship:"first-party-original",alternativesFor:alternativesFor[name].filter(i=>upstreamIds.has(i)),
      dependencies:[],devDependencies:[],registryDependencies:[],dependencyScope:"none",files:standalone?["effects.mjs","effects.css",name+".mjs","catalogue.mjs"]:atelier?["effects.mjs","effects.css","atelier.mjs","atelier.css","catalogue.mjs"]:studio?["effects.mjs","effects.css","studio.mjs","studio.css","catalogue.mjs"]:utility?["effects.mjs","effects.css","controls.mjs","controls.css","catalogue.mjs"]:["effects.mjs","effects.css","catalogue.mjs"],
      docs:readme,preview:{url:live+"?component="+encodeURIComponent(id),embed:null,image:null},
      source:{url:folder,raw:"https://raw.githubusercontent.com/ybbb123/Outcraft-UI/main/site/demos/originals/"+(standalone?name+".mjs":atelier?"atelier.mjs":studio?"studio.mjs":utility?"controls.mjs":"effects.mjs"),access:"Outcraft-authored original"},
      license,install:{method:"copy-demo",command:"",setup:readme,
        starter:'<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Outcraft demo</title>\n<link rel="stylesheet" href="./effects.css">\n<div id="root" data-effect="'+name+'"></div>\n<script type="module" src="./effects.mjs"></script>\n'}});
  }
}
