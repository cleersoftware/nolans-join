/* Shared by the other scripts: small helpers, the saved career and sound. */
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,small=()=>innerWidth<820;

/* ---------- the career ----------
   On a website it is saved in the browser. The desktop app puts it in window.CAREER and keeps it in a file. */
const KEY='read-only-career-1';
const fresh=(branch=1,run=1)=>({branch,run,scene:'desk',name:'',face:0,photo:'',used:0,open:null,app:'Mail',solved:{},wrong:{},hints:{},finished:[],late:[],read:[],known:[],got:{},choice:{},talk:{},trust:{},
 things:[],bought:[],home:'parents',ride:'train',own:null,pc:0,mins:0,wall:'',money:0,paid:null,warnings:[],last:false,left:null,crisis:null,sql:{},typed:{},looked:{},notes:[],pop:null,facts:null,urgent:null,taken:[],month:1,crises:{},flags:[],friend:null,scores:{},pool:null,sent:{},tone:0,tools:[],alarms:[],myviews:[],portal:null,inputs:{},uses:0,sign:'',boards:[],views:0,intern:'',page:{}});
let S=fresh(),saved=false;
try{const app='CAREER' in window,d=app?CAREER:JSON.parse(localStorage.getItem(KEY));if(d&&d.scene){S={...S,sent:null,...d};saved=true}}catch{}
/* To test: add #try-19 to the address and you begin in month 19. Nothing is saved, so your own career stays as it is. */
const trial=/^#try-(\d+)$/.exec(location.hash);if(trial){S={...fresh(),month:Math.min(24,Math.max(1,+trial[1])),name:'Test Player',finished:['hello'],money:2000};saved=true}
let quiet=false;try{quiet=localStorage.getItem(KEY+'-quiet')==='1'}catch{}
try{const t=localStorage.getItem(KEY+'-theme');if(t)document.documentElement.dataset.theme=t}catch{}
let later;const put=()=>{clearTimeout(later);later=0;return fetch('career',{method:'PUT',body:JSON.stringify(S)}).catch(()=>{})};
const save=trial?()=>{}:'CAREER' in window?()=>{later=later||setTimeout(put,250)}:()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
if('CAREER' in window){addEventListener('pagehide',()=>later&&put());setInterval(()=>fetch('hello').catch(()=>{}),30000)}

/* ---------- sound: a few synthesised effects ---------- */
let ac;const beep=(f,at,len,v=.04)=>{if(quiet)return;try{ac=ac||new AudioContext;const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.connect(g).connect(ac.destination);const t=ac.currentTime+at;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.start(t);o.stop(t+len)}catch{}};
const ping=()=>{beep(784,0,.25);beep(1175,.09,.4)},good=()=>{beep(659,0,.2);beep(988,.1,.35)},buzz=()=>beep(196,0,.22,.05);
const ring=()=>{for(let i=0;i<3;i++)for(const f of[440,554])beep(f,i*1.4,.9,.03)};
