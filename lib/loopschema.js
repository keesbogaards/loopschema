/*
 * Loopschema-rekenkern voor bridgedrives (Mitchell en Howell).
 * Werkt zowel in Node.js (require) als in de browser (window.Loopschema).
 *
 * Een schema bestaat uit "wedstrijden": per ronde een NZ-paar, een OW-paar en een set spellen.
 * Eerst wordt een geldig schema gemaakt (niemand speelt een set of tegenstander dubbel).
 * Daarna worden de wedstrijden over de fysieke tafels verdeeld: vaste paren houden hun tafel,
 * de rest gaat naar de tafel waar de spellen al liggen. Extra kopieen van sets verminderen
 * het aantal keren dat een stapel spellen verplaatst moet worden.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Loopschema = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

const mod=(a,m)=>((a%m)+m)%m;

function findC(n){
  const m=n-1,H=n/2,c=new Array(H).fill(-1),used=new Array(m).fill(false),val=new Array(m).fill(false);
  c[0]=0;used[0]=true;val[0]=true;let nodes=0;
  function go(k){
    if(k===0)return true;
    if(++nodes>3e6)return false;
    for(let v=0;v<m;v++){
      if(val[v])continue;
      const a=mod(v-k,m),b=mod(v+k,m);
      if(used[a]||used[b])continue;
      val[v]=used[a]=used[b]=true;c[k]=v;
      if(go(k-1))return true;
      val[v]=used[a]=used[b]=false;
    }
    return false;
  }
  return go(H-1)?c:null;
}

function mitchell(P,R,copy){
  const T=Math.ceil(P/2),ph=P%2?'O'+T:null;
  const maxR=T%2?T:T-1;
  R=R?Math.min(R,maxR):maxR;
  const skipAt=T%2===0&&R>T/2?T/2:Infinity;
  const rounds=[];
  for(let r=1;r<=R;r++){
    const s=r>skipAt?1:0,row=[];
    for(let t=1;t<=T;t++){
      const e=mod(t-1-(r-1)-s,T)+1;
      row.push({tab:t,ns:'N'+t,ew:'O'+e,set:copy?r:mod(t+r-2,T)+1,next:copy||r===R?null:(t===1?T:t-1),rest:ph==='O'+e});
    }
    rounds.push(row);
  }
  const pairs=[];for(let t=1;t<=T;t++)pairs.push('N'+t);for(let t=1;t<=T;t++)if('O'+t!==ph)pairs.push('O'+t);
  const notes=[];
  if(skipAt<Infinity)notes.push(`Even aantal tafels: na ronde ${skipAt} slaan de OW-paren één tafel over (skip), zodat niemand spellen dubbel speelt.`);
  if(ph)notes.push(`Oneven aantal paren: het NZ-paar dat tegen “OW ${T}” zou spelen, heeft die ronde rust.`);
  if(R<maxR)notes.push(`Ingekort schema: ${R} van ${maxR} mogelijke rondes; niet iedereen ontmoet elkaar.`);
  return {type:'Mitchell',tables:T,rounds,sets:copy?R:T,pairs,notes,copy,relay:null,maxR};
}

function howell(P,R,copy){
  const n=P%2?P+1:P,ph=P%2?n:null,m=n-1,H=n/2;
  R=R?Math.min(R,m):m;
  let c=copy?null:findC(n);
  const notes=[];
  if(!copy&&!c){copy=true;notes.push('Voor dit aantal paren bestaat geen rondgaand Howell-schema zonder dubbel gespeelde spellen; daarom spelen alle tafels per ronde dezelfde (gekopieerde) spellen.');}
  const tno=k=>ph?(k===0?null:k):k+1;
  const rounds=[],relay=[];
  for(let r=0;r<R;r++){
    const row=[],inPlay=new Set();
    for(let k=0;k<H;k++){
      let a,b;
      if(k===0){a=n;b=r%m+1}else{a=mod(r+k,m)+1;b=mod(r-k,m)+1}
      const [x,y]=k===0?(r%2?[b,a]:[a,b]):(k%2?[a,b]:[b,a]);
      const set=copy?r+1:mod(r+c[k],m)+1;
      let next=null;
      if(!copy&&r<R-1){const j=c.indexOf(mod(c[k]-1,m));next=j<0?'bijleg':(tno(j)??'bijleg');}
      const rest=ph&&(x===ph||y===ph);
      if(!rest)inPlay.add(set);
      row.push({tab:tno(k),ns:'P'+x,ew:'P'+y,set,next,rest});
    }
    rounds.push(row);
    if(!copy){const idle=[];for(let s=1;s<=m;s++)if(!inPlay.has(s))idle.push(s);relay.push(idle);}
  }
  const pairs=[];for(let p=1;p<=n;p++)if(p!==ph)pairs.push('P'+p);
  if(ph)notes.push(`Oneven aantal paren: elke ronde heeft één paar rust (het paar dat tegen “paar ${n}” zou spelen).`);
  if(!copy)notes.push('Spellen die een ronde niet gespeeld worden, blijven aan de kant op hun tafel liggen tot ze weer aan de beurt zijn.');
  if(R<m)notes.push(`Ingekort schema: ${R} van ${m} mogelijke rondes; niet iedereen ontmoet elkaar.`);
  return {type:'Howell',tables:ph?H-1:H,rounds,sets:copy?R:m,pairs,notes,copy,relay:copy?null:relay,maxR:m};
}

function check(res){
  const seenSet={},seenOpp={};let ok=true;
  for(const row of res.rounds)for(const g of row){
    if(g.rest)continue;
    for(const [p,q] of [[g.ns,g.ew],[g.ew,g.ns]]){
      (seenSet[p]??=new Set());(seenOpp[p]??=new Set());
      if(seenSet[p].has(g.set)&&!res.copy)ok=false;
      if(seenOpp[p].has(q))ok=false;
      seenSet[p].add(g.set);seenOpp[p].add(q);
    }
  }
  // each set at most once per round (rotate mode); at most twice when tables share a set
  if(!res.copy)for(const row of res.rounds){const n=new Map();for(const g of row)if(!g.rest)n.set(g.set,(n.get(g.set)||0)+1);for(const v of n.values())if(v>(res.shared?2:1))ok=false;}
  return ok;
}


// Physical placement with optional extra copies of sets.
// Stationary pairs keep their table; other matches go where a copy of their boards already lies.
// Idle copies stay where they are; a copy only "moves" when it is next played at another table.
function plan(res,stat,extra){
  const T=res.tables,R=res.rounds.length,fixed=new Map(stat.map((p,i)=>[p,i+1]));
  const copies=[],bySet=new Map();
  for(let s=1;s<=res.sets;s++){const n=1+(extra.get(s)||0),arr=[];for(let i=0;i<n;i++){const c={set:s,i,n,loc:null,uses:[]};copies.push(c);arr.push(c);}bySet.set(s,arr);}
  const A=new Map();
  for(let r=0;r<R;r++){
    const play=res.rounds[r].filter(g=>g.tab!=null);
    const free=new Set();for(let t=1;t<=T;t++)free.add(t);
    const taken=new Set();
    const use=(g,t,c)=>{free.delete(t);A.set(g,{t,c});if(c){taken.add(c);c.uses.push({r,t,g});c.loc=t;}};
    const avail=g=>res.copy||g.rest?[]:bySet.get(g.set).filter(c=>!taken.has(c));
    const later=[];
    for(const g of play){const ft=fixed.get(g.ns)??fixed.get(g.ew);if(!ft){later.push(g);continue;}
      const cs=avail(g);const c=cs.find(c=>c.loc===ft)||cs.find(c=>c.loc==null)||cs[0]||null;use(g,ft,c);}
    const rest=[],todo=[];
    for(const g of later){if(g.rest||res.copy){rest.push(g);continue;}
      const c=avail(g).find(c=>c.loc!=null&&free.has(c.loc));if(c)use(g,c.loc,c);else todo.push(g);}
    for(const g of todo){const cs=avail(g);const c=cs.find(c=>c.loc==null)||cs[0];
      const l=c.loc??g.tab;let b=null;for(const t of free)if(b==null||Math.abs(t-l)<Math.abs(b-l))b=t;use(g,b,c);}
    for(const g of rest){let b=null;for(const t of free)if(b==null||Math.abs(t-g.tab)<Math.abs(b-g.tab))b=t;use(g,b,null);}
  }
  let moves=0;
  for(const c of copies)for(let k=0;k<c.uses.length;k++){const u=c.uses[k],v=c.uses[k+1];
    const a=A.get(u.g);a.next=v?(v.t===u.t?'blijft':v.t):null;a.nextR=v?v.r:null;if(v&&v.t!==u.t)moves++;}
  return {moves,A,copies};
}
function apply(res,p){for(const row of res.rounds)for(const g of row){const a=p.A.get(g);if(!a)continue;g.tab=a.t;g.next=res.copy?null:a.next;g.nextR=a.nextR;g.cp=a.c&&a.c.n>1?'ABCDEFGH'[a.c.i]:'';}}
// Greedy: which sets to copy, one at a time, for the biggest saving.
function copyCurve(res,stat,max){
  const extra=new Map(),curve=[{n:0,moves:plan(res,stat,extra).moves,add:null}];
  if(res.copy)return curve;
  for(let n=1;n<=max&&curve[n-1].moves>0;n++){
    let best=null,bm=Infinity;
    for(let s=1;s<=res.sets;s++){extra.set(s,(extra.get(s)||0)+1);const m=plan(res,stat,extra).moves;if(m<bm){bm=m;best=s;}extra.set(s,extra.get(s)-1);if(!extra.get(s))extra.delete(s);}
    if(bm>=curve[n-1].moves)break;
    extra.set(best,(extra.get(best)||0)+1);curve.push({n,moves:bm,add:best});
  }
  return curve;
}
function baseMoves(res){let m=0;for(const row of res.rounds)for(const g of row)if(g.next!=null&&g.tab!=null)m++;return m;}



// ---------- Vaste sets per tafel, met lenende tafels ----------
// Tafels zonder eigen set lenen elke ronde de set van een andere tafel en spelen daar samen mee.
// Voor veel combinaties (tafels, sets) zijn schema's vooraf uitgerekend (lib/leendata.js);
// anders zoekt de functie zelf, eventueel met minder rondes.
const LEEN_DATA = (() => {
  try {
    if (typeof module === 'object' && module.exports) return require('./leendata.js');
  } catch { /* geen data */ }
  return (typeof self !== 'undefined' && self.LoopschemaLeenData) || {};
})();
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
function shuffle(a,rnd){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function zoekLenen(T,S,R,maxAttempts){
  for(let att=0;att<maxAttempts;att++){
    const rnd=rng(987+att*7919);
    const uN=Array.from({length:T},()=>new Set()),uE=Array.from({length:T},()=>new Set()),met=new Set(),dbl=new Array(S).fill(0);
    const rounds=[];let ok=true;
    for(let r=0;r<R&&ok;r++){
      let got=null;
      for(let tr=0;tr<40&&!got;tr++){
        const lend=shuffle([...Array(S).keys()],rnd).sort((a,b)=>dbl[a]-dbl[b]).slice(0,T-S);
        const slot=[...Array(S).keys(),...lend];
        const ns=new Array(T),ew=new Array(T),usedN=new Set(),usedE=new Set();
        const ord=shuffle([...Array(T).keys()],rnd);
        const dN=x=>{if(x===T)return true;const t=ord[x];for(const i of shuffle([...Array(T).keys()],rnd)){if(usedN.has(i)||uN[i].has(slot[t]))continue;usedN.add(i);ns[t]=i;if(dN(x+1))return true;usedN.delete(i);}return false;};
        if(!dN(0))continue;
        let steps=0;
        const dE=x=>{if(x===T)return true;if(++steps>5000)return false;const t=ord[x];for(const j of shuffle([...Array(T).keys()],rnd)){if(usedE.has(j)||uE[j].has(slot[t])||met.has(ns[t]*64+j))continue;usedE.add(j);ew[t]=j;if(dE(x+1))return true;usedE.delete(j);}return false;};
        if(dE(0))got=[ns,ew,lend];
      }
      if(!got){ok=false;break;}
      const [ns,ew,lend]=got,slot=[...Array(S).keys(),...lend];
      for(let t=0;t<T;t++){uN[ns[t]].add(slot[t]);uE[ew[t]].add(slot[t]);met.add(ns[t]*64+ew[t]);}
      for(const s of lend)dbl[s]++;
      rounds.push(got);
    }
    if(ok)return rounds;
  }
  return null;
}
function leesLeenData(T,S){
  const str=LEEN_DATA[T+','+S];if(!str)return null;
  const D=T-S,w=2*T+D,out=[];
  for(let k=0;k+w<=str.length;k+=w){const v=[...str.slice(k,k+w)].map(ch=>parseInt(ch,36));out.push([v.slice(0,T),v.slice(T,2*T),v.slice(2*T)]);}
  return out;
}
function lenen(P,R,S){
  const T=Math.ceil(P/2),D=T-S,notes=[];
  R=R?Math.min(R,S):S;
  let sol=leesLeenData(T,S);
  if(sol)sol=sol.slice(0,R);
  else{
    let rr=R;
    while(rr>0&&!(sol=zoekLenen(T,S,rr,rr===R?60:20)))rr--;
    if(rr<R)notes.push(`Met ${S} sets aan ${T} tafels lukte het niet om ${R} rondes te maken zonder dat iemand spellen dubbel speelt; het schema heeft ${rr} rondes.`);
  }
  R=sol.length;
  // NZ-paren die de hele avond aan een lenende tafel zitten
  const statNS=[];
  for(let b=0;b<D;b++){const i=sol[0][0][S+b];if(sol.every(r=>r[0][S+b]===i))statNS.push(i);}
  const nsOrder=[...statNS,...[...Array(T).keys()].filter(i=>!statNS.includes(i))];
  const nsLab=i=>'N'+(nsOrder.indexOf(i)+1);
  const tabNo=t=>t>=S?t-S+1:t+D+1;            // lenende tafels eerst
  const ph=P%2?'O'+T:null;
  const rounds=sol.map((rd,r)=>{
    const [ns,ew,bz]=rd,row=[];
    for(let t=0;t<T;t++){
      const set=t<S?t:bz[t-S];
      const g={tab:tabNo(t),ns:nsLab(ns[t]),ew:'O'+(ew[t]+1),set:set+1,rest:false,next:t<S&&r<R-1?'blijft':null,nextR:t<S&&r<R-1?r+1:null};
      g.rest=g.ew===ph;
      if(t>=S)g.deel=tabNo(set);else{const b=bz.indexOf(t);if(b>=0)g.deel=tabNo(S+b);}
      row.push(g);
    }
    return row.sort((a,b)=>a.tab-b.tab);
  });
  const pairs=[];for(let i=1;i<=T;i++)pairs.push('N'+i);for(let i=1;i<=T;i++)if('O'+i!==ph)pairs.push('O'+i);
  const lt=D>1?`Tafel ${Array.from({length:D},(_,i)=>i+1).join(D>2?', ':' en ').replace(/, (\d+)$/,' en $1')}`:'Tafel 1';
  notes.push(`De spellen blijven de hele avond op hun eigen tafel liggen; alleen de paren lopen. ${lt} ${D>1?'hebben':'heeft'} geen eigen set en ${D>1?'lenen':'leent'} elke ronde de spellen van een andere tafel. Twee tafels spelen dan uit één stapel: de ene begint bij het eerste spel, de andere bij het laatste, en na elk spel ruilen ze.`);
  if(ph)notes.push(`Oneven aantal paren: het NZ-paar dat tegen “OW ${T}” zou spelen, heeft die ronde rust.`);
  return {type:'Vaste sets',tables:T,rounds,sets:S,pairs,notes,copy:false,relay:null,shared:true,statNS:statNS.map((_,k)=>'N'+(k+1)),maxR:S};
}

const label = (p) => (p[0] === 'N' ? 'NZ ' : p[0] === 'O' ? 'OW ' : 'Paar ') + p.slice(1);
const spellen = (set, perRonde) => {
  const a = (set - 1) * perRonde + 1, b = set * perRonde;
  return a === b ? `spel ${a}` : `spel ${a}–${b}`;
};
const geheel = (v, lo, hi, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

/**
 * Maak een volledig loopschema.
 * @param {object} o
 * @param {number} o.paren            aantal paren (4–40)
 * @param {'auto'|'mitchell'|'howell'} [o.spelvorm]
 * @param {number} [o.spellenPerRonde] 1–8
 * @param {number} [o.rondes]          0 = zoveel als mogelijk
 * @param {'rondgaan'|'gekopieerd'} [o.spellen]
 * @param {number} [o.vasteParen]      paren die de hele avond blijven zitten
 * @param {number} [o.extraKopieen]    aantal sets dat dubbel gemaakt wordt
 */
function lenenSchema(o, P, R, S, bpr) {
  const res = lenen(P, R, S);
  const D = res.tables - S;
  const kWant = geheel(o.vasteParen, 0, 20, 0);
  if (bpr < 2) res.notes.push('Let op: delen kan pas vanaf 2 spellen per ronde.');
  if (res.statNS.length) res.notes.push(`${res.statNS.map(label).join(' en ')} ${res.statNS.length > 1 ? 'blijven' : 'blijft'} de hele avond aan ${res.statNS.length > 1 ? 'de lenende tafels' : 'de lenende tafel'} zitten. Zet de paren die moeilijk lopen bovenaan de namenlijst.`);
  if (kWant > res.statNS.length) res.notes.push(`Bij vaste sets kunnen alleen paren aan de lenende tafels blijven zitten: hier ${res.statNS.length === 1 ? 'één paar' : res.statNS.length + ' paren'}. Elk ander paar zou steeds dezelfde spellen spelen.`);
  if (res.maxR > res.rounds.length && geheel(o.rondes, 0, 39, 0) === 0) { /* volledig */ }
  return {
    spelvorm: res.type,
    paren: P,
    tafels: res.tables,
    spellenPerRonde: bpr,
    gekopieerd: false,
    sets: S,
    lenendeTafels: D,
    aantalSpellen: S * bpr,
    vasteParen: res.statNS.map((p, i) => ({ paar: p, tafel: i + 1 })),
    extraKopieen: [],
    verplaatsingen: 0,
    verplaatsingenStandaard: 0,
    kopieCurve: [{ kopieen: 0, verplaatsingen: 0 }],
    gecontroleerd: check(res),
    paarVolgorde: res.pairs,
    meldingen: res.notes,
    bijleg: null,
    rondes: res.rounds.map((row) => row.map((g) => ({
      tafel: g.tab, ns: g.ns, ow: g.ew, set: g.set, kopie: '', rust: !!g.rest,
      daarna: g.next ?? null, daarnaRonde: g.nextR == null ? null : g.nextR + 1, deeltMet: g.deel ?? null,
    }))),
  };
}

function maakSchema(o = {}) {
  const P = geheel(o.paren, 4, 40, 14);
  const bpr = geheel(o.spellenPerRonde, 1, 8, 3);
  const R = geheel(o.rondes, 0, 39, 0);
  const copy = o.spellen === 'gekopieerd';
  let vorm = ['mitchell', 'howell', 'lenen'].includes(o.spelvorm) ? o.spelvorm : 'auto';
  if (vorm === 'auto') vorm = P <= 8 ? 'howell' : 'mitchell';
  const T = Math.ceil(P / 2);
  const S = geheel(o.sets, 0, 20, 0);
  if (vorm === 'lenen' && S && S < T) return lenenSchema(o, P, R, Math.max(S, Math.ceil(T / 2)), bpr);
  const res = vorm === 'howell' ? howell(P, R, copy) : mitchell(P, R, vorm === 'lenen' ? false : copy);
  if (vorm === 'lenen') {
    res.notes.unshift('Elke tafel heeft een eigen set die de hele avond blijft liggen; alleen de paren lopen. Vul een kleiner aantal sets in om tafels te laten lenen.');
    o = { ...o, vasteParen: 0, extraKopieen: 0 };
  }

  const kWant = geheel(o.vasteParen, 0, 20, 0);
  const kMax = res.type === 'Mitchell' ? res.tables : 1;
  const k = Math.min(kWant, kMax);
  if (kWant > kMax) {
    res.notes.push(res.type === 'Howell'
      ? 'Bij een Howell kan maar één paar blijven zitten, omdat iedereen tegen iedereen speelt. Kies Mitchell voor meer vaste paren.'
      : `Er zijn maar ${kMax} tafels, dus maximaal ${kMax} vaste paren.`);
  }
  const stat = res.type === 'Mitchell' ? Array.from({ length: k }, (_, i) => 'N' + (i + 1)) : (k ? ['P1'] : []);
  const base = baseMoves(res);
  const curve = copyCurve(res, stat, Math.max(res.sets * 2, 10));
  const nWant = geheel(o.extraKopieen, 0, 60, 0);
  const nc = Math.min(nWant, curve.length - 1);
  const extra = new Map();
  for (const x of curve.slice(1, nc + 1)) extra.set(x.add, (extra.get(x.add) || 0) + 1);
  const pl = plan(res, stat, extra);
  apply(res, pl);

  if (k) res.notes.unshift(`${stat.map(label).join(', ')} ${k > 1 ? 'blijven' : 'blijft'} de hele avond aan ${k > 1 ? 'tafel 1 t/m ' + k : 'tafel 1'} zitten. Zet de paren die moeilijk lopen bovenaan de namenlijst.`);
  if (!res.copy) {
    if (nc) res.notes.unshift(`Maak een extra kopie van ${[...extra].sort((a, b) => a[0] - b[0]).map(([s, n]) => spellen(s, bpr) + (n > 1 ? ` (${n}×)` : '')).join(', ')}. De kopieën heten A, B, … op de kaarten.`);
    if (nWant > nc) res.notes.push(`Meer dan ${nc} extra kopieën levert niets meer op.`);
    res.notes.unshift(`De spellen blijven zoveel mogelijk liggen: ${pl.moves} keer een stapel verplaatsen, tegen ${base} bij een gewone ${res.type}.`);
  }
  const extraTotaal = [...extra.values()].reduce((a, b) => a + b, 0);
  const order = res.type === 'Mitchell'
    ? [...res.pairs.filter((p) => p[0] === 'N'), ...res.pairs.filter((p) => p[0] === 'O')]
    : res.pairs;

  return {
    spelvorm: res.type,
    paren: P,
    tafels: res.tables,
    spellenPerRonde: bpr,
    gekopieerd: res.copy,
    sets: res.sets,
    aantalSpellen: res.copy ? res.rounds.length * bpr : (res.sets + extraTotaal) * bpr,
    vasteParen: stat.map((p, i) => ({ paar: p, tafel: i + 1 })),
    extraKopieen: [...extra].map(([set, aantal]) => ({ set, aantal })),
    verplaatsingen: pl.moves,
    verplaatsingenStandaard: base,
    kopieCurve: curve.map((x) => ({ kopieen: x.n, verplaatsingen: x.moves })),
    gecontroleerd: check(res),
    paarVolgorde: order,
    meldingen: res.notes,
    bijleg: res.relay,
    rondes: res.rounds.map((row) => row.map((g) => ({
      tafel: g.tab, ns: g.ns, ow: g.ew, set: g.set, kopie: g.cp || '', rust: !!g.rest,
      daarna: g.next ?? null, daarnaRonde: g.nextR == null ? null : g.nextR + 1,
    }))),
  };
}

return { maakSchema, lenen, zoekLenen, label, spellen, mitchell, howell, check, plan, apply, copyCurve, baseMoves, findC };
});
