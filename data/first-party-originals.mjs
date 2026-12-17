import { originals } from "../site/demos/originals/catalogue.mjs";

const repo = "https://github.com/ybbb123/ybc-ui-components";
const live = "https://ybc-ui-components.vercel.app/";
const folder = repo + "/tree/main/site/demos/originals";
const readme = repo + "/blob/main/site/demos/originals/README.md";
const license = { id:"MIT",scope:"YBC-authored",url:repo+"/blob/main/LICENSE" };

const alternativesFor = {
  "gradient-tide": ["aceternity/aurora-background","react-bits/aurora","react-bits/soft-aurora"],
  "cursor-lantern": ["aceternity/spotlight","aceternity/card-spotlight","react-bits/spotlight-card"],
  "depth-deck": ["aceternity/3d-card"],
  "kinetic-heading": ["react-bits/split-text","react-bits/blur-text"],
  "circuit-trace": ["aceternity/moving-border"],
  "mosaic-sweep": ["aceternity/background-boxes"],
  "elastic-rail": ["aceternity/tabs"],
  "orbit-signals": ["react-bits/orbit-images"],
};
export function extendOriginals(components,libraries){
  const library="ybc-originals",framework="HTML / CSS / JS";
  const models=Object.entries(originals);
  const upstreamIds=new Set(components.map(r=>r.id));
  libraries.push({id:library,name:"YBC Originals",homepage:live,feed:folder,repository:repo,framework,license,
    syncedAt:"2026-12-17T10:15:00.000Z",order:libraries.length,count:models.length});
  for(const [name,[title,description,family]] of models){
    const id=library+"/"+name;
    if(components.some(r=>r.id===id))throw new Error("Duplicate YBC original "+id);
    components.push({id,library,name,title,description:description+" Independent YBC implementation, not a publisher port.",family,category:"Motion",
      terms:family.replaceAll("-"," "),framework,kind:"component",authorship:"first-party-original",alternativesFor:alternativesFor[name].filter(i=>upstreamIds.has(i)),
      dependencies:[],devDependencies:[],registryDependencies:[],dependencyScope:"none",files:["effects.mjs","effects.css","catalogue.mjs"],
      docs:readme,preview:{url:live+"?component="+encodeURIComponent(id),embed:null,image:null},
      source:{url:folder,raw:"https://raw.githubusercontent.com/ybbb123/ybc-ui-components/main/site/demos/originals/effects.mjs",access:"YBC-authored original"},
      license,install:{method:"git",command:"git clone https://github.com/ybbb123/ybc-ui-components.git && cd ybc-ui-components/site/demos/originals",setup:readme}});
  }
}
