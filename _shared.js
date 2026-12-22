const SOURCES = require('../data/state-sources');
const STATE_CODES={Utah:'UT',Idaho:'ID',Montana:'MT',Wyoming:'WY',Colorado:'CO',Nevada:'NV',Arizona:'AZ','New Mexico':'NM',California:'CA',Oregon:'OR',Washington:'WA',Alaska:'AK'};
const BOUNDS={Utah:'-114.1,36.9,-109,42.1',Idaho:'-117.3,41.9,-111,49.1',Montana:'-116.1,44.3,-104,49.1',Wyoming:'-111.1,40.9,-104,45.1',Colorado:'-109.1,36.9,-102,41.1',Nevada:'-120.1,35,-114,42.1',Arizona:'-114.9,31.3,-109,37.1','New Mexico':'-109.1,31.3,-103,37.1',California:'-124.5,32.4,-114.1,42.1',Oregon:'-124.7,41.9,-116.4,46.4',Washington:'-124.9,45.5,-116.8,49.1',Alaska:'-179.2,51.2,-129.9,71.4'};
function json(res,status,data){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','s-maxage=900, stale-while-revalidate=3600');res.end(JSON.stringify(data));}
function clean(s){return String(s||'').trim().slice(0,100)}
async function get(url,headers={}){const r=await fetch(url,{headers:{'User-Agent':'WesternTroutIntelligence/2.0 (public-data research tool; contact: public project)','Accept':'application/json, text/html;q=0.9, */*;q=0.8',...headers},signal:AbortSignal.timeout(18000)});if(!r.ok)throw new Error(`HTTP ${r.status} from ${new URL(url).hostname}`);return r;}
function stateSources(state){return SOURCES[state]||null;}
module.exports={SOURCES,STATE_CODES,BOUNDS,json,clean,get,stateSources};
