const {json,clean,get,BOUNDS}=require('./_shared');
const THREE_DHP='https://3dhp.nationalmap.gov/arcgis/rest/services/usgs_3dhp_all/FeatureServer';
const FABRIC='https://api.water.usgs.gov/fabric/pygeoapi/collections/nhdflowline_network/items';
const LEGACY='https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/6/query';

// Common agency abbreviations and local naming variants. These are search aliases,
// never evidence that two geographically distinct waters are the same.
const ALIASES={
  'diamond fork river':['Diamond Fork','Diamond Fork Creek','Diamond Fork R','Diamond FK R'],
  'diamond fork':['Diamond Fork River','Diamond Fork Creek','Diamond FK R'],
  'diamond fork creek':['Diamond Fork','Diamond Fork River','Diamond FK CR'],
  'scofield reservoir':['Scofield Res','Scofield Lake','Scofield'],
  'scofield res':['Scofield Reservoir','Scofield'],
  'provo river':['Provo','Provo River'],
  'logan river':['Logan','Logan Canyon'],
  'snake river':['Snake'],
  'henrys fork':['Henry’s Fork','Henrys Fork of the Snake River'],
  'henry’s fork':['Henrys Fork','Henry’s Fork of the Snake River']
};
const suffix=/\b(river|creek|cr|res|reservoir|lake|stream|fork|brook|branch|run|wash)\b/g;
function norm(s){return String(s||'').normalize('NFKD').replace(/[’']/g,'').replace(/[^a-z0-9 ]/gi,' ').toLowerCase().replace(/\s+/g,' ').trim();}
function variants(query){const n=norm(query),out=new Set([query,n]);const stripped=n.replace(suffix,' ').replace(/\s+/g,' ').trim();if(stripped)out.add(stripped);for(const [key,vals] of Object.entries(ALIASES)){if(n===key||n.includes(key)||key.includes(n)){vals.forEach(v=>{out.add(v);out.add(norm(v));out.add(norm(v).replace(suffix,' ').replace(/\s+/g,' ').trim());});}}
  // Expand abbreviated local water names, including agency conventions.
  out.add(n.replace(/\bfk\b/g,'fork').replace(/\bcr\b/g,'creek').replace(/\br\b/g,'river').replace(/\bres\b/g,'reservoir'));
  out.add(n.replace(/\bfork\b/g,'fk').replace(/\bcreek\b/g,'cr').replace(/\briver\b/g,'r').replace(/\breservoir\b/g,'res'));
  return [...out].map(x=>String(x||'').trim()).filter(x=>x.length>=2).slice(0,12);
}
function score(name,query){const a=norm(name),b=norm(query);if(!a||!b)return 0;if(a===b)return 120;if(a.startsWith(b)||b.startsWith(a))return 105;if(a.includes(b)||b.includes(a))return 90;const at=a.split(' '),bt=b.split(' '),common=bt.filter(t=>at.includes(t));if(!common.length)return 0;const ratio=common.length/Math.max(at.length,bt.length);return ratio>=.5?65+Math.round(ratio*20):0;}
function geometryCenter(g){const pts=[];function walk(x){if(Array.isArray(x)&&typeof x[0]==='number'&&typeof x[1]==='number')pts.push(x);else if(Array.isArray(x))x.forEach(walk);}if(g?.coordinates)walk(g.coordinates);if(!pts.length)return null;return pts.reduce((a,p)=>[a[0]+p[0]/pts.length,a[1]+p[1]/pts.length],[0,0]);}
function boundsParams(state,p){if(state&&BOUNDS[state]){const [xmin,ymin,xmax,ymax]=BOUNDS[state].split(',').map(Number);p.set('geometry',`${xmin},${ymin},${xmax},${ymax}`);p.set('geometryType','esriGeometryEnvelope');p.set('inSR','4326');p.set('spatialRel','esriSpatialRelIntersects');}}
async function layerSearch(layer,q,state){const safe=String(q).toUpperCase().replace(/'/g,"''").replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();if(!safe)return[];const p=new URLSearchParams({where:`UPPER(gnisidlabel) LIKE '%${safe}%'`,outFields:'*',returnGeometry:'true',outSR:'4326',f:'geojson',resultRecordCount:'100'});boundsParams(state,p);const r=await get(`${THREE_DHP}/${layer}/query?${p}`);const d=await r.json();return(d.features||[]).map(f=>{const a=f.properties||{};return{type:'Feature',geometry:f.geometry,properties:{...a,gnis_name:a.gnisidlabel||a.gnis_name,comid:a.id3dhp||a.OBJECTID,source_record_id:a.OBJECTID,lengthkm:a.lengthkm,feature_type:a.featuretypelabel|| (layer===60?'Waterbody':'Flowline'),_layer:layer===60?'waterbody':'flowline',_source:`USGS 3D Hydrography Program (${layer===60?'waterbody':'flowline'})`}};});}
async function fabricSearch(q,state){const params=new URLSearchParams({f:'json',limit:'100',gnis_name:q});if(state&&BOUNDS[state])params.set('bbox',BOUNDS[state]);const r=await get(`${FABRIC}?${params}`);const d=await r.json();return(d.features||[]).map(f=>({type:'Feature',geometry:f.geometry,properties:{...(f.properties||{}),_source:'USGS Hydrography/Fabric'}}));}
async function legacySearch(q,state){const safe=String(q).toUpperCase().replace(/'/g,"''").replace(/[^A-Z0-9 ]/g,' ').trim();const p=new URLSearchParams({where:`UPPER(GNIS_NAME) LIKE '%${safe}%'`,outFields:'*',returnGeometry:'true',outSR:'4326',f:'geojson',resultRecordCount:'100'});boundsParams(state,p);const r=await get(`${LEGACY}?${p}`);const d=await r.json();return(d.features||[]).map(f=>({type:'Feature',geometry:f.geometry,properties:{...(f.properties||{}),gnis_name:f.properties?.GNIS_NAME||f.properties?.gnis_name,comid:f.properties?.COMID||f.properties?.comid,lengthkm:f.properties?.LENGTHKM||f.properties?.lengthkm,_source:'USGS legacy NHD service',source_record_id:f.properties?.OBJECTID}}));}
module.exports=async(req,res)=>{
 if(req.method!=='GET')return json(res,405,{error:'GET only'});
 const q=clean(req.query?.name),state=clean(req.query?.state),type=clean(req.query?.type)||'all';
 if(q.length<2)return json(res,400,{error:'Enter at least two characters.'});if(state&&!BOUNDS[state])return json(res,400,{error:'Unknown state.'});
 const stillwater=type==='reservoir'||type==='lake',terms=variants(q),layers=stillwater?[60,50]:[50,60];
 const wantedLayer=type==='all'?null:stillwater?'waterbody':'flowline';
 const all=new Map(),errors=[];
 // Query current USGS 3DHP flowlines AND polygon waterbodies. Earlier code only
 // searched exact GNIS-named flowlines, so reservoirs and abbreviated names failed.
 const jobs=[];
 for(const term of terms){
  for(const layer of layers){
   jobs.push(layerSearch(layer,term,state).then(fs=>{
    for(const f of fs){const p=f.properties||{};const key=`${layer}:${p.id3dhp||p.OBJECTID||JSON.stringify(f.geometry).slice(0,80)}`;all.set(key,f);}
   }).catch(e=>{errors.push(`${layer}:${e.message}`);return null;}));
  }
 }
 await Promise.all(jobs);
 // Legacy sources are fallback only; Fabric exact-name lookup remains a final fallback.
 if(!all.size){for(const term of terms){try{for(const f of await fabricSearch(term,state)){const p=f.properties||{};all.set(String(p.comid||p.objectid||JSON.stringify(f.geometry)),f);}}catch(e){errors.push(`fabric:${e.message}`);}}
  if(!all.size){for(const term of terms){try{for(const f of await legacySearch(term,state)){const p=f.properties||{};all.set(String(p.comid||p.source_record_id||JSON.stringify(f.geometry)),f);}}catch(e){errors.push(`legacy:${e.message}`);}}}
 }
 const raw=[...all.values()].map(f=>{const p=f.properties||{};return{...f,properties:{...p,_matchScore:Math.max(...terms.map(t=>score(p.gnis_name||p.GNIS_NAME||'',t))),_query:q}};}).filter(f=>f.properties._matchScore>0);
 // Collapse hundreds of hydrographic line segments into one general waterbody result.
 const groups=new Map();for(const f of raw){const p=f.properties||{},name=p.gnis_name||q,type=p.feature_type||'Water feature',baseName=norm(name).replace(/\b(river|creek|stream|brook|reservoir|lake)\b/g,' ').replace(/\s+/g,' ').trim(),key=`${baseName}|${type}`,old=groups.get(key),len=Number(p.lengthkm)||0,center=geometryCenter(f.geometry);if(!old){groups.set(key,{...f,properties:{...p,_segmentCount:1,_totalLengthKm:len,_centerSum:center||[0,0],_centerCount:center?1:0}});}else{old.properties._segmentCount++;old.properties._totalLengthKm+=len;if(center){old.properties._centerSum[0]+=center[0];old.properties._centerSum[1]+=center[1];old.properties._centerCount++;}if(len>(Number(old.properties.lengthkm)||0)){old.geometry=f.geometry;old.properties.lengthkm=p.lengthkm;old.properties.comid=p.comid;old.properties.source_record_id=p.source_record_id;}}}
 const features=[...groups.values()].map(f=>({...f,properties:{...f.properties,lengthkm:f.properties._totalLengthKm||f.properties.lengthkm,report_center:f.properties._centerCount?[f.properties._centerSum[0]/f.properties._centerCount,f.properties._centerSum[1]/f.properties._centerCount]:null,_typeMatch:!wantedLayer||!f.properties._layer||f.properties._layer===wantedLayer}})).sort((a,b)=>(b.properties._matchScore+(b.properties._typeMatch?15:0))-(a.properties._matchScore+(a.properties._typeMatch?15:0))).slice(0,30);
 return json(res,200,{query:q,state:state||null,type,count:features.length,features,searchCoverage:{flowlines:true,waterbodies:true,aliasesApplied:true,source:'USGS 3DHP',errors},limitations:['Hydrography coverage is not complete everywhere and some tributaries are unnamed or locally named.','A mapped feature does not prove fish presence, perennial flow, public access, or fishable conditions.','A GNIS match is a mapped feature name; local aliases are used only to broaden discovery, not to merge distinct waters.']});
};
