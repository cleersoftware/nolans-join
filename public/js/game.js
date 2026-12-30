/* The month itself: reads the story file and turns it into mail, chats, queries, a call and a payslip. */
let M,tick=0,box=null;
const BRANCH=['Antwerp','Beringen','Lille','Hamburg','Gdansk','Porto'],branch=()=>BRANCH[S.branch%BRANCH.length];
const LAST_MONTH=24;                                              // the newest month there is a story for
const FULL=100,PER_DAY=15;                                       // bonus for the last day's rescue, and for each workday to spare
const APPS=[['Mail','mail'],['Chat','message-square'],['Query','database'],['Tools','wrench'],['Boards','chart-column'],['Web','globe'],['People','id-card']],LABEL={People:'HR',Web:'Browser'};
const first=()=>(S.name||'Robin').trim().split(/\s+/)[0];
const fill=(t,f=x=>x)=>t.replace(/\{(\w+)\}/g,(m,k)=>S.facts&&k in S.facts?f(S.facts[k]):m); // order numbers and names of this branch
const say=t=>fill(t.replaceAll('{name}',esc(first())).replaceAll('{intern}',nameOf('intern').split(' ')[0]).replaceAll('{branch}',branch()),esc);
const item=id=>M.items.find(i=>i.id===id),who=i=>M.people[i.from],nameOf=k=>k==='intern'?S.intern||'Lotte Maes':M.people[k].split(',')[0],role=k=>M.people[k].split(', ')[1]||'';
const done=i=>S.finished.includes(i.id),late=i=>S.late.includes(i.id),met=c=>!c||(!c.flag||[].concat(c.flag).some(f=>S.flags.includes(f)))&&(!c.not||![].concat(c.not).some(f=>S.flags.includes(f)))&&(!c.trust||(S.trust[c.trust[0]]||0)>=c.trust[1])&&(!c.less||(S.trust[c.less[0]]||0)<c.less[1])&&(!c.friend||S.friend===c.friend)&&(!c.worth||wealth()>=c.worth)&&(!c.money||S.money>=c.money)&&(!c.trades||S.stocks.log.length>=c.trades)&&(!c.home||[].concat(c.home).includes(S.home))&&(!c.ride||[].concat(c.ride).some(r=>r===S.ride||r===RIDES[S.ride].kind))&&(!c.crisis||S.crises[c.crisis[0]]===c.crisis[1])&&(!c.choice||[].concat(c.choice[1]).includes(S.choice[c.choice[0]])), // what you did before
 bodyOf=i=>i.body.filter(p=>met(p.if)).map(p=>p.text||p),here=i=>met(i.if)&&(!i.facts||!!S.facts)&&(i.needs?.every(n=>S.finished.includes(n)||S.solved[n]||n.startsWith('read:')&&S.read.includes(n.slice(5)))??true)&&!(i.helps&&S.finished.includes(i.helps)&&!S.known.includes(i.id));
const by=x=>Array.isArray(x)?x.find(v=>met(v.if)):x,txt=x=>{const v=by(x);return v?.text??v??''}; // a text or a page can depend on what you did: the first one that fits counts
const effect=o=>{trust(o.trust);if(o.flag&&!S.flags.includes(o.flag))S.flags.push(o.flag);if(o.friend)S.friend=o.friend;if(o.intern)S.intern=o.intern;if(o.thing&&!S.things.includes(o.thing))S.things.push(o.thing);if(o.money)S.money+=o.money;if(o.home)S.home=o.home;if(o.ride){if(o.ride!==S.ride&&o.money===undefined)S.money+=resale();S.ride=o.ride;S.own=o.owns?{k:o.ride,paid:o.owns}:null}if(o.mins)S.mins+=o.mins;if((o.home||o.ride)&&!reaches(S.ride))S.ride='train';if(o.board){const b=S.boards.find(b=>b.id===o.board.id);b&&Object.assign(b,o.board)}if(o.solves&&!S.finished.includes(o.solves)){S.taken.push(o.solves);S.finished.push(o.solves)}if(o.note&&!S.notes.includes(o.note))S.notes.push(o.note);if(o.warn&&!S.warnings.some(w=>w.endsWith(o.warn.toLowerCase())))S.warnings.push(`${M.name}: ${o.warn.toLowerCase()}`)};
const due=()=>M.deadline||900;                                     // when the last day's rescue has to be done: three o'clock, unless the story says so
const helper=i=>nameOf(i.takenBy||'dexter').split(' ')[0];
const crisis=()=>M.items.find(i=>i.crisis),payday=()=>date(M.payday,{day:'numeric',month:'long'}); // a message can wait for a whole task or for one answer
const today=()=>S.last?M.payday:M.calendar[Math.min(S.used,M.workdays)],date=(d,o)=>new Date(d+'T12:00').toLocaleDateString('en-GB',o);
const LONG={weekday:'long',day:'numeric',month:'long'},SHORT={day:'numeric',month:'short'};
const daysLeft=()=>Math.max(0,M.workdays-S.used),timeUp=()=>S.used>=M.workdays;
const list=app=>M.items.filter(i=>i.app===app&&(i.crisis?S.last:here(i)||S.read.includes(i.id))).reverse();
const mainDone=()=>M.items.every(i=>!i.main||i.crisis||done(i)||!met(i.if));
const trust=t=>{for(const k in t||{})S.trust[k]=(S.trust[k]||0)+t[k]};
const euro=n=>(n<0?'-€':'€')+Math.abs(n).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}),plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const hm=m=>`${String(m/60|0).padStart(2,'0')}:${String(m%60|0).padStart(2,'0')}`;
const time=()=>S.last?hm(due()-Math.ceil((S.left??15*60)/60)):hm(522+M.items.reduce((t,i)=>t+(done(i)?13:0)+(i.asks||[]).filter(a=>S.solved[a.id]).length*47,0)%440);

/* ---------- people ---------- */
const TINT={marit:'#cfe8dc',dexter:'#d9d3ee',bram:'#fbd6c6',noor:'#f8d3dd',priya:'#e6d5f0',sander:'#cfe2f1',kevin:'#dedbd7',facilities:'#dfe6c4',everyone:'#e2dfda',hr:'#cfdcf2',tilda:'#e8ddc4',milo:'#d5e3c8',ingrid:'#dcd6ea',boss:'#d8d2c6',yusuf:'#c9e2de',callum:'#c8ccd2',pallet:'#f3d9b8',vos:'#d9d5c3',gerda:'#d3e6c4',henrik:'#cdd9e4',ines:'#c9c6d2',intern:'#f0dcae',nolan:'#e3cfc0',suitcases:'#c9ccd6',lawyer:'#d6d0c4',smile:'#eef0f2',analyst:'#d4d4d8',bakke:'#cbd3dc',astrid:'#c5d3cf',claes:'#dcd8c8',mum:'#f6dccb',jonas:'#cfe3d2',garage:'#d3d7dd',canteen:'#d5e3c8',femke:'#f3d6d0',julien:'#cfe0e6'};
const ME=['#ffd3cc','#cfe8dc','#d9d3ee','#f8ebc9'];
function ava(k,s=36){
 const icon={facilities:'wrench',everyone:'users',hr:'users',canteen:'shopping-bag'}[k],pic=k==='me'?S.photo:k==='intern'?`people/${nameOf(k).split(' ')[0].toLowerCase()}.jpg`:M.photos?.[k]&&'people/'+M.photos[k];
 const name=k==='me'?S.name||'Robin Peeters':nameOf(k),ini=name.trim().split(/\s+/).map(w=>w[0]).filter((_,n,a)=>!n||n===a.length-1).join('').toUpperCase();
 return`<span class="ava" style="--s:${s}px;background:${k==='me'?ME[S.face]:TINT[k]}" aria-hidden="true">${pic?`<img src="${esc(pic)}" alt="">`:icon?ic(icon,s*.5):esc(ini)}</span>`}

/* ---------- the calendar: every answer moves it on, and the month ends on payday ---------- */
const signed=()=>S.finished.includes('hello');
const when=()=>{$('#when').innerHTML=M?`${ic('calendar',14)}<span>${date(today(),small()?SHORT:{weekday:'short',...SHORT})}</span><span>${time()}</span>`:''};
function calendar(show){
 const c=$('#cal');c.hidden=!show;$('#when').setAttribute('aria-expanded',!!show);if(!show)return;
 const now=today(),d0=new Date(M.payday.slice(0,8)+'01T12:00'),pad=(d0.getDay()+6)%7,n=new Date(d0.getFullYear(),d0.getMonth()+1,0).getDate();
 const cell=d=>{const iso=M.payday.slice(0,8)+String(d).padStart(2,'0'),off=(pad+d-1)%7>4,pay=iso===M.payday;return`<li class="${off?'off':''} ${iso<now&&!off?'past':''} ${iso===now?'now':''} ${pay?'pay':''}" ${iso===now?'aria-current="date"':''} ${pay?`aria-label="${d}, payday"`:''}>${d}${pay?'<small>Payday</small>':''}</li>`};
 c.innerHTML=`<h2>${date(M.payday,{month:'long',year:'numeric'})}</h2><ol>${['Mo','Tu','We','Th','Fr','Sa','Su'].map(x=>`<li class="dow">${x}</li>`).join('')}${'<li></li>'.repeat(pad)}${Array.from({length:n},(_,k)=>cell(k+1)).join('')}</ol>
 <p>${S.last?'<b>Payday is today.</b> One more thing first.':`<b>${plural(daysLeft(),'workday')} until payday.</b> The month closes then, so finish your tasks before then. Every day you have left over is worth ${euro(PER_DAY)}.`}</p>${signed()&&mainDone()&&!S.last?'<button id="pay">Go to payday</button>':''}`;
 if($('#pay'))$('#pay').onclick=()=>{calendar();skip()}}
$('#when').onclick=()=>calendar($('#cal').hidden);
addEventListener('pointerdown',e=>{if(!e.target.closest('#cal,#when'))calendar()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#cal').hidden){calendar();$('#when').focus()}});
function skip(){const left=M.items.filter(i=>!i.main&&here(i)&&!done(i)).length;cover('ask',`<div class="card small"><h2>Go to the last day of the month?</h2><p>You have ${plural(daysLeft(),'workday')} to spare, worth ${euro(daysLeft()*PER_DAY)} on your payslip.</p>${left?`<p>${plural(left,'message')} will stay unanswered. People remember that.</p>`:''}<div class="acts"><button class="alt" id="no">Not yet</button><button id="yes">Go to ${payday()}</button></div></div>`);$('#yes').onclick=lastDay;$('#no').onclick=()=>cover();$('#yes').focus()}

/* ---------- the desktop ---------- */
function status(){
 const on=['desk','work'].includes(S.scene);$('#app').textContent=on||S.scene==='payday'?LABEL[S.app]||S.app:'';
 $('#when').disabled=!on;$('#theme').innerHTML=ic(dark()?'sun':'moon',15);$('#gear').innerHTML=ic('settings',15);if(!$('#sums').innerHTML){$('#sums').innerHTML=ic('calculator',15);$('#sums').onclick=()=>calculator()}$('#sums').hidden=!on&&S.scene!=='shop'&&S.scene!=='payday';if($('#sums').hidden&&calc)calculator(false);$('#gear').disabled=!on||!signed();$('#theme').ariaLabel=dark()?'Switch to light':'Switch to dark';
 when();urgent();if(!$('#cal').hidden)calendar(on);pop();
 const pic=SHOP.wallpapers.find(x=>x.id===S.wall)?.image||'';if($('#wall').dataset.pic!==pic){$('#wall').dataset.pic=pic;$('#wall').className=pic?'pic':'';$('#wall').style.backgroundImage=pic?`url("${pic}")`:''}
 $('#task').innerHTML=APPS.filter(([a])=>a==='Boards'?S.month>5:a==='Tools'?toolsOn():a==='Web'?S.month>1||!!S.paid:true).map(([a,i])=>{const n=on&&(a==='Mail'||a==='Chat')?list(a).filter(x=>!S.read.includes(x.id)).length:on&&a==='Web'&&S.app!=='Web'?Math.max(0,fresh2()-(Math.floor(S.stocks.seen/1000)===S.month?S.stocks.seen%1000:0)):0;return`<button data-a="${a}" class="${a.toLowerCase()} ${on&&S.app===a?'on':''}" ${on&&S.app===a?'aria-current="page"':''} ${on&&(signed()||a==='Mail')?'':'disabled'}><span>${ic(i,24)}${n?`<i>${n}</i>`:''}</span>${LABEL[a]||a}</button>`}).join('')}
function win(cls,title,html){calendar();if(cls!=='mail'&&cls!=='query')big=null;if(!S.pop||done(item(S.pop))&&S.pop!==big)S.pop=waitingPop();const same=$('#desk>.win')?.classList.contains(cls);$('#desk').innerHTML=`<section class="win ${cls} ${same?'':'fresh'}"><div class="top"><i></i><i></i><i></i><b>${title}</b></div>${html}</section>`;status()}
function cover(cls,html,go){const c=$('#cover');c.hidden=!html;if(!html)$('#game').dataset.scene=S.scene;c.className=cls||'';c.innerHTML=html||'';$('#desk').inert=$('#task').inert=!!html;const b=c.querySelector('[data-go]');if(b&&go){b.onclick=go;b.focus({preventScroll:true})}}
function toast(icon,name,text,go,stay=5000){const b=document.createElement('button');b.className='toast';b.innerHTML=`${icon}<span><b>${name}</b>${text}</span>`;b.onclick=()=>{b.remove();go?.()};$('#toasts').append(b);while($('#toasts').children.length>(small()?1:3))$('#toasts').firstChild.remove();setTimeout(()=>b.remove(),stay)}
let still=0;                                                     // after the last page of the last report nobody says anything for a while
function arrivals(){if(Date.now()<still)return;                                             // new mail and chats announce themselves
 const l=S.last?[]:M.items.filter(i=>!i.crisis&&here(i)&&!S.known.includes(i.id)).sort((a,b)=>!!b.main-!!a.main).slice(0,2); // two at a time, so an inbox never explodes
 for(const i of M.items)if(i.helps&&S.finished.includes(i.helps)&&S.known.includes(i.id)&&!done(i)&&!S.talk[i.id])S.finished.push(i.id); // you did it yourself
 if(!l.length)return;
 for(const i of l){S.known.push(i.id);S.got[i.id]=`${date(today(),SHORT)}|${time()}`;if(!S.read.includes(i.id)&&S.finished.length&&!(S.scene==='desk'&&S.app===i.app)&&!popup(i))toast(ava(i.from,36),nameOf(i.from),say(i.subject),()=>{if(S.scene==='work'||S.scene==='desk'){clearInterval(tick);S.scene='desk';inbox(i.app,i.id)}})}
 if(S.finished.length)ping();save();status()}

/* ---------- conversations: ready-made replies, and somebody who notices whether you looked first ---------- */
const stepsOf=i=>i.steps||i.talk&&Object.fromEntries(i.talk.map((o,n)=>[n||'start',o.map(x=>({...x,to:n+1<i.talk.length?n+1:'asks'}))]));
function trail(i){                                               // what was said so far, and what you can say next
 const st=stepsOf(i),log=[];let at=st?'start':'asks';
 for(const c of S.talk[i.id]||[]){const[n,looked]=[].concat(c),o=st[at][n];log.push([o.say,[].concat(!looked&&o.blind||o.reply)]);at=o.to??at}
 return{log,opts:st?.[at],end:st?.[at]?null:at}}
function pick(i,n){
 const o=trail(i).opts[n],looked=!!S.looked[i.id],fair=looked||!o.blind;(S.talk[i.id]=S.talk[i.id]||[]).push([n,looked?1:0]);
 effect({...o,trust:fair?o.trust:null});
 if(o.to==='done')S.finished.push(i.id);if(o.days)spend(o.days);o.warn||o.note?buzz():ping();save();arrivals()}
function reply(i,n,log,next){                                    // your line appears, they type, they answer
 if(calm){pick(i,n);return next()}
 const box=$(log);box.querySelector('.replies')?.remove();box.insertAdjacentHTML('beforeend',line('me',trail(i).opts[n].say)+`<p class="typing">${nameOf(i.from).split(' ')[0]} is typing<i></i><i></i><i></i></p>`);box.scrollTop=1e6;
 setTimeout(()=>{if($(log)===box&&box.querySelector('.typing')){pick(i,n);next()}},1100)}
const looking=sql=>M.items.forEach(i=>{if(i.check&&S.known.includes(i.id)&&!done(i)&&RegExp(`\\b(v_)?${i.check.look}\\b`,'i').test(sql))S.looked[i.id]=1});

/* The chat that pops up over your work, so you can answer and query at the same time. On a phone it is a normal notification. */
let big=null;                                                    // the pop-up that is open beside a mail
const waitingPop=()=>M.items.find(i=>i.pop&&S.known.includes(i.id)&&!done(i)&&!late(i)&&!S.read.includes(i.id))?.id??null; // one at a time: the next one waits
const popup=i=>{if(!i.pop)return false;if(i.helps&&(!S.pop||!S.talk[S.pop]))S.pop=big=i.id;if(!S.pop||done(item(S.pop)))S.pop=i.id;return S.pop===i.id&&!small()};
function pop(){
 const i=S.pop&&item(S.pop),el=$('#pop'),show=i&&Date.now()>=still&&!small()&&!S.last&&!S.urgent&&(S.scene==='work'||S.scene==='desk'&&S.app!=='Chat')&&$('#cover').hidden&&S.open!==i.id;
 el.hidden=!show;if(!show){el.dataset.key='';return}
 el.style.right=$('.brief')?$('#game').getBoundingClientRect().right-$('.brief').getBoundingClientRect().left+16+'px':'';
 const mini=S.scene==='desk'&&big!==i.id&&!done(i);       // beside a mail it stays small until you open it
 const key=[i.id,(S.talk[i.id]||[]).length,done(i),mini].join();if(el.dataset.key===key)return;const first=!(el.dataset.key||'').startsWith(i.id);
 if(!mini&&!S.read.includes(i.id)){S.read.push(i.id);save();return status()}el.dataset.key=key;el.classList.toggle('mini',mini);
 const{html}=talkHtml(i);el.className=(first?'fresh ':'')+(mini?'mini':'');
 if(mini){el.innerHTML=`<button id="popup">${ava(i.from,34)}<span><b>${nameOf(i.from)}</b><small>${say(bodyOf(i)[0])}</small></span></button>`;$('#popup').onclick=()=>{big=i.id;pop()};return}
 el.innerHTML=`<header>${ava(i.from,30)}<b>${nameOf(i.from)}</b><button id="popx" aria-label="Close. The chat stays in Chat">${ic('x',16)}</button></header><div id="poplog" tabindex="0">${html}</div>`;$('#poplog').scrollTop=1e6;
 $('#popx').onclick=()=>{big=null;S.pop=done(i)?waitingPop():null;save();pop()};
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>reply(i,+b.dataset.t,'#poplog',()=>S.scene==='desk'&&S.app==='Mail'&&S.open?inbox('Mail',S.open):status()));
 const f=el.querySelector('#file');if(f)f.onclick=()=>{S.pop=null;clearInterval(tick);work(i)}}

/* ---------- urgent cases: a real clock, and Dexter behind you ---------- */
const hurry=i=>!!i&&S.urgent?.id===i.id,solved=()=>M.items.filter(i=>i.minutes&&!i.crisis&&done(i)&&!S.taken.includes(i.id)).length;
function urgent(){                                               // shows the clock in the top bar and beside the case
 const u=S.urgent,b=$('#urgent'),t=u&&hm(u.left);b.hidden=!u||!['desk','work'].includes(S.scene);if(!u)return;
 b.innerHTML=`${ic('phone',13)}<span>${nameOf(item(u.id).from).split(' ')[0]}</span><b>${t}</b>`;b.classList.toggle('hot',u.left<=300);if($('#uclock'))$('#uclock').textContent=t}
$('#urgent').onclick=()=>{clearInterval(tick);cover();work(item(S.urgent.id))};
setInterval(()=>{const u=S.urgent;if(!M||!u||document.hidden||!['desk','work'].includes(S.scene))return;
 u.left--;if(u.left%5===0)save();urgent();
 const text=t=>toast(ava('dexter',36),'Dexter Lindgren',t.replace('{who}',nameOf(item(u.id).from).split(' ')[0]),offer,20000);
 if(u.left===300){ping();text(M.urgent.five)}if(u.left===60){buzz();text(M.urgent.one)}if(u.left<=0)takeOver(true)},1000);
function offer(){if(!S.urgent)return;cover('ask',`<div class="card small">${ava('dexter',84)}<h2>Shall Dexter take it?</h2><p class="quote">"${M.urgent.offer}"</p><div class="acts"><button class="alt" id="yes">Yes please</button><button id="no">I've got this</button></div></div>`);$('#yes').onclick=()=>takeOver(false);$('#no').onclick=()=>cover();$('#no').focus()}
function takeOver(out){
 const i=item(S.urgent.id);S.urgent=null;S.taken.push(i.id);S.finished.push(i.id);trust({dexter:out?-3:-1});if(out){S.notes.push(`Ran out of time on an urgent case. Dexter had to finish it.`);buzz()}else ping();
 clearInterval(tick);$('#toasts').innerHTML='';inbox(i.app,i.id);urgent();
 cover('ask',`<div class="card small">${ava('dexter',84)}<h2>Dexter has answered ${nameOf(i.from).split(' ')[0]}</h2><p class="quote">"${out?M.urgent.out:M.urgent.early}"</p><button data-go>${out?'Sorry. Thank you.':'Thank you'}</button></div>`,()=>cover())}

/* ---------- time ---------- */
function spend(n){S.used+=n;save();status();bell2();const w=$('#when');w.classList.remove('moved');void w.offsetWidth;w.classList.add('moved')}
function lastDay(){                                              // 30 September: favours expire and the phone rings
 const open=M.items.filter(i=>i.main&&!i.crisis&&!done(i)&&met(i.if));
 if(open.length){S.warnings.push(M.name+': your own tasks were not finished');S.finished.push(...open.map(i=>i.id))}
 S.late.push(...M.items.filter(i=>!i.main&&!done(i)&&(here(i)||S.read.includes(i.id))).map(i=>i.id));
 S.last=true;S.open=S.pop=S.urgent=null;go('call',open.length?'The month is over and there is still work open. Dexter finishes it for you, and HR sends you a written warning. Three of those and you are out.':'')}

/* ---------- mail and chat ---------- */
const empty=(app,l)=>{const n=l.filter(i=>!S.read.includes(i.id)).length;return`<div class="empty">${ic(app==='Chat'?'message-square':'mail',34)}<p>${n?`You have ${plural(n,'unread message')}.`:!l.length&&!S.facts?'Fetching your mail...':'Nothing new. Pick a message to read it again.'}</p></div>`};
let answered=null;                                               // the mail you have just answered: show the answer, not the top
function inbox(app,id){
 if(timeUp()&&!S.last)return lastDay();
 S.scene='desk';S.app=app;cover();$('#toasts').innerHTML='';arrivals();const l=list(app);let on=l.find(i=>i.id===id);const reading=!!on||!small();
 if(!on&&!small())on=l.find(i=>i.id===S.open&&S.read.includes(i.id));
 if(on){if(!S.read.includes(on.id)){S.read.push(on.id);if(M.items.some(i=>i.helps===on.id))setTimeout(()=>S.scene==='desk'&&S.open===on.id&&arrivals(),calm?0:2200)}S.open=on.id}save();
 const row=i=>{const n=!S.read.includes(i.id),[d]=(S.got[i.id]||date(M.payday,SHORT)+'|').split('|');return`<button data-i="${i.id}" class="${i===on?'on':''} ${n?'new':''}" ${i===on?'aria-current="true"':''}>${ava(i.from,38)}<span><span class="l1"><b>${nameOf(i.from)}</b><time>${d}</time></span><span class="l2">${say(i.subject)}</span><span class="l3">${S.taken.includes(i.id)?`<em class="x">${helper(i)} did this one</em>`:done(i)?`<em>${ic('check',13)}Done</em>`:late(i)?'<em class="x">Expired</em>':say(bodyOf(i)[0]).replace(/<[^>]+>/g,'')}</span></span></button>`};
 const todo=l.filter(i=>!done(i)&&!late(i)),rest=l.filter(i=>done(i)||late(i));
 const nav=`<nav aria-label="${app}"><h2>${app==='Mail'?'Inbox':'Chats'}</h2>${todo.map(row).join('')}${rest.length?`<h3>Handled</h3>${rest.map(row).join('')}`:''}${l.length?'':'<p class="none">Nobody has written to you here yet.</p>'}${mainDone()&&!S.last?`<button id="skip">${ic('calendar')}<span><b>Go to ${payday()}</b>Your own work is done. Favours are optional.</span></button>`:''}</nav>`;
 win(app.toLowerCase(),app,`<div class="two ${reading?'reading':''}">${nav}<article tabindex="0">${on?(app==='Chat'?chat(on):letter(on)):empty(app,l)}</article></div>`);
 $$('nav [data-i]').forEach(b=>b.onclick=()=>inbox(app,b.dataset.i));if($('.back'))$('.back').onclick=()=>inbox(app);
 if($('#skip'))$('#skip').onclick=skip;
 const first=$('article .answer');if(first&&answered===on?.id)first.scrollIntoView({block:'start'});answered=null;
 if($('#file'))$('#file').onclick=()=>work(on);if($('#link'))$('#link').onclick=()=>go('hr');if($('#older'))$('#older').onclick=()=>turn(on,1);if($('#newer'))$('#newer').onclick=()=>turn(on,-1);

 const end=()=>{const a=$('#log');if(a)a.scrollTop=1e6};if(on&&(S.talk[on.id]||done(on)))end();
 $$('#log [data-t]').forEach(b=>b.onclick=()=>reply(on,+b.dataset.t,'#log',()=>{inbox(app,on.id);($('#log [data-t]')||$('#file'))?.focus()}));
 $$('[data-c]').forEach(b=>b.onclick=()=>choose(on,+b.dataset.c))}
const back='<button class="back" aria-label="Back to the list">'+ic('arrow-left')+'</button>';
const line=(k,t,at)=>`<div class="msg">${ava(k,36)}<div><b>${k==='me'?esc(S.name):nameOf(k)}</b><time>${at||''}</time><p>${t}</p></div></div>`;
const task=i=>i.game&&!done(i)&&!late(i)?`<button id="file" class="attach">${ic('shopping-bag',20)}<span><b>${i.file}</b>${i.game.type==='count'?`${i.game.n} shelves, two seconds each`:`${i.game.n} parcels, ${i.game.seconds} seconds`}</span>${ic('chevron-right')}</button>`:!i.asks||done(i)||late(i)?'':`<button id="file" class="attach">${ic(i.app==='Mail'?'paperclip':'database',20)}<span><b>${i.file}</b>${i.minutes&&!i.crisis?hurry(i)?'The clock is running':`${i.minutes} minutes. The clock starts when you open it.`:(i.asks[0].kind==='choice'&&!i.free?'A question':plural(i.asks.length,'question'))+(i.python?' for Python':' for the database')}</span>${ic('chevron-right')}</button>`;
/* Your answer to a mail: your results in a real reply, with your own signature. It's sent as soon as the last answer is right, because they have already reacted to it. How it sounds is a choice in Settings. */
const TONES=[['Friendly',"Hi {to},\n\nHere's what I found:\n\n{answers}\n\nLet me know if you need anything else!"],['Short',"Hi {to},\n\n{answers}"],['Formal',"Dear {to},\n\nThank you for your message. Please find the answers below.\n\n{answers}\n\nI hope this helps."]];
const signature=()=>S.sign||`Kind regards,\n${S.name}\n${M.role}, South-East, ${branch()}`,tones=i=>(i.replies||[]).map(t=>['Personal',t]).concat(TONES);
const manner=i=>i.replies?.length?0:S.tone||0;
const mailable=i=>i.app==='Mail'&&i.asks&&!i.crisis&&done(i)&&!S.taken.includes(i.id)&&i.asks.every(a=>S.solved[a.id]);
const written=(i,n)=>say(esc(tones(i)[n][1]).replaceAll('{to}',nameOf(i.from).split(' ')[0]).replace('{answers}',i.asks.map(a=>`- ${esc(a.label||'Answer')}: ${a.kind==='tool'?'it\'s in Tools, try it':a.kind==='view'?`it's called ${a.view}, and you can use it like a table`:a.kind==='alarm'?'set, it checks every morning':a.kind==='result'?'see the attached list':esc(S.typed[a.id]||'')}`).join('\n')))+`\n\n<span class="sig">${esc(signature())}</span>`;
const sentMail=i=>`<section class="answer"><header>${ava('me',32)}<b>You</b><small>to ${nameOf(i.from)}</small></header><p class="mine">${written(i,Math.min(S.sent[i.id]??manner(i),tones(i).length-1))}</p></section>`;
const answer=(k,t)=>`<section class="answer"><header>${ava(k,32)}<b>${nameOf(k)}</b></header><p>${t}</p></section>`;
/* A report with its source and its history. Every page has a button that says "older". */
const report=i=>{const n=Math.min(S.page[i.id]||0,i.pages.length-1),g=i.pages[n],end=n===i.pages.length-1;return`<section class="report"><header><b>${i.report}</b><span>version ${g.v}</span></header><dl><dt>Changed on</dt><dd>${g.on}</dd><dt>Changed by</dt><dd>${esc(g.by)}</dd><dt>Note</dt><dd>${esc(g.note)}</dd></dl><pre>${paint(g.sql)}</pre><footer>${n?'<button class="alt" id="newer">newer</button>':'<span></span>'}<button class="alt" id="older" ${end?'disabled':''}>${end&&i.locked?'older (loading...)':'older'}</button></footer></section>`};
const turn=(i,d)=>{const n=S.page[i.id]=(S.page[i.id]||0)+d;if(n>=i.pages.length-1&&!done(i)){if(i.silent&&!calm){still=Date.now()+12000;$('#toasts').innerHTML='';setTimeout(()=>{arrivals();pop()},12100)}S.finished.push(i.id);effect(i)}save();inbox('Mail',i.id);$('.report').scrollIntoView({block:'start'});($('#older:not([disabled])')||$('#newer'))?.focus({preventScroll:true})};
function letter(i){const[d,t]=(S.got[i.id]||date(M.payday,SHORT)+'|'+hm(due()-19)).split('|');let tail='';
 if(i.choices){const c=S.choice[i.id];tail=c!==undefined?`<section class="answer"><header>${ava('me',32)}<b>You</b>${say(i.choices[c].say)}</header><p>${say(i.choices[c].reply)}</p></section>`:late(i)?'':`<div class="replies">${i.choices.map((c,n)=>`<button data-c="${n}">${say(c.say)}</button>`).join('')}</div>`}
 else if(i.pages)tail=report(i)+(done(i)&&i.done?`<p class="after">${say(i.done)}</p>`:'');
 else if(i.link)tail=done(i)?`<p class="none ok">${ic('check',16)} Your personnel file is complete.</p>`:`<button id="link" class="attach">${ic('id-card',20)}<span><b>${i.link}</b>Opens the HR portal</span>${ic('chevron-right')}</button>`;
 else tail=(i.map?floor():'')+task(i)+(S.taken.includes(i.id)?answer(i.takenBy||'dexter',say(i.taken)):done(i)&&i.done?(mailable(i)?sentMail(i):'')+answer(i.from,say(i.done)):'');
 if(late(i))tail='<p class="none">This one waited too long. Somebody else answered it.</p>';
 return`<div class="letter">${back}<h2>${say(i.subject)}</h2><header>${ava(i.from,44)}<span><b>${nameOf(i.from)}</b><small>${role(i.from)||'South-East, '+branch()} · to ${i.from==='everyone'?'everyone':'you'}</small></span><time>${d}, ${t}</time></header>${bodyOf(i).map((p,n)=>`<${p.startsWith('<q>')?'blockquote':'p'}>${say(n===1&&S.run>1&&i.again||p).replace(/<\/?q>/g,'')}</${p.startsWith('<q>')?'blockquote':'p'}>`).join('')}${tail}</div>`}
function talkHtml(i){                                            // the same conversation, in Chat and in the pop-up
 const[,at]=(S.got[i.id]||'|').split('|'),them=x=>line(i.from,x.map(say).join('</p><p>'),at),me=x=>line('me',x,at),{log,opts}=trail(i);
 const html=them(bodyOf(i))+log.map(([a,b])=>me(say(a))+them(b)).join('')+(done(i)&&i.asks?me(i.asks.map(a=>esc(S.typed[a.id]||'Sent you the answer.')).join('<br>'))+them([i.done]):'')+(done(i)&&i.game&&S.scores[i.id]!==undefined?me(`${S.scores[i.id]} of ${i.game.n}.`)+them([S.scores[i.id]>=i.game.need?i.win:i.lose]):'')+(late(i)?'<p class="none">This one waited too long. Somebody else answered it.</p>':'');
 return{html:html+(done(i)||late(i)?'':opts?`<div class="replies">${opts.map((o,n)=>met(o.if)?`<button data-t="${n}">${say(o.say)}</button>`:'').join('')}</div>`:task(i))}}
const chat=i=>`<div class="talk"><header>${back}${ava(i.from,38)}<span><b>${nameOf(i.from)}</b><small>${role(i.from)}</small></span></header><div id="log" tabindex="0">${talkHtml(i).html}</div></div>`;
function choose(i,n){const c=i.choices[n];
 if(c.danger&&S.sure!==i.id){cover('ask',`<div class="card small">${ic('triangle-alert',30)}<h2>${c.say}?</h2><p>${c.danger}</p><div class="acts"><button data-x="1" class="danger">Send it</button><button data-x="0">Better not</button></div></div>`);$('[data-x="0"]').onclick=()=>cover();$('[data-x="1"]').onclick=()=>{S.sure=i.id;choose(i,n)};$('[data-x="0"]').focus();return}
 S.sure=null;if(c.fired){S.why=c.fired;return go('fired')}
 S.choice[i.id]=n;S.finished.push(i.id);effect(c);spend(c.days||0);good();answered=i.id;inbox('Mail',i.id)}

/* ---------- helping Bram: every parcel to the right truck, against the clock ---------- */
const TRUCKS=['Parcelwing','Quickfold','Bluebarrow','Ironroute'],THINGS=[['a bookcase',23.5],['one single sock',.1],['a kettle',1.8],['11 kilos of porridge',11],['a scented candle',.4],['two monitors',21.2],['a lamp shaped like a goose',3.4],['cat food, not for Pallet',6],['a wall hook',.2],['a very small rug',2.6],['30 litres of floor cleaner',30.5],['a book about pallets',.6],['headphones',.5],['a mixer',7.8]];
const belongs=(p,g)=>p.wet&&g.wet?4:p.kg>20?3:p.express?1:p.kg<1?2:0;
function pack(i){
 const g=i.game;let n=0,good=0,left=g.seconds*10,p,timer,over=false;
 const next=()=>{const[what,kg]=THINGS[Math.random()*THINGS.length|0];p={what,kg,express:Math.random()<.3,wet:g.wet&&Math.random()<.18}};
 const draw=()=>{const b=$('#parcel');b.innerHTML=`<b>${p.kg} kg${p.express?' <em>EXPRESS</em>':''}${p.wet?' <em class="wet">WET BOX</em>':''}</b><span>${p.what}</span>`;$('#count').textContent=`${n} of ${g.n}`};
 next();cover('call',`<div class="card pack"><h2>To which truck?</h2><ol class="rules">${i.rules.map(x=>`<li>${x}</li>`).join('')}</ol><div class="bar"><i id="countdown"></i></div><div id="parcel" aria-live="polite"></div><div class="trucks">${TRUCKS.concat(g.wet?['Keep it here']:[]).map((t,k)=>`<button class="alt" data-k="${k}"><small>${k+1}</small>${t}</button>`).join('')}</div><p id="count"></p></div>`);draw();
 const end=()=>{if(over)return;over=true;clearInterval(timer);removeEventListener('keydown',key);const won=good>=g.need;S.scores[i.id]=good;S.finished.push(i.id);trust(won?i.trust:null);won?chime():buzz();save();
  cover('call',`<div class="card small">${ava(i.from,96)}<h2>${good} of ${g.n}</h2><p class="quote">${say(won?i.win:i.lose)}</p><button data-go>Back to your desk</button></div>`,()=>inbox(i.app,i.id))};
 const send=k=>{if(over)return;const ok=k===belongs(p,g),b=$('#parcel');good+=ok;n++;ok?beep(880,0,.1):(buzz(),left-=20);b.className='';void b.offsetWidth;b.className=ok?'yes':'no';if(n>=g.n)return end();next();draw()};
 const key=e=>{const k=+e.key-1;if(k>=0&&k<=(g.wet?4:3)){e.preventDefault();send(k)}};addEventListener('keydown',key);
 $$('[data-k]').forEach(b=>b.onclick=()=>send(+b.dataset.k));
 timer=setInterval(()=>{if(document.hidden)return;left--;$('#countdown').style.width=Math.max(0,left/g.seconds*10)+'%';if(left<=0)end()},100);window.packing=()=>belongs(p,g)}
const chime=()=>good();

/* ---------- practising for the count: two seconds to look, and the cat is not a box ---------- */
function counting(i){
 const g=i.game;let n=0,good=0,right,timer,over=false;
 const round=()=>{right=5+Math.random()*(5+n)|0;const cats=1+(Math.random()*2|0),spots=Array.from({length:30},(_,k)=>k).sort(()=>Math.random()-.5);
  const what=spots.map((_,k)=>k<right?'box':k<right+cats?'cat':'');const grid=Array(30).fill('');spots.forEach((s,k)=>grid[s]=what[k]);
  cover('call',`<div class="card pack"><h2>How many boxes?</h2><div class="shelf">${grid.map(x=>`<i class="${x}">${x==='cat'?ic('cat',26):x?ic('package',26):''}</i>`).join('')}</div><div class="trucks" hidden></div><p id="count">${n} of ${g.n}</p></div>`);
  window.packing=()=>right;clearTimeout(timer);timer=setTimeout(ask,calm?300:2000)};
 const ask=()=>{const o=[...new Set([right,right+1,right-1,right+cats2()])].slice(0,4).sort((a,b)=>a-b);$('.shelf').classList.add('dark');const t=$('.trucks');t.hidden=false;t.innerHTML=o.map(v=>`<button class="alt" data-k="${v}">${v}</button>`).join('');$$('[data-k]').forEach(b=>b.onclick=()=>{if(over)return;const ok=+b.dataset.k===right;good+=ok;n++;ok?beep(880,0,.1):buzz();n>=g.n?end():round()})};
 const cats2=()=>2,end=()=>{over=true;clearTimeout(timer);const won=good>=g.need;S.scores[i.id]=good;S.finished.push(i.id);trust(won?i.trust:null);won?chime():buzz();save();
  cover('call',`<div class="card small">${ava(i.from,96)}<h2>${good} of ${g.n}</h2><p class="quote">${say(won?i.win:i.lose)}</p><button data-go>Back to your desk</button></div>`,()=>inbox(i.app,i.id))};
 round()}

/* ---------- Tools: a query with a field for every :name in it ---------- */
const toolsOn=()=>S.flags.includes('tools')||S.month>2;
const blanks=sql=>[...new Set([...sql.replace(/--[^\n]*/g,' ').replace(/'(?:[^']|'')*'/g,"''").matchAll(/(?<![:\w]):([A-Za-z_]\w*)/g)].map(m=>m[1]))];
const worth=v=>{const t=String(v??'').trim();return t===''?null:/^-?\d+(?:[.,]\d+)?$/.test(t)?Number(t.replace(',','.')):t};
const filled=(names,from=S.inputs)=>JSON.stringify(Object.fromEntries(names.map(n=>[n,worth(from[n])])));
const label=(n,look)=>look?.labels?.[n]||n.replaceAll('_',' '),ordered=(names,look)=>[...(look?.order||[]).filter(n=>names.includes(n)),...names.filter(n=>!look?.order?.includes(n))];
const fields=(names,look)=>ordered(names,look).map(n=>`<label><span>${esc(label(n,look))}</span><input data-in="${esc(n)}" placeholder="${esc(look?.examples?.[n]||'')}" value="${esc(S.inputs[n]??'')}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`).join('');
const watch=el=>el.querySelectorAll('[data-in]').forEach(x=>x.oninput=()=>{S.inputs[x.dataset.in]=x.value;save()});
const cell=c=>c===null?'NULL':esc(c);
const table=r=>`<table><thead><tr><th></th>${r.columns.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.rows.map((w,n)=>`<tr><td>${n+1}</td>${w.map(c=>`<td class="${typeof c==='number'?'num':c===null?'null':''}">${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/* What the form shows: which columns, what they're called, which one is big, and what it says if there's nothing. */
const pretty=n=>n.replaceAll('_',' ');
function shown(r,look){const cols=r.columns.map((n,k)=>({n,k,label:look?.cols?.[n]?.label||pretty(n)})).filter(c=>!look?.cols?.[c.n]?.off);return{cols,big:cols.find(c=>c.n===look?.big)||cols[0]}}
function verdict(r,look){
 if(r.error)return`<p class="err"><b>Error.</b> ${esc(r.error)}</p>`;if(!r.rows?.length)return look?.none?`<div class="verdict"><b>${esc(look.none)}</b></div>`:'<p class="none">Nothing found. Is everything filled in the way it is in the mail?</p>';
 const{cols,big}=shown(r,look);if(r.rows.length>1)return table({columns:cols.map(c=>c.label),rows:r.rows.map(w=>cols.map(c=>w[c.k]))});
 return`<div class="verdict"><b>${cell(r.rows[0][big.k])}</b><dl>${cols.filter(c=>c!==big).map(c=>`<dt>${esc(c.label)}</dt><dd>${r.rows[0][c.k]===null?'-':esc(r.rows[0][c.k])}</dd>`).join('')}</dl></div>`}
/* The form builder: what you fill in, what it shows, and a colour. The query itself stays as it is. */
function designer(el,sql,look,change){
 el.innerHTML='<h3>What you fill in</h3><div class="ins"></div><h3>What it shows</h3><div class="outs"><p class="none">Looking at your query...</p></div><label class="nothing"><span>If nothing is found, it says</span><input data-none maxlength="60" placeholder="Nothing found"></label><div class="tones inks"></div>';
 const none=el.querySelector('[data-none]');none.value=look.none||'';none.oninput=()=>{look.none=none.value.trim();change()};
 const inks=()=>{const box=el.querySelector('.inks');box.innerHTML=['Red','Blue','Green'].map((c,k)=>`<button type="button" class="chip ink${k} ${k===look.ink?'on':''}" data-ink="${k}">${c}</button>`).join('');box.querySelectorAll('button').forEach(b=>b.onclick=()=>{look.ink=+b.dataset.ink;inks();change()})};
 const ins=()=>{const names=ordered(blanks(sql()),look),box=el.querySelector('.ins');
  box.innerHTML=names.map((n,k)=>`<div class="field"><code>:${esc(n)}</code><input data-l="${esc(n)}" aria-label="Label for ${esc(n)}" placeholder="${esc(pretty(n))}" maxlength="30" value="${esc(look.labels[n]||'')}"><input data-e="${esc(n)}" aria-label="Example for ${esc(n)}" placeholder="Example" maxlength="30" value="${esc(look.examples[n]||'')}"><button type="button" class="tool" data-up="${k}" ${k?'':'disabled'}>Move up</button></div>`).join('')||'<p class="none">No fields yet.</p>';
  box.querySelectorAll('[data-l]').forEach(x=>x.oninput=()=>{look.labels[x.dataset.l]=x.value.trim();change()});box.querySelectorAll('[data-e]').forEach(x=>x.oninput=()=>{look.examples[x.dataset.e]=x.value.trim();change()});
  box.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const k=+b.dataset.up,o=[...names];[o[k-1],o[k]]=[o[k],o[k-1]];look.order=o;ins();change()})};
 let turn=0;const outs=async()=>{const mine=++turn,box=el.querySelector('.outs');let r;try{r=await ask(S.last?2:1,sql(),filled(blanks(sql())))}catch(e){r={error:e.message}}if(mine!==turn||!el.isConnected)return;
  if(r.error||!r.columns?.length){box.innerHTML=`<p class="none">The query has to work first. ${esc(r.error||'')}</p>`;return}
  const names=[...new Set(r.columns)],draw=()=>{const{cols,big}=shown({columns:names},look);
   box.innerHTML=names.map(n=>{const c=look.cols[n]||{},now=c.off?'off':n===big?.n?'big':'line';return`<div class="field shows"><code>${esc(n)}</code><input data-c="${esc(n)}" aria-label="Name for ${esc(n)}" placeholder="${esc(pretty(n))}" maxlength="30" value="${esc(c.label||'')}"><span class="seg">${[['big','Big'],['line','Small'],['off','Hide']].map(([k,t])=>`<button type="button" data-as="${k}" data-n="${esc(n)}" aria-pressed="${now===k}" ${k==='off'&&!c.off&&cols.length<2?'disabled':''}>${t}</button>`).join('')}</span></div>`}).join('');
   box.querySelectorAll('[data-c]').forEach(x=>x.oninput=()=>{(look.cols[x.dataset.c]??={}).label=x.value.trim();change()});
   box.querySelectorAll('[data-as]').forEach(b=>b.onclick=()=>{const n=b.dataset.n,c=look.cols[n]??={},as=b.dataset.as;c.off=as==='off';if(as==='big')look.big=n;else if(big?.n===n)look.big=names.find(x=>x!==n&&!look.cols[x]?.off);draw();change()})};draw()};
 ins();outs();inks();return{ins,outs}}
const lookOf=t=>({labels:{...t?.look?.labels},examples:{...t?.look?.examples},order:[...t?.look?.order||[]],ink:t?.look?.ink||0,none:t?.look?.none||'',big:t?.look?.big,cols:structuredClone(t?.look?.cols||{})});
const drafts={};                                                 // a form that you're still working on, while you go back to the query
/* Order number, product and quantity, taken out of a mail. Only for fields that sound like it. */
function fromMail(i,names){const t=say([i.subject,...bodyOf(i),i.brief||''].join(' ')),o=/SO-\d+/.exec(t)?.[0],s=/\b[A-Z]{3}-[A-Z]{3}-\d{5}\b/.exec(t)?.[0],q=/\b(\d+) x\b/i.exec(t)?.[1];
 return Object.fromEntries(names.map(n=>[n,/order/i.test(n)?o:/sku|item|product/i.test(n)?s:/qu?a?n?ti?t?y|pieces|amount|number/i.test(n)?q:null]).filter(([,v])=>v))}
/* The form of one tool. It works the same in Tools and beside a case. */
function form(t,el,i,got){
 const names=blanks(t.sql),found=i&&names.length?fromMail(i,names):{},some=Object.keys(found).length;
 el.innerHTML=`<form class="toolform ink${t.look?.ink||0}">${fields(names,t.look)}<div class="acts start"><button>${ic('play',15)}Check</button>${some?`<button type="button" class="alt" data-fill>${ic('mail',15)}Fill in from the mail</button>`:''}</div></form><div class="out2 ink${t.look?.ink||0}" aria-live="polite"></div>`;watch(el);
 const out=el.querySelector('.out2'),f=el.querySelector('form'),b=f.querySelector('button');
 if(some)el.querySelector('[data-fill]').onclick=()=>{Object.assign(S.inputs,found);save();el.querySelectorAll('[data-in]').forEach(x=>x.value=S.inputs[x.dataset.in]??'')};
 f.onsubmit=async e=>{e.preventDefault();b.disabled=true;let r;try{r=await ask(S.last?2:1,t.sql,filled(names))}catch(x){r={error:x.message}}if(!out.isConnected)return;b.disabled=false;S.uses++;save();out.innerHTML=verdict(r,t.look);if(!r.error)got?.({...r,sql:t.sql})}}
/* Ctrl or Cmd with / turns lines into a comment, and back. On an AZERTY keyboard that key is a colon without Shift, so that works too. */
function commenting(ta,mark){ta.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey)||e.altKey||!['/',':'].includes(e.key)||ta.readOnly)return;e.preventDefault();
 const v=ta.value,a=ta.selectionStart,b=ta.selectionEnd,from=v.lastIndexOf('\n',a-1)+1,last=b>a&&v[b-1]==='\n'?b-1:b,end=v.indexOf('\n',last)<0?v.length:v.indexOf('\n',last),old=v.slice(from,end).split('\n'),full=old.filter(l=>l.trim()),off=full.length&&full.every(l=>l.trimStart().startsWith(mark));
 const depth=full.length?Math.min(...full.map(l=>l.search(/\S/))):old[0].length,lines=old.map(l=>off?l.replace(RegExp(`^(\\s*)${mark} ?`),'$1'):l.trim()||old.length===1?l.slice(0,depth)+mark+' '+l.slice(depth):l),t=lines.join('\n');
 ta.setSelectionRange(from,end);if(t?!document.execCommand('insertText',false,t):!document.execCommand('delete')){ta.setRangeText(t,from,end,'end');ta.dispatchEvent(new Event('input'))}
 if(a===b){const at=a-from,p=from+(at<depth&&old[0].trim()?at:Math.max(off?Math.min(at,depth):0,at+lines[0].length-old[0].length));ta.setSelectionRange(p,p)}else ta.setSelectionRange(from,from+t.length)})}
/* Tab indents, Shift+Tab goes back, and with more lines selected they all move. Esc first, and Tab leaves the editor as usual. */
function tabbing(ta,step){let free=false;ta.addEventListener('blur',()=>free=false);ta.addEventListener('keydown',e=>{
 if(e.key==='Escape'){free=true;return}if(e.key!=='Tab'){if(e.key!=='Shift')free=false;return}if(free||ta.readOnly||e.ctrlKey||e.altKey||e.metaKey)return;e.preventDefault();
 const v=ta.value,a=ta.selectionStart,b=ta.selectionEnd,put=t=>{if(!document.execCommand('insertText',false,t)){ta.setRangeText(t,ta.selectionStart,ta.selectionEnd,'end');ta.dispatchEvent(new Event('input'))}}; // execCommand keeps Ctrl+Z working
 if(!e.shiftKey&&!v.slice(a,b).includes('\n')){const col=a-v.lastIndexOf('\n',a-1)-1;return put(' '.repeat(step-col%step))}
 const from=v.lastIndexOf('\n',a-1)+1,last=b>a&&v[b-1]==='\n'?b-1:b,end=v.indexOf('\n',last)<0?v.length:v.indexOf('\n',last),old=v.slice(from,end).split('\n'),lines=old.map(l=>e.shiftKey?l.replace(new RegExp(`^(\\t| {1,${step}})`),''):l?' '.repeat(step)+l:l),t=lines.join('\n');
 if(t===old.join('\n'))return;ta.setSelectionRange(from,end);if(t)put(t);else{ta.setRangeText('');ta.dispatchEvent(new Event('input'))}
 if(a===b){const p=Math.max(from,a+lines[0].length-old[0].length);ta.setSelectionRange(p,p)}else ta.setSelectionRange(from,from+t.length)})}
/* Order numbers, products, shelves and lots can be copied with one click, wherever somebody writes them. */
const CODE=/\bSO-\d+\b|\b[A-Z]{3}-[A-Z]{3}-\d{5}\b|\b\d{3}-\d{2}-\d{4}\b|\bL\d{6}\b/g,WRITTEN='.letter>h2,.letter>p,.letter>blockquote,.talk,#log,.brief,#pop';
const copies=()=>$$(WRITTEN).forEach(el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),found=[];while(w.nextNode()){const n=w.currentNode;if(n.data.search(CODE)>=0&&!n.parentElement.closest('button,code,pre,textarea,.toolpage'))found.push(n)}
 for(const n of found){const f=document.createDocumentFragment();let at=0;for(const m of n.data.matchAll(CODE)){const b=document.createElement('button');b.type='button';b.className='copy';b.title='Copy';b.setAttribute('aria-label',`Copy ${m[0]}`);b.textContent=m[0];f.append(n.data.slice(at,m.index),b);at=m.index+m[0].length}f.append(n.data.slice(at));n.replaceWith(f)}});
new MutationObserver(copies).observe(document.body,{childList:true,subtree:true});
document.addEventListener('mousedown',e=>{if(e.target.closest?.('.copy'))e.preventDefault()});                  // the cursor stays where it was
document.addEventListener('click',async e=>{const b=e.target.closest?.('.copy');if(!b)return;e.preventDefault();e.stopPropagation();const t=b.textContent;let ok=true;
 try{await navigator.clipboard.writeText(t)}catch{const old=document.activeElement,x=document.createElement('textarea');x.value=t;x.style.cssText='position:fixed;opacity:0';document.body.append(x);x.select();ok=document.execCommand('copy');x.remove();old?.focus?.({preventScroll:true})}
 if(!ok)return getSelection().selectAllChildren(b);b.classList.add('copied');setTimeout(()=>b.classList.remove('copied'),1100)},true);
/* Views: a query that everybody can use as if it were a table. */
const viewName=t=>'v_'+t.trim().toLowerCase().replace(/^v_/,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,30);
const taken=n=>/^v_(transactions|stock|order_lines)$/.test(n);
async function keepView(name,sql,snap,columns){
 if(blanks(sql).length)return'A view has no fields. Write the values into the query, or save it as a form.';if(taken(name))return'There is already a view with that name, and everybody uses it.';
 const list=S.myviews.filter(v=>v.name!==name).concat({name,sql,columns});await open(snap);const wrong=await lend(snap,list);if(wrong[name]){await lend(snap);return wrong[name]}S.myviews=list;save();return''}
/* The portal: the same form, but for customers. Who is logged in decides what :me is, and nobody can type that. */
const CLIENTS=['Casa Morrow','Oat and Anchor','Verdel Cleaning','Luma Nord'];
function portal(){
 toolbox(null,false,'portal');const t=S.tools.find(x=>x.id===S.portal),el=$('#portal');if(!t||!el)return;
 const visits=S.flags.includes('selfrefund')?S.month*331+S.used*17:(S.month-9)*214+S.used*9;let me=1;
 const draw=()=>{const names=blanks(t.sql).filter(n=>n!=='me');el.innerHTML=`<div class="site"><div class="bar"><i></i><i></i><i></i><span>${ic('lock',12)} my.south-east.example.com</span></div><div class="hello">${logo}<div><b>Hello, ${CLIENTS[me-1]}!</b><span>What would you like to know?</span></div><select aria-label="Logged in as">${CLIENTS.map((c,k)=>`<option value="${k+1}" ${k+1===me?'selected':''}>${c}</option>`).join('')}</select></div><form class="toolform ink1">${fields(names,t.look)}<button>Look it up</button></form><div class="out2 ink1" aria-live="polite"></div></div><p class="none">${plural(visits,'visit')} this month. None of them called you.</p>`;watch(el);
  el.querySelector('select').onchange=e=>{me=+e.target.value;draw()};el.querySelector('form').onsubmit=async e=>{e.preventDefault();const out=el.querySelector('.out2');let r;try{r=await ask(1,t.sql,filled([...names,'me'],{...S.inputs,me}))}catch(x){r={error:x.message}}if(out.isConnected)out.innerHTML=verdict(r,t.look)}};draw()}
/* Alarms: queries that watch by themselves. No lines means that all is well. They go round at the start of every month. */
const ringing=async a=>{let r;try{r=await ask(1,a.sql)}catch(e){r={error:e.message}}a.rows=r.error?-1:r.rows.length;return r};
async function rounds(){if(!S.alarms.length)return;for(const a of S.alarms)await ringing(a);save();const bad=S.alarms.filter(a=>a.rows);
 toast(ic('bell',22),bad.length?`Alarm: ${esc(bad[0].name)}`:'Your alarms are quiet',bad.length?bad[0].rows<0?'It needs a new query.':`${plural(bad[0].rows,'line')}. Have a look in Tools.`:`${plural(S.alarms.length,'alarm')} checked this morning.`,()=>{if(['desk','work'].includes(S.scene))alarm((bad[0]||S.alarms[0]).id)})}
async function alarm(id){
 toolbox(null,false,id);const a=S.alarms.find(x=>x.id===id),el=$('#alarm'),r=await ringing(a);save();if(!el.isConnected)return;const b=$(`[data-alarm="${id}"]`);b.querySelector('.dot').classList.toggle('rings',!!a.rows);b.querySelector('.l3').textContent=a.rows?'Ringing':'Quiet';
 el.innerHTML=r.error?`<p class="err"><b>Error.</b> ${esc(r.error)}</p>`:r.rows.length?`<div class="verdict rings"><b>It's ringing: ${plural(r.rows.length,'line')}</b></div><div class="res">${table(r)}</div>`:'<div class="verdict"><b>Quiet</b><p>Nothing found. That\'s good news.</p></div>'}
const keep=(name,sql,id,look)=>{const t=S.tools.find(x=>id?x.id===id:x.name===name);if(t)Object.assign(t,{name,sql,...look&&{look}});else S.tools.push({id:id||'t'+Date.now().toString(36),name,sql,look:look||{}});save();return t||S.tools.at(-1)};
function toolbox(id,edit,watching){
 clearInterval(tick);S.scene='desk';S.app='Tools';save();cover();
 const t=id==='new'?{id:'new',name:'',sql:'SELECT *\nFROM v_order_lines\nWHERE order_number = :order_number;'}:S.tools.find(x=>x.id===id)||(watching||small()&&!id?null:S.tools[0]),bell=S.alarms.find(x=>x.id===watching),view=S.myviews.find(x=>x.name===watching),on=t&&(edit||id==='new'),others=S.flags.includes('sharedtool')?(S.month-2)*17+S.used:0;
 win('tools','Tools',`<div class="two ${bell||t&&(id||!small())?'reading':view||watching==='portal'?'reading':''}"><nav aria-label="Tools"><h2>Tools</h2>${S.tools.map(x=>`<button data-tool="${x.id}" class="${x===t?'on':''}">${ic('wrench',18)}<span><span class="l2">${esc(x.name)}</span><span class="l3">${ordered(blanks(x.sql),x.look).map(n=>esc(label(n,x.look))).join(', ')||'no fields'}</span></span></button>`).join('')}<button id="newtool">${ic('plus',18)}<span>New tool</span></button>${S.portal?`<h3>For customers</h3><button data-portal class="${watching==='portal'?'on':''}">${ic('globe',18)}<span><span class="l2">Customer portal</span><span class="l3">Your form, on the internet</span></span></button>`:''}${S.myviews.length?`<h3>Your views</h3>${S.myviews.map(v=>`<button data-view="${v.name}" class="${v===view?'on':''}">${ic('table-2',18)}<span><span class="l2">${v.name}</span><span class="l3">${esc((v.columns||[]).join(', '))}</span></span></button>`).join('')}`:''}${S.alarms.length?`<h3>Alarms</h3>${S.alarms.map(x=>`<button data-alarm="${x.id}" class="${x===bell?'on':''}"><span class="dot ${x.rows?'rings':''}"></span><span><span class="l2">${esc(x.name)}</span><span class="l3">${x.rows===undefined?'Checks every morning':x.rows?'Ringing':'Quiet'}</span></span></button>`).join('')}`:''}</nav><article tabindex="0">${watching==='portal'?`<div class="letter toolpage">${back}<h2>Customer portal</h2><div id="portal"></div></div>`:view?`<div class="letter toolpage">${back}<h2>${view.name}</h2><p class="none">You can use it in every query, like a table: SELECT * FROM ${view.name}</p><pre class="sqlview">${paint(view.sql)}</pre><div class="acts start"><button class="alt" id="openview">Open it in the editor</button><button class="alt" id="dropview">Delete</button></div></div>`:bell?`<div class="letter toolpage">${back}<h2>${esc(bell.name)}</h2><p class="none">Checks every morning. It only makes a sound if it finds something.</p><div id="alarm"><p class="none">Checking...</p></div><pre class="sqlview">${paint(bell.sql)}</pre></div>`:t?`<div class="letter toolpage">${back}${on?`<label class="toolname"><span>Name</span><input id="toolname" maxlength="60" placeholder="What does it tell you?" value="${esc(t.name)}"></label>
  <div class="ed"><div id="nums" aria-hidden="true"></div><div class="code"><pre id="hl" aria-hidden="true"></pre><textarea id="toolsql" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="SQL of this tool"></textarea></div></div><p class="none">Write a name with a colon where a value has to go, like :sku. Every name becomes a field.</p><div id="design"></div>`:`<h2>${esc(t.name)}</h2><p class="none">${S.uses?`Used ${plural(S.uses,'time')} by you${others?`, and ${plural(others,'time')} by the others`:''}.`:'Not used yet.'}</p>`}
  <div id="try"></div><div class="acts start toolacts">${on?`<button id="keeptool">${ic('bookmark',15)}Save</button><button class="alt" id="stoptool">Cancel</button>`:`<button class="alt" id="edittool">Change it</button><button class="alt" id="droptool">Delete</button>`}</div></div>`:`<div class="empty">${ic('wrench',34)}<p>Everything that you write more than twice belongs here.</p></div>`}</article></div>`);
 $$('[data-tool]').forEach(b=>b.onclick=()=>toolbox(b.dataset.tool));$('#newtool').onclick=()=>toolbox('new');$$('[data-alarm]').forEach(b=>b.onclick=()=>alarm(b.dataset.alarm));$$('[data-view]').forEach(b=>b.onclick=()=>toolbox(null,false,b.dataset.view));if($('[data-portal]'))$('[data-portal]').onclick=portal;
 if(view){$('#openview').onclick=()=>{S.sql.free=view.sql;save();work()};$('#dropview').onclick=e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Really delete it?';return}S.myviews=S.myviews.filter(v=>v!==view);save();toolbox()}}if($('.back'))$('.back').onclick=()=>toolbox();if(!t)return;
 if(!on){form(t,$('#try'));$('#edittool').onclick=()=>toolbox(t.id,true);$('#droptool').onclick=e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Really delete it?';return}S.tools=S.tools.filter(x=>x!==t);save();toolbox()};return}
 const look=lookOf(t);
 const preview=()=>form({get sql(){return ta.value},look},$('#try'));
 const ta=$('#toolsql'),hl=$('#hl'),nums=$('#nums');let last=null,plan,wait;const draw=()=>{hl.innerHTML=paint(ta.value);nums.textContent=ta.value.split('\n').map((_,n)=>n+1).join('\n');const now=blanks(ta.value).join();if(!plan){last=now;plan=designer($('#design'),()=>ta.value,look,preview);preview();return}if(now!==last){last=now;plan.ins();preview()}clearTimeout(wait);wait=setTimeout(()=>ta.isConnected&&plan.outs(),500)};
 ta.value=t.sql;tabbing(ta,2);commenting(ta,'--');ta.oninput=draw;ta.onscroll=()=>{hl.scrollTop=nums.scrollTop=ta.scrollTop;hl.scrollLeft=ta.scrollLeft};draw();
 $('#keeptool').onclick=()=>{const n=$('#toolname').value.trim();if(!n)return $('#toolname').focus();const k=keep(n,ta.value,t.id==='new'?null:t.id,look);good();toolbox(k.id)};$('#stoptool').onclick=()=>toolbox(t.id==='new'?undefined:t.id)}

/* ---------- the query editor ---------- */
const WORDS=/(--[^\n]*)|(&#39;.*?&#39;)|(?<![:\w])(:[a-zA-Z_]\w*)|\b(\d+(?:\.\d+)?)\b(?!;)|\b(select|from|where|join|left|on|as|and|or|not|in|is|null|group|by|order|limit|having|case|when|then|else|end|like|desc|between|over|partition|update|set|using|union|all|exists|distinct|with)\b|\b(count|sum|avg|min|max|round|date|coalesce|strftime|length|upper|lower)\b(?=\()/gi;
const paint=s=>esc(s).replace(WORDS,(m,c,q,v,n,k,f)=>c?`<u class="c">${m}</u>`:q?`<u class="s">${m}</u>`:v?`<u class="v">${m}</u>`:n?`<u class="n">${m}</u>`:k?`<u class="k">${m}</u>`:`<u class="f">${m}</u>`)+'\n';
const PY=/(#[^\n]*)|(&#39;.*?&#39;|&#34;.*?&#34;)|\b(\d+(?:\.\d+)?)\b(?!;)|\b(for|in|if|elif|else|def|return|import|from|as|and|or|not|is|None|True|False|while|with|try|except|lambda|break|continue|pass)\b|\b(print|len|sum|sorted|int|str|float|ask|split|range|max|min|set|list|dict|round|append|count|replace|strip|datetime|strptime)\b(?=\()/g;
const paintPy=s=>s.split('\n').map(l=>{const k=l.search(/#(?=[^'"]*$)/),a=k<0?l:l.slice(0,k);return esc(a).replace(PY,(m,c,q,n,w,f)=>q?`<u class="s">${m}</u>`:n?`<u class="n">${m}</u>`:w?`<u class="k">${m}</u>`:f?`<u class="f">${m}</u>`:m)+(k<0?'':`<u class="c">${esc(l.slice(k))}</u>`)}).join('\n')+'\n';
/* The floor from above: racks per aisle, two aisles that face each other share a corridor, and the tunnels run through all of them. */
function floor(walk,tunnels=[1,25]){
 const X=b=>46+b*12,Y=a=>26+Math.floor((a-1)/2)*45+(a%2?0:31),C=a=>26+Math.floor((a-1)/2)*45+20,n=12,bins=50,top=16,low=Y(n)+14,at=(a,b)=>[X(b),C(a)+(a%2?-3:3)];let s='';
 for(const t of tunnels)s+=`<rect class="tun" x="${X(t)-5}" y="${top}" width="10" height="${low-top}"/><text class="tl" x="${X(t)}" y="${low+14}">tunnel ${t}</text>`;
 for(let a=1;a<=n;a++){let from=0;for(const t of[...tunnels].sort((x,y)=>x-y).concat(bins+1)){const l=t>1?X(from)+(from?6:5):0,r=t>bins?X(bins)+6:X(t)-6;if(r>l&&t>1)s+=`<rect class="rack" x="${l}" y="${Y(a)}" width="${r-l}" height="9"/>`;from=t}s+=`<text class="al" x="34" y="${Y(a)+8}">${a}</text>`}
 for(const b of[10,20,30,40,50])s+=`<text class="bl" x="${X(b)}" y="12">${b}</text>`;
 if(walk){const p=[[1,1],...walk,[1,1]];let d='M'+at(...p[0]);for(let k=1;k<p.length;k++){const[a,b]=p[k-1],[c,e]=p[k];if(Math.ceil(a/2)!==Math.ceil(c/2)){const t=[...tunnels].sort((x,y)=>Math.abs(b-x)+Math.abs(e-x)-Math.abs(b-y)-Math.abs(e-y))[0];d+=`L${X(t)},${at(a,b)[1]}L${X(t)},${at(c,e)[1]}`}d+='L'+at(c,e)}
  s+=`<path class="walk" pathLength="1" d="${d}"/>`+walk.map((q,k)=>`<g transform="translate(${at(...q)})"><circle r="7"/><text class="st" y="3.5">${k+1}</text></g>`).join('')+`<rect class="home" x="${X(1)-5}" y="${C(1)-10}" width="10" height="10"/>`}
 return`<figure class="floor"><svg viewBox="0 0 664 ${low+20}" role="img" aria-label="The floor from above: twelve aisles of fifty bins, with tunnels at ${tunnels.join(' and ')}">${s}</svg><figcaption>Numbers on the left: aisles. Numbers on top: bins. The light strips are the tunnels.</figcaption></figure>`}

/* ---------- Dexter on your screen: he asks first, then his pointer comes in and he types. With typos. ---------- */
const NEAR={a:'s',b:'v',c:'x',d:'f',e:'r',f:'g',g:'h',h:'j',i:'o',j:'k',k:'l',l:'k',m:'n',n:'m',o:'p',p:'o',r:'t',s:'d',t:'y',u:'i',v:'b',w:'e',x:'z',y:'u',z:'x'};
const MUTTER=['Let me see.','Hm.','Sorry, typo.','One moment.','Almost.','I always forget this one.','Sorry. Cold fingers.'];
/* Dexter writes a query the way people do: every part on a line of its own. What's between brackets stays together. */
const neat=q=>{if(q.includes('\n'))return q;let depth=0,quote=false,out='';for(let k=0;k<q.length;k++){const c=q[k];if(c==="'")quote=!quote;else if(!quote)depth+=(c==='(')-(c===')');const m=!quote&&!depth&&c===' '&&/^ (FROM|LEFT JOIN|JOIN|WHERE|AND|GROUP BY|HAVING|ORDER BY|LIMIT|UNION ALL) /.exec(q.slice(k,k+12)+' ');out+=m&&!(m[1]==='JOIN'&&/LEFT$/.test(out))&&!(m[1]==='AND'&&/BETWEEN \S+$/.test(out))?m[1]==='AND'?'\n ':'\n':c;if(m&&m[1]==='AND'&&/\n $/.test(out))out+=' '}return out};
let guest=null;                                                  // the visit that is going on, if any
function visit(ta,code,{python,fast,put,ended}){
 guest?.stop();const was=ta.value.replace(/\s+$/,''),mark=python?'#':'--',keep=python?was+'\n\n':was.split('\n').map(l=>/^\s*--/.test(l)||!l.trim()?l:mark+' '+l).join('\n')+'\n\n',full=keep+mark+' Dexter:\n'+code+'\n';
 const ed=ta.closest('.ed'),el=document.createElement('div');el.className='guest';el.innerHTML=`<svg width="17" height="21" viewBox="0 0 17 21" aria-hidden="true"><path d="M1 1v16l4.4-4 3 7 3-1.300-3-6.800H15z"/></svg><span>${ava('dexter',26)}<i></i></span>`;
 const bar=document.createElement('div');bar.className='sharing';bar.innerHTML=`${ava('dexter',22)}<span>Dexter is on your screen</span><button id="enough">Just write it</button>`;
 $('#game').append(el);ed.before(bar);ed.classList.add('shared');ta.readOnly=true;let gone=false,timer;
 const char=(()=>{const c=document.createElement('canvas').getContext('2d');c.font=getComputedStyle(ta).font;return c.measureText('m').width})(),line=parseFloat(getComputedStyle(ta).lineHeight);
 const place=(x,y)=>{const g=$('#game').getBoundingClientRect();el.style.transform=`translate(${x-g.left}px,${y-g.top}px)`;el.classList.toggle('flip',x-g.left>g.width-(small()?170:340))},say2=t=>{const i=el.querySelector('i');i.textContent=t||'';i.hidden=!t};
 const caret=()=>{ta.scrollTop=1e6;const up=ta.value.split('\n'),r=ta.getBoundingClientRect();place(Math.min(r.right-60,r.left+16+up.at(-1).length*char-ta.scrollLeft),Math.min(r.bottom-24,r.top+14+(up.length-1)*line-ta.scrollTop+line*.7))};
 const finish=()=>{if(gone)return;gone=true;clearTimeout(timer);el.remove();bar.remove();ed.classList.remove('shared');ta.readOnly=false;put(full);guest=null;if(ta.isConnected){ta.scrollTop=1e6;ended()}};
 guest={stop:finish};bar.querySelector('button').onclick=finish;say2('');
 if(calm)return finish();
 const wait=(ms,f)=>{timer=setTimeout(()=>{if(gone)return;if(!ta.isConnected)return finish();f()},ms)},g=$('#game').getBoundingClientRect();place(g.right-90,g.bottom-60);
 const speed=(fast?9000:Math.min(17000,4000+code.length*26))/code.length,text=mark+' Dexter:\n'+code;let k=0,since=0;
 const type=()=>{if(k>=text.length){put(full);ta.scrollTop=1e6;say2('There. Run it yourself, and see if you agree.');return wait(fast?900:2300,()=>{place(g.right-90,g.bottom+40);wait(700,finish)})}
  const c=text[k],slip=!fast&&since>38&&NEAR[c]&&/[a-z]/.test(text[k-1]||'')&&Math.random()<.16;
  if(slip){since=0;const wrong=NEAR[c]+text.slice(k+1,k+1+(Math.random()*3|0)).split('\n')[0];put(keep+text.slice(0,k)+wrong);caret();let left=wrong.length;const back=()=>{left--;put(keep+text.slice(0,k)+wrong.slice(0,left));caret();left?wait(75,back):wait(170,type)};return wait(480,()=>{if(Math.random()<.5)say2(MUTTER[2+(Math.random()*5|0)]);back()})}
  if(c===' '&&/\n *$/.test(text.slice(0,k)))while(text[k]===' ')k++;else{const step=speed<16?2:1;k+=step;since+=step}put(keep+text.slice(0,k));caret();if(since===20)say2('');wait(c==='\n'?speed*4:/[ (,]/.test(c)?speed*1.6:speed*(.5+Math.random()),type)};
 wait(350,()=>{const r=ta.getBoundingClientRect();place(r.left+r.width*.55,r.top+r.height*.5);wait(1000,()=>{say2(MUTTER[Math.random()*2|0]);put(keep);caret();wait(900,type)})})}
let shut=false;                                                  // the list of tables, folded away or not
function work(i){if(i?.game)return i.game.type==='count'?counting(i):pack(i);                                                // without an item you just look around
 S.scene='work';S.open=i?i.id:null;S.app='Query';if(i?.minutes&&!i.crisis&&!done(i)&&!hurry(i))S.urgent={id:i.id,left:i.minutes*60};save();cover();
 const snap=S.last?2:1,id=i?i.id:'free',asks=i?i.asks:[],rush=i?.crisis&&S.left>0,over=()=>!rush&&timeUp()&&!S.last;
 const li=(a,n)=>{const ok=S.solved[a.id];return`<li id="li${n}" class="${ok?'ok':''}"><span class="num">${ok?ic('check',14):n+1}</span><div><p>${say(a.ask)}</p>${ok?`<p class="r">${say(a.options?.[S.choice[a.id]]?.yes||a.yes)}</p>`:`${a.kind==='choice'?`<form data-n="${n}" class="file">${a.options.map((o,k)=>met(o.if)?`<button class="alt" value="${k}">${say(o.say)}</button>`:'').join('')}</form>`:a.kind==='board'?`<form data-n="${n}" class="file"><button class="alt">${ic('pin',15)}Put my result on a board</button></form>`:a.kind==='tool'?`<form data-n="${n}" class="file"><button class="alt">${ic('wrench',15)}Make the form</button></form>`:a.kind==='view'?`<form data-n="${n}" class="file"><button class="alt">${ic('table-2',15)}Make it a view: ${a.view}</button></form>`:a.kind==='alarm'?`<form data-n="${n}" class="file"><button class="alt">${ic('bell',15)}Set the alarm</button></form>`:a.kind==='result'?`<form data-n="${n}" class="file"><button class="alt">${ic('paperclip',15)}Attach my result</button></form>`:`<form data-n="${n}"><input id="${a.id}" aria-label="Answer ${n+1}" placeholder="${a.field}" autocomplete="off" autocapitalize="off" value="${esc(S.typed[a.id]||'')}"><button aria-label="Send answer ${n+1}">Send</button></form>`}<p class="r" aria-live="polite"></p><div class="hint" ${S.hints[a.id]?'':'hidden'}></div><button class="link" data-h="${n}"></button>`}</div></li>`};
 win('query',i?`${say(i.subject)} · southeast_${branch().toLowerCase()}`:`southeast_${branch().toLowerCase()}`,`<div class="work ${shut||innerWidth<1180?'shut':''} ${i?'':'free'}">
 <aside id="sch"><h3>Tables</h3><p>Connecting...</p></aside>
 <div class="q ${i?.map?'mapped':i?.python||i?.starter?.split('\n').length>18?'py':''}"><div class="run"><button id="go" disabled>${ic('play',15)}Run</button><button class="tool" id="undo">${ic('rotate-ccw',15)}Reset</button><button class="tool" id="tab" aria-pressed="false">${ic('table-2',15)}Tables</button>${i?.map?`<button class="tool" id="map">${ic('map',15)}Map</button>`:''}${toolsOn()&&!i?.python?`<button class="tool" id="mytools">${ic('wrench',15)}My tools</button><button class="tool" id="savetool">${ic('bookmark',15)}Save</button><div id="ins"></div>`:''}</div>
 <div class="ed"><div id="nums" aria-hidden="true"></div><div class="code"><pre id="hl" aria-hidden="true"></pre><textarea id="sql" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${i?.python?'Python code':'SQL query'}"></textarea></div></div>
 <div class="res" id="res" tabindex="0">${i?.map?floor():'<p>Run a query to see its result here.</p>'}</div><div class="foot" id="info" aria-live="polite"></div></div>
 ${i?`<aside class="brief">${rush?`<p class="stop">${i.clock} <span id="clock"></span></p>`:hurry(i)?`<p class="stop">${nameOf(i.from).split(' ')[0]} is waiting <span id="uclock"></span></p>`:''}<header>${ava(i.from,38)}<span><b>${nameOf(i.from)}</b><small>${role(i.from)}</small></span></header><p>${say(i.brief)}</p><ol>${asks.map(li).join('')}</ol><p class="more" id="more" hidden></p><div class="acts" id="after"></div></aside>`:''}</div>`);
 const start=i?i.asks[0]?.kind==='tool'&&S.tools.find(t=>t.id===i.asks[0].tool)?.sql||fill(i.starter):'SELECT *\nFROM clients;',ta=$('#sql'),hl=$('#hl'),nums=$('#nums');
 const draw=()=>{hl.innerHTML=(i?.python?paintPy:paint)(ta.value);nums.textContent=ta.value.split('\n').map((_,n)=>n+1).join('\n');scroll();S.sql[id]=ta.value;const el=$('#ins'),names=el?blanks(ta.value):[];if(el&&el.dataset.of!==names.join()){el.dataset.of=names.join();el.innerHTML=fields(names);watch(el)}},scroll=()=>{hl.scrollTop=nums.scrollTop=ta.scrollTop;hl.scrollLeft=ta.scrollLeft};
 ta.value=S.sql[id]??start;ta.oninput=()=>{draw();save()};ta.onscroll=scroll;draw();$('#undo').onclick=()=>{ta.value=start;draw();save();ta.focus()};
 const tables=()=>$('#tab').setAttribute('aria-pressed',!$('.work').classList.contains('shut'));tables();$('#tab').onclick=()=>{shut=$('.work').classList.toggle('shut');tables()};
 let walked=[];if($('#map'))$('#map').onclick=()=>{$('#res').innerHTML=floor(...walked);$('#res').scrollTop=0};
 let last=null,loaded=false,known=[];const alive=()=>$('#sql')===ta,info=t=>$('#info').textContent=t; // the player may have left before an answer arrives
 const run=async()=>{if($('#go').disabled)return;$('#go').disabled=true;info('Running...');let r;const began=performance.now(),lag=i?.python?0:PCS[S.pc].seconds*1000;$('#go').style.setProperty('--lag',lag+'ms');
  if(i?.python){try{r=await call('python',key(snap),ta.value)}catch(e){r={error:e.message}}if(!alive())return;$('#go').disabled=false;info(r.error?'':`Finished in ${r.ms} ms`);
   if(r.walk)walked=r.walk;$('#res').innerHTML=`<pre class="out">${esc(r.out||'')}</pre>${r.walk?floor(...r.walk):''}${r.error?`<p class="err"><b>Error.</b> ${esc(r.error)}</p>`:r.out||r.walk?'':'<p>It ran, but it didn\'t print anything. Use print(...) to see something.</p>'}`;return}try{r=await ask(snap,ta.value,toolsOn()?filled(blanks(ta.value)):'{}')}catch(e){r={error:e.message}}const rest=lag-(performance.now()-began);if(rest>0)await new Promise(ok=>setTimeout(ok,rest));if(!alive())return; // your laptop is as fast as what you spent on it
  $('#go').disabled=false;info('');
  if(r.error){$('#res').innerHTML=`<p class="err">${/readonly|read-only|attempt to write|not authorized|prohibited/i.test(r.error)?`<b>Permission denied.</b> ${/prohibited/.test(r.error)?'Your login can\'t open that directly.':'Your login is read-only.'} Nice try.`:'<b>Error.</b> '+esc(r.error)}</p>`;return}
  if(!r.columns.length){$('#res').innerHTML='<p>That gives nothing back. Start with SELECT.</p>';return}
  last=r;last.sql=ta.value;looking(ta.value);save();
  info(`${r.more?'First ':''}${plural(r.rows.length,'row')} in ${asks.some(a=>a.fast)?r.ms+' ms':((performance.now()-began)/1000).toFixed(1)+' seconds'}${asks.some(a=>a.fast)?`, ${(r.steps/50).toFixed(2)} million steps`:''}`);
  $('#res').innerHTML=table(r);$('#res').scrollTop=0};
 if($('#mytools'))$('#mytools').onclick=()=>{const el=$('#res');if(!S.tools.length){el.innerHTML='<p>You have no tools yet. Write a query with :names where the values go, and save it.</p>';return}
  const show=t=>{el.innerHTML=`<div class="picker"><div class="tones">${S.tools.map(x=>`<button class="chip ${x===t?'on':''}" data-use="${x.id}">${esc(x.name)}</button>`).join('')}</div><div class="use"></div></div>`;el.scrollTop=0;el.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>show(S.tools.find(x=>x.id===b.dataset.use)));form(t,el.querySelector('.use'),i,r=>{last=r;looking(t.sql+' transactions')})};show(S.tools[0])};
 if($('#savetool'))$('#savetool').onclick=()=>{const names=blanks(ta.value);cover('ask',`<div class="card small">${ic('bookmark',30)}<h2>Save this</h2><p>${names.length?`It gets ${plural(names.length,'field')}: ${names.map(n=>esc(n.replaceAll('_',' '))).join(', ')}.`:'It has no fields, so it\'s a saved query. As a view, you can use it like a table in all your other queries.'}</p><form id="named"><input id="toolname" maxlength="60" placeholder="What does it tell you?" aria-label="Name"><div class="acts"><button type="button" class="alt" id="no">Not now</button>${names.length?'':'<button type="button" class="alt" id="asview">Save as a view</button>'}<button>Save</button></div><p class="r"></p></form></div>`);if($('#asview'))$('#asview').onclick=async()=>{const n=viewName($('#toolname').value);if(n==='v_')return $('#toolname').focus();const no=await keepView(n,ta.value,snap,last?.sql===ta.value?last.columns:[]);if(no){$('#named .r').textContent=no;return buzz()}good();cover();sidebar();toast(ic('table-2',22),'Your view is ready',n,()=>{},3500)};$('#toolname').focus();$('#no').onclick=()=>cover();$('#named').onsubmit=e=>{e.preventDefault();const n=$('#toolname').value.trim();if(!n)return;keep(n,ta.value);good();cover();toast(ic('wrench',22),'Saved',esc(n),()=>{},3500)}};
 $('#go').onclick=run;tabbing(ta,i?.python?4:2);commenting(ta,i?.python?'#':'--');ta.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run()}};
 const after=(t,f,quietly)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;if(quietly)b.className='alt';$('#after').replaceChildren(b);if(!quietly)b.scrollIntoView({block:'nearest'})};
 const leave=()=>{if(done(i))answered=i.id;inbox(i.app,i.id)};
 /* The next question comes when this one is solved. Otherwise it would often tell you the answer, or at least that there is one. */
 const inturn=()=>{const now=i.free?asks.length:asks.findIndex(a=>!S.solved[a.id]),rest=now<0||i.free?0:asks.slice(now+1).filter(a=>!S.solved[a.id]).length;
  asks.forEach((a,n)=>{const el=$('#li'+n),off=now>=0&&n>now&&!S.solved[a.id];if(el.hidden&&!off)el.classList.add('next');el.hidden=off});
  const more=$('#more');more.hidden=!rest||asks[now].kind==='choice';more.textContent=`${plural(rest,'more question')} after this one.`};
 const check=()=>{if(!i)return;inturn();
  if(asks.every(a=>S.solved[a.id])){if(!done(i)){S.finished.push(i.id);trust(i.trust);if(i.gift)S.things.push(i.gift);if(i.flag)effect({flag:i.flag});if(i.app==='Mail'&&!i.crisis)S.sent[i.id]=manner(i)}if(hurry(i))S.urgent=null;if(i.crisis){clearInterval(tick);S.crisis=S.left>0?'made':'missed'}save();status();after(i.crisis?`Call ${nameOf(i.from).split(' ')[0]} back`:'Back to '+i.app.toLowerCase(),i.crisis?()=>go('outcome'):leave)}
  else if(over()){$$('.brief form button,.brief .link').forEach(b=>b.disabled=true);after('The month is over',lastDay)}
  else if(!i.crisis)after('Back to '+i.app.toLowerCase(),leave,true)};
 const hint=n=>{const a=asks[n],k=S.hints[a.id]||0,b=$(`#li${n} [data-h]`),h=$(`#li${n} .hint`);if(!b)return;h.hidden=!k;h.innerHTML=ava('dexter',26)+`<div>${a.hints.slice(0,guest?Math.min(k,2):k).map((t,x)=>x===2?`<code>${fill(esc(t))}</code>`:`<p>${fill(esc(t))}</p>`).join('')}</div>`;b.hidden=k>=3;b.innerHTML=ic('lightbulb',15)+(k===0?'Ask Dexter for a hint':k===1?'Ask for another hint':rush||hurry(i)?'Let Dexter write it on your screen (2 minutes)':'Let Dexter write it on your screen (1 workday)')};
 asks.forEach((a,x)=>hint(x));
 if(i)$('.brief').onclick=e=>{const b=e.target.closest('[data-h]');if(!b||guest)return;const a=asks[+b.dataset.h],n=+b.dataset.h;if(S.hints[a.id]===2){const code=a.show||fill(a.hints[2]),real=a.show||i.python||/\bFROM\b/.test(code)&&!code.includes('...');
   if(!real)return more(n);const go2=()=>{cover();more(n);if(alive()&&!(rush&&S.left<=0))visit(ta,i.python?code:neat(code),{python:!!i.python,fast:rush||!!hurry(i),put:v=>{if(ta.isConnected){ta.value=v;draw()}else S.sql[id]=v;save()},ended:()=>{hint(n);ta.focus()}});hint(n)};
   if(rush)return go2();cover('ask',`<div class="card small">${ava('dexter',84)}<h2>Dexter would like to see your screen</h2><p class="quote">"${a.show?'This is a good one. I\'ll write the difficult part, and you do the rest. All right?':'Shall I write it for you? I\'ll stay below what you already have. I won\'t touch your lines.'}"</p><div class="acts"><button class="alt" id="no">Not now</button><button id="yes">Allow</button></div></div>`);$('#yes').onclick=go2;$('#no').onclick=()=>cover();$('#yes').focus();return}more(n)};
 const more=n=>{const a=asks[n],k=S.hints[a.id]=(S.hints[a.id]||0)+1;if(k===3){if(rush)S.left=Math.max(1,S.left-120);else if(hurry(i)){S.urgent.left=Math.max(1,S.urgent.left-120);urgent()}else spend(1)}save();hint(n);clock();check()};
 const norm=(a,v)=>{let t=String(v??'').trim().toLowerCase();if(a.kind==='money'){t=t.replace(/[€\s]|eur(o)?/g,'');if(/,\d{1,2}$/.test(t))t=t.replace(/\./g,'').replace(',','.');t=t.replace(/,/g,'');return t===''||isNaN(t)?t:Number(t).toFixed(2)}if(a.kind==='price')return(m=>isNaN(m)||t===''?t:Number(m).toFixed(3))(t.replace(/[€\s]/g,'').replace(',','.'));if(a.kind==='percent')return(m=>isNaN(m)||t===''?t:Number(m).toFixed(1))(t.replace(/[%\s]/g,'').replace(',','.'));if(a.kind!=='int')return t.replace(/^['"]|['".]$/g,'');const d=t.replace(/[.,\s](?=\d{3}(\D|$))/g,'');return d===''||isNaN(d)?t:String(Number(d))};
 const solve=(a,k,said)=>{S.solved[a.id]=true;S.typed[a.id]=said;if(!S.last)spend(a.days);save();good();status();$('#li'+k).outerHTML=li(a,k);check();if(!over())arrivals()};
 /* A view is judged by its columns and by a few questions that somebody asks it. */
 const share=async(a,k,r,b)=>{if(!last||last.sql!==ta.value){r.textContent='Run it once first, so that you can see what the others will see.';return}
  const miss=a.columns.filter(c=>!last.columns.includes(c));if(miss.length){r.textContent=`It still needs ${miss.length>1?'columns called':'a column called'} ${miss.join(' and ')}.`;return buzz()}
  b.disabled=true;const old=S.myviews;let no=await keepView(a.view,ta.value,snap,last.columns);if(!no)for(const c of a.checks){const[x,y]=[await one(snap,c.sql).catch(e=>e.message),await one(snap,c.want)];if(!(typeof y==='number'?Math.abs(Number(x)-y)<.02:x===y)){no=say(c.no);break}}if(!alive())return;b.disabled=false;
  if(no){S.myviews=old;await lend(snap);save();r.innerHTML=esc(no);return buzz()}sidebar();solve(a,k,`It's called ${a.view} now.`)};
 /* A tool is judged by what the form shows, for cases that the others already know the answer to. */
 const trial=(a,k,r)=>{const sql=ta.value,names=blanks(sql),by=a.by||'Dexter',miss=a.inputs.filter(n=>!names.includes(n));if(miss.length){r.textContent=`It still needs a field for ${miss.map(n=>':'+n).join(' and ')}. Written exactly like that.`;buzz();return}
  r.textContent='';const look=drafts[a.id]??=lookOf(S.tools.find(x=>x.id===a.tool));
  cover('ask',`<div class="card builder"><h2>${ic('wrench',20)} ${esc(a.title)}</h2><div class="halves"><div id="design"></div><div><h3>Your form</h3><div id="try"></div></div></div><p class="r" aria-live="polite"></p><div class="acts"><button class="alt" id="toquery">Back to the query</button><button id="tryit">Let ${by} try it</button></div></div>`);
  const preview=()=>{$('#cover .r').textContent='';form({sql,look},$('#try'),i)};designer($('#design'),()=>sql,look,preview);preview();
  $('#toquery').onclick=()=>{cover();ta.focus()};
  $('#tryit').onclick=async e=>{const b=e.currentTarget,said=$('#cover .r');b.disabled=true;let wrong='';
   for(const t of a.tests){const put={},of=()=>`For ${Object.values(put).join(', ')}`;for(const[n,v]of Object.entries(t.put))put[n]=v.sql?String(await one(snap,v.sql)):fill(v);const right=t.sql?await one(snap,fill(t.sql)):null;let q;try{q=await ask(snap,sql,filled(names,put))}catch(x){q={error:x.message}}if(!alive()||!b.isConnected)return;
    if(q.error){wrong=`${of()} it only gives an error: ${esc(q.error)}`;break}
    const{cols}=shown(q,look),seen=q.rows.map(w=>cols.map(c=>w[c.k])),text=(q.rows.length?seen.flat().join(' '):look.none||'').toLowerCase(),now=esc(String(q.rows.length?seen[0].find(c=>c!==null)??'nothing':look.none).slice(0,60)),names2=cols.map(c=>c.label.toLowerCase());
    if(a.only&&(names2.length!==a.only.length||a.only.some(n=>!names2.includes(n))))wrong=`It should only show ${a.only.join(' and ')}. Now it shows ${esc(names2.join(', '))}. You can hide a column here, or give it another name.`;
    else if(!q.rows.length&&!look.none)wrong=`${of()} it doesn't say anything at all. What should it say if nothing is found?`;
    else if(t.sql&&!seen.flat().some(c=>Math.abs(Number(c)-Number(right))<.006))wrong=`${of()} the right number isn't in there. It says "${now}".`;
    else if(t.want&&!t.want.some(w=>text.includes(w)))wrong=`${of()} it should say "${t.want[0]}". It says "${now}".`;
    else if(t.not?.some(w=>text.includes(w)))wrong=`${of()} it says "${t.not.find(w=>text.includes(w))}", and that isn't true.`;if(wrong)break}
   b.disabled=false;if(wrong){S.wrong[a.id]=(S.wrong[a.id]||0)+1;said.innerHTML=wrong;said.scrollIntoView({block:'nearest'});buzz();save();return}
   delete drafts[a.id];cover();keep(a.title,sql,a.tool,look);if(a.portal)S.portal=a.tool;solve(a,k,'It\'s in Tools now.')}};
 const has=(r,want)=>r.rows.length===want.length&&r.columns.some((_,c)=>{const got=new Set(r.rows.map(w=>w[c]));return want.every(v=>got.has(v))}); // one column holds exactly these
 $$('.brief form').forEach(f=>{const x=f.querySelector('input'),k=+f.dataset.n,a=asks[k];if(x)x.oninput=()=>{S.typed[a.id]=x.value;save()};
  f.onsubmit=async e=>{e.preventDefault();const o=a.options?.[e.submitter?.value],v=x&&norm(a,x.value),r=$(`#li${k} .r`),b=f.querySelector('button');if(x&&!v||b.disabled||a.options&&!o)return;if(a.kind==='tool')return trial(a,k,r);if(a.kind==='view')return share(a,k,r,b);if(a.kind==='board'&&last&&blanks(last.sql).length){r.textContent='A board can\'t ask anybody for a value. Write the value itself into the query.';return}
   if(!x&&!o&&!last?.rows.length){r.textContent='Nothing to attach yet. Run your query first.';return}if(a.fast&&last.steps>a.fast){r.innerHTML=say(a.slow);buzz();return}b.disabled=true;
   let ok=!!o?.right,text=say(o?.no||a.no||'');if(a.kind==='board')try{ok=same2(last,await ask(snap,fill(a.sql)))&&await pinning(a,last)}catch(e){r.textContent='The database is not ready: '+e.message;b.disabled=false;return}else if(!o)try{const same=async q=>x?v===norm(a,await one(snap,fill(q))):has(last,(await ask(snap,fill(q))).rows.map(w=>w[0]));for(const q of[a.sql,...a.accept||[]])ok=ok||await same(q);
    if(!ok&&!x&&a.kind==='result'&&last.rows.length>10)text=a.long;for(const t of ok?[]:a.traps||[])if(await same(t.sql)){text=say(t.say);break}}catch(e){if(alive()){r.textContent='The database is not ready: '+e.message;b.disabled=false}return}
   if(!alive()||S.solved[a.id])return;b.disabled=false;
   if(ok&&o){S.choice[a.id]=+e.submitter.value;effect(o)}
   if(ok){if(a.kind==='alarm')S.alarms=S.alarms.filter(z=>z.id!==a.id).concat({id:a.id,name:a.title,sql:last.sql,rows:last.rows.length});S.solved[a.id]=true;S.typed[a.id]=x?x.value.trim():o?o.say:a.kind==='board'?'It\'s on a board now. It stays up to date.':a.kind==='alarm'?'The alarm is set.':'Here is the list.';if(!S.last)spend(a.days);save();good();status();$('#li'+k).outerHTML=li(a,k);check();if(!over())arrivals();$(`.brief li:not(.ok):not([hidden]) input`)?.focus({preventScroll:small()});return}
   buzz();if(o)effect(o);const w=S.wrong[a.id]=(S.wrong[a.id]||0)+1;if(rush){S.left=Math.max(1,S.left-60);text+=' That cost you a minute.'}else if(hurry(i)){S.urgent.left=Math.max(1,S.urgent.left-60);urgent();text+=' That cost you a minute.'}else if(w%3===0&&a.kind!=='board'){spend(1);text+=' Three wrong answers: checking them cost you a workday.'}r.textContent=text;save();clock();check()}});
 const clock=()=>{const c=$('#clock');if(c){c.textContent=hm(S.left);when()}};
 clearInterval(tick);
 if(rush){clock();tick=setInterval(()=>{if(!alive())return clearInterval(tick);if(!loaded)return;S.left--;clock();save();if(S.left===60)buzz();if(S.left<=0){clearInterval(tick);S.left=0;S.crisis='missed';S.finished.push(i.id);save();go('outcome')}},1000)}
 check();
 info('Connecting to the warehouse...');const t0=Date.now(),wait=setInterval(()=>{if(!alive())return clearInterval(wait);if(Date.now()-t0>4000&&$('#go').disabled)info('Building your warehouse on this device. The first time takes a little longer...')},1000);
 open(snap).then(()=>call('tables',key(snap))).then(t=>{clearInterval(wait);loaded=true;if(!alive())return;$('#go').disabled=false;info(matchMedia('(pointer:fine)').matches?i?.python?'Python is ready. Ctrl + Enter runs it, Ctrl + / makes a line a comment.':'Connected. Ctrl + Enter runs the query, Ctrl + / makes a line a comment.':'Connected.');
  known=t;sidebar()}).catch(e=>{clearInterval(wait);if(alive())info(e.message+'. Reload the page to try again.')});
 const sidebar=()=>{const el=$('#sch');if(!el)return;el.innerHTML=(S.myviews.length?'<h3>Your views</h3>'+S.myviews.map(v=>`<details><summary>${ic('table-2',14)}${v.name}</summary><p>Made by you.</p><dl>${(v.columns||[]).map(c=>`<dt>${esc(c)}</dt><dd></dd>`).join('')}</dl></details>`).join(''):'')+'<h3>Tables</h3>'+[...known,...S.flags.includes('trader')||S.page.analyst?STOCKTABLES:[]].map(([name,about,cols])=>`<details><summary>${ic('table-2',14)}${name}</summary><p>${esc(about)}</p><dl>${cols.map(c=>`<dt>${c[0]}</dt><dd>${esc(c[1])}</dd>`).join('')}</dl></details>`).join('')}}

const hrbar='<div class="hrbar">'+ic('users',19)+'<b>HR portal</b><span>Employee self-service</span></div>';
/* ---------- the browser: small websites where your salary goes. From your first real salary on, a home and a ride cost money every month ---------- */
/* Everything you can buy is in shop.json: see docs/DEVELOPING.md. month = only then, from = from then on, neither = always. */
let SHOP,HOMES,RIDES,PCS;
const onSale=x=>x.month?x.month===S.month:S.month>=(x.from||1);
async function stocked(){
 if(SHOP)return;const r=await fetch('shop.json');if(!r.ok)throw Error('No shop');const all=await r.json();({homes:HOMES,rides:RIDES,computers:PCS}=all);
 for(const x of[...all.wallpapers,...all.things])x.id=x.id||'x-'+x.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');SHOP=all;
 S.bought=S.bought.map(id=>id.startsWith('wall-')?all.wallpapers.find(w=>!S.bought.includes(w.id)&&(S.bought.push(w.id),true))?.id:id).filter((id,n,l)=>id&&l.indexOf(id)===n); // the old drawn wallpapers became photos: one for one
 if(S.wall.startsWith('wall-'))S.wall=S.bought.find(id=>all.wallpapers.some(w=>w.id===id))||''}
const adult=()=>S.month>5,costs=()=>adult()?[[HOMES[S.home].name,-HOMES[S.home].price],[`${RIDES[S.ride].name}${S.ride==='train'?'':', lease'}`,S.own?.k===S.ride?0:-(RIDES[S.ride].price||0)],[power(RIDES[S.ride]),-(RIDES[S.ride].running||0)]].filter(r=>r[1]):[];
const power=x=>`${x.electric?'Electricity':'Petrol'} and insurance`,round=n=>'€'+n.toLocaleString('en-GB');
const resale=()=>S.own&&RIDES[S.own.k]?.running?Math.round(S.own.paid*.7):0; // what you still get for a car that you bought
const reaches=(ride,home=S.home)=>HOMES[home].km<=(RIDES[ride].reach||1e9); // up to 25 km you can cycle, and beyond 35 you need a car
/* One thing on one of the websites: a picture or an icon, a name, a price, and a button or the reason why not. */
function offer2(x,icon,{mine,price,month,button,data,no,note}){
 return`<li class="${mine?'mine':''}"><span class="photo-of">${x.image?`<img src="${esc(x.image)}" alt="" loading="lazy">`:ic(x.icon||icon,44)}</span><div><b>${say(x.name)}</b>${note?`<p class="note2">${note}</p>`:''}<p>${say(x.about||'')}</p>${no?`<p class="no">${no}</p>`:''}</div><footer>${price===undefined?'':price===0&&month?'<span>Nothing<small> a month</small></span>':`<span>${euro(price)}${month?'<small> a month</small>':''}</span>`}${mine?`<em>${ic('check',15)}Yours</em>`:data?`<button ${data} ${no||S.money<(button?.cost??price??0)?'disabled':''}>${button?.text||'Buy'}</button>`:''}</footer></li>`}
Object.assign(PAGES,{
 homes:()=>`${adult()?'<p>The first month is due when you move in. After that it goes off your salary.</p>':'<p class="no">Only for people with a real salary. Until then your parents are glad to have you.</p>'}<ul class="goods">${Object.entries(HOMES).filter(([k,x])=>onSale(x)||S.home===k).map(([k,x])=>{const cost=k==='parents'?0:x.start||x.price,mine=S.home===k;return offer2(x,'house',{mine,note:`${x.km} km from work`,price:adult()?x.price:undefined,month:true,data:adult()&&`data-home="${k}"`,button:{cost,text:k==='parents'?'Move back':x.start?`${euro(x.start)} now`:'Move in'},no:adult()&&!mine&&k!=='parents'&&M.salary<3*x.price&&S.money<24*x.price?`The landlord wants to see a salary of ${euro(3*x.price)}, or ${euro(24*x.price)} in the bank.`:adult()&&!mine&&!reaches(S.ride,k)&&!reaches('train',k)?'The train would take more than two hours, each way. You need a car first, and one that gets that far.':''})}).join('')}</ul>`,
 rides:()=>`${adult()?`<p>You live ${HOMES[S.home].km} km from work.${resale()?` If you change, you get ${round(resale())} back for your ${RIDES[S.ride].name.replace(/ \(.*/,'')}.`:''}</p>`:'<p class="no">Come back with a real salary. Until then, your parents pay for the train.</p>'}<ul class="goods">${Object.entries(RIDES).filter(([k,x])=>onSale(x)||S.ride===k).map(([k,x])=>{
  const mine=S.ride===k,far=!reaches(k),have=S.money+resale(),bank=x.salary>M.salary&&have<24*x.price,why=!adult()||mine?'':far?k==='train'?`You live ${HOMES[S.home].km} km from work. The train takes more than two hours, each way.`:`You live ${HOMES[S.home].km} km from work. This gets you ${x.reach} km far.`:bank?`The bank only leases it to you with a salary of ${round(x.salary)}.`:'',button=(how,text,off)=>`<button data-ride="${k}" data-how="${how}" ${far||off?'disabled':''}>${text}</button>`;
  return`<li class="${mine?'mine':''}"><span class="photo-of">${x.image?`<img src="${esc(x.image)}" alt="" loading="lazy">`:ic(x.icon,44)}</span><div><b>${x.name}</b><p class="note2">${x.cash?round(x.cash):x.price?`${round(x.price)} a month`:'Free'}${x.cash&&x.price?`, or ${round(x.price)} a month`:''}</p>${x.running?`<p class="note2 small">+ ${round(x.running)} a month for ${power(x).toLowerCase()}</p>`:''}<p>${x.about}</p>${why?`<p class="no">${why}</p>`:''}</div><footer class="ways">${mine?`<em>${ic('check',15)}${S.own?'Yours':x.price&&k!=='train'?'Leased':'Yours'}</em>`:!adult()?'':`${x.cash?button('cash','Buy it',have<x.cash):''}${x.price!==undefined?button('month',k==='feet'?'Put on your shoes':k==='train'?'Buy a ticket':'Lease it',bank||have<x.price):''}`}</footer></li>`}).join('')}</ul>`,
 wallpapers:()=>`<ul class="goods wide">${SHOP.wallpapers.filter(onSale).slice().reverse().map(x=>offer2(x,'eye',{mine:S.bought.includes(x.id),price:x.price,data:`data-buy="${x.id}"`})).join('')}</ul><p>There's something new here nearly every month.</p>`,
 computers:()=>`<p>Your ${PCS[S.pc].name.replace(/^(The|A) /,'')} needs ${PCS[S.pc].seconds} ${PCS[S.pc].seconds===1?'second':'seconds'} for a query.</p><ul class="goods">${PCS.map((x,n)=>n<S.pc?'':offer2(x,'laptop',{mine:n===S.pc,price:n===S.pc?undefined:x.price,data:`data-pc="${n}"`})).join('')}</ul>`,
 things:()=>`<ul class="goods">${SHOP.things.filter(onSale).map(x=>offer2(x,'shopping-bag',{mine:S.bought.includes(x.id),price:x.price,data:`data-buy="${x.id}"`})).join('')||'<li><div><p>Sold out. Somebody has a birthday.</p></div></li>'}</ul>`,
 bank:()=>{const out=costs(),paid=S.paid?.total;return`<div class="saldo"><small>You have</small><b>${euro(S.money)}</b>${S.money<0?'<p class="no">We don\'t want to worry you. We only want to say it once a day.</p>':''}${S.stocks.log.length?`<p>And ${euro(holding())} in shares. Together that\'s ${euro(wealth())}.</p>`:''}</div><table><tr><td>Salary</td><td>${euro(M.salary)}</td></tr>${out.map(([a,b])=>`<tr><td>${a}</td><td>${euro(b)}</td></tr>`).join('')}<tr><td>What you keep every month</td><td>${euro(M.salary+out.reduce((t,r)=>t+r[1],0))}</td></tr></table><p>${paid!==undefined?`Payday was today: ${euro(paid)}.`:`Next payday: ${payday()}. Bonuses come on top.`}</p>`}});
function web(site=S.page.web||''){
 const shopping=S.scene==='shop';if(!shopping){clearInterval(tick);S.scene='desk'}S.app='Web';S.page.web=site;save();cover();const w=SHOP.sites[site],marks=Object.entries(SHOP.sites);
 win('web','Browser',`<div class="address"><button id="webhome" aria-label="Start page" ${site?'':'disabled'}>${ic('arrow-left',17)}</button><span>${ic(w?'lock':'globe',13)}${w?w.url:'Start page'}</span><b>${euro(S.money)}</b>${shopping?'<button id="nx">Done<span> for this month</span></button>':''}</div>
 <nav class="marks" aria-label="Bookmarks">${marks.map(([k,x])=>`<button data-site="${k}" ${k===site?'aria-current="page"':''}><i style="background:${x.color}">${ic(x.icon,12)}</i>${x.name}</button>`).join('')}</nav>
 <div class="page ${site}" tabindex="0" ${w?`style="--brand:${w.color}"`:''}>${w?`<header><h2>${w.name}</h2><p>${w.line}</p></header><main>${PAGES[site]()}</main>`:`<div class="start"><h2>${shopping?'It\'s payday.':'Good '+(time()<'12'?'morning':'afternoon')+'.'}</h2><form id="find"><input aria-label="Search the internet" placeholder="Search the internet" maxlength="60" autocomplete="off"><button aria-label="Search">Search</button></form><div id="found" aria-live="polite"></div><div class="tiles">${marks.map(([k,x])=>`<button data-site="${k}"><i style="background:${x.color}">${ic(x.icon,26)}</i><b>${x.name}</b><small>${x.line}</small></button>`).join('')}</div></div>`}</div>`);
 $$('[data-site]').forEach(b=>b.onclick=()=>{S.page.stock='';web(b.dataset.site)});AFTER[site]?.($('.page'),y=>{const t=y??$('.page').scrollTop;web(site);$('.page').scrollTop=t});$('#webhome').onclick=()=>web('');if($('#nx'))$('#nx').onclick=()=>{S.page.web='';go(by(M.promotion)?'promotion':'end')};
 const buy=(price,o)=>{const y=$('.page').scrollTop;S.money-=price;effect(o);good();save();web(site);$('.page').scrollTop=y};
 $$('[data-buy]').forEach(b=>b.onclick=()=>{const x=[...SHOP.wallpapers,...SHOP.things].find(x=>x.id===b.dataset.buy);S.bought.push(x.id);if(SHOP.wallpapers.includes(x))S.wall=x.id;if(x.thing)S.things.push(x.thing);buy(x.price,{trust:x.trust})});
 $$('[data-home]').forEach(b=>b.onclick=()=>{const k=b.dataset.home;buy(k==='parents'?0:HOMES[k].start||HOMES[k].price,{home:k})});$$('[data-ride]').forEach(b=>b.onclick=()=>{const k=b.dataset.ride;const had=S.flags.includes('drove-'+k),x=RIDES[k],cash=b.dataset.how==='cash';buy(cash?x.cash:k==='train'?0:x.price||0,{ride:k,owns:cash?x.cash:0,flag:'drove-'+k,trust:had?null:x.trust})});$$('[data-pc]').forEach(b=>b.onclick=()=>{S.pc=+b.dataset.pc;buy(PCS[S.pc].price,{})});
 if($('#find'))$('#find').onsubmit=e=>{e.preventDefault();const q=$('#find input').value.trim().toLowerCase();if(!q)return;const words=q.split(/[^a-z0-9]+/),hit=SHOP.search.find(x=>x.words.split(' ').some(w=>words.includes(w)));
  $('#found').innerHTML=(hit?.say||['This page is blocked by Yusuf.','He says it\'s for your own good.']).map(t=>`<p>${esc(t)}</p>`).join('')}}
/* ---------- People: your file, your payslip, things to buy ---------- */
function file(){S.app='People';S.scene='desk';save();cover();const full=4+8*S.month,t=['marit','dexter','bram','noor','priya','sander',...S.intern?['intern']:[]].filter(k=>k!=='noor'||S.month<19||S.flags.includes('noorback')),gifts=S.things.filter(x=>M.gifts[x]);
 win('people','HR portal',`${hrbar}<div class="scr"><div class="me">${ava('me',84)}<span><h2>${esc(S.name)}</h2><p>${M.role}, South-East, ${branch()}. ${S.last?'':`${plural(daysLeft(),'workday')} left this month.`}</p></span></div>
 <div class="facts"><p><small>Salary</small><b>${euro(M.salary)}</b>a month</p><p><small>Savings</small><b>${euro(S.money)}</b>${S.paid?'after payday':`payday is ${payday()}`}</p><p><small>Written warnings</small><b>${S.warnings.length} of 3</b>${S.warnings[0]||'a clean file'}</p></div>
 <h3>Colleagues</h3><ul class="team">${t.map(k=>{const v=S.trust[k]||0;return`<li>${ava(k,42)}<span><b>${nameOf(k)}</b><small>${role(k)}</small></span><span class="meter" role="img" aria-label="Trust: ${v} of ${full}"><i style="width:${Math.max(0,Math.min(100,v/full*100))}%"></i></span><small>${v<1?'Has not met you':S.friend===k?'Your friend':v<full/3?'Knows your name':v<full*2/3?'Trusts you':'On your side'}</small></li>`}).join('')}<li>${ava('pallet',42)}<span><b>${nameOf('pallet')}</b><small>${role('pallet')}</small></span><span class="meter" role="img" aria-label="Trust: unknown"><i style="width:${S.flags.includes('bed')?34:3}%"></i></span><small>${S.flags.includes('bed')?'Has blinked at you':'Is thinking about it'}</small></li></ul>
 ${S.notes.length?`<h3>Notes in your file</h3><ul class="notes">${S.notes.map(n=>`<li>${n}</li>`).join('')}</ul>`:''}
 ${gifts.length?`<h3>On your desk</h3><p>${gifts.map(g=>M.gifts[g]).join('. ')}.</p>`:''}
 <h3>Your contract</h3><div class="acts start"><button class="alt" id="quit">${ic('log-out')}Hand in your notice</button></div></div>`);
 $('#quit').onclick=()=>{cover('ask',`<div class="card small"><h2>Hand in your notice?</h2><p>This ends your career in ${branch()}. You start again as an intern at another branch.</p><div class="acts"><button class="danger" id="yes">Resign</button><button id="no">Stay</button></div></div>`);$('#yes').onclick=again;$('#no').onclick=()=>cover();$('#no').focus()}}
/* ---------- Boards: charts that stay up to date, for people who will not look at them ---------- */
const INKS=['coral','blue','green'],num=v=>typeof v==='number',short=v=>num(v)?v.toLocaleString('en-GB',{maximumFractionDigits:1}):esc(v??'');
const same2=(r,want)=>{if(want.rows[0]?.length===1)return r.rows.length===1&&r.rows[0].some(v=>v===want.rows[0][0]); // the same labels, each with the same number
 if(r.rows.length!==want.rows.length)return false;return r.columns.some((_,l)=>r.columns.some((_,v)=>{if(l===v)return false;const m=new Map(r.rows.map(w=>[String(w[l]),w[v]]));return want.rows.every(w=>{const g=m.get(String(w[0])),q=w[w.length-1];return num(g)&&Math.abs(g-q)<.011})}))};
function chart(r,b){                                             // one measure, one colour, and the numbers beside it
 const v=r.columns.length-1-[...r.rows[0]||[]].reverse().findIndex(num),rows=r.rows.slice(0,b.chart==='bar'?12:60),max=Math.max(...rows.map(w=>w[v]),0)||1;
 if(!rows.length||v<0||v>=r.columns.length)return'<p class="none">No numbers to show.</p>';
 if(b.chart==='number')return`<p class="hero">${short(rows[0][v])}</p>`;
 if(b.chart==='bar')return`<ol class="bars">${rows.map(w=>`<li><span>${short(w[0])}</span><i><b style="width:${Math.max(.5,w[v]/max*100)}%"></b></i><em>${short(w[v])}</em></li>`).join('')}</ol>`;
 const W=600,H=190,x=k=>8+k*(W-16)/Math.max(1,rows.length-1),y=q=>H-24-q/max*(H-48),p=rows.map((w,k)=>`${x(k).toFixed(1)},${y(w[v]).toFixed(1)}`),z=rows.length-1,part=z>1&&String(rows[z][0])===today().slice(0,7),e=part?z-1:z; // this month isn't over yet: a dashed line, so nobody panics
 return`<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(b.title)}, from ${short(rows[0][v])} to ${short(rows[z][v])}">${[0,.5,1].map(q=>`<path class="grid" d="M8 ${y(max*q)}H${W-8}"/>`).join('')}<polyline points="${p.slice(0,e+1).join(' ')}"/>${part?`<polyline class="part" points="${p.slice(e).join(' ')}"/>`:''}<circle cx="${x(e)}" cy="${y(rows[e][v])}" r="4.5"/><text x="8" y="${H-4}">${short(rows[0][0])}</text><text x="${W-8}" y="${H-4}" text-anchor="end">${short(rows[z][0])}${part?' (so far)':''}</text>${rows.map((w,k)=>`<rect data-cap="${short(w[0])}: ${short(w[v])}" x="${x(k)-(W-16)/Math.max(1,z)/2}" y="0" width="${(W-16)/Math.max(1,z)}" height="${H-20}"/>`).join('')}</svg><p class="cap">Highest: ${short(max)}</p>`}
function pinning(a,r){                                           // choose how it should look, then pin it
 return new Promise(ok=>{const b={id:a.id,title:a.title,sql:r.sql,chart:'bar',ink:0};
  const draw=()=>{$('#cover').innerHTML=`<div class="card pinner ink${b.ink}"><h2>${ic('pin',18)} ${esc(a.title)}</h2><div class="tones">${[['line','Line','chart-line'],['bar','Bars','chart-column'],['number','One number','hash']].map(([k,t,i])=>`<button class="chip ${b.chart===k?'on':''}" data-chart="${k}">${ic(i,15)}${t}</button>`).join('')}</div><div class="plot">${chart(r,b)}</div><p class="r" aria-live="polite"></p><div class="acts"><button class="alt" id="nopin">Cancel</button><button id="pin">Put it on the board</button></div></div>`;
   $$('[data-chart]').forEach(x=>x.onclick=()=>{b.chart=x.dataset.chart;draw()});$('#nopin').onclick=()=>{cover();ok(false)};
   $('#pin').onclick=()=>{if(b.chart!==a.chart){$('#cover .r').textContent=a.shape;return buzz()}S.boards=S.boards.filter(x=>x.id!==b.id).concat(b);save();cover();ok(true)}};
  cover('ask','<div></div>');draw()})}
function boards(){
 S.scene='desk';S.app='Boards';S.views++;save();cover();
 win('boards','Boards',`<div class="scr"><h2>Boards</h2><p>${S.boards.length?`Always up to date. Viewed ${plural(S.views,'time')}. By you${S.flags.includes('hugo_board')?', and by Hugo':''}.`:'Nothing here yet. Somebody will ask for a chart soon enough.'}</p><div class="grid">${S.boards.map((b,k)=>`<section class="board ink${b.ink||0} ${b.big?'wide':''}" data-b="${k}"><header><h3>${esc(b.title)}</h3><button class="tool" data-tv="${k}">${ic('play',14)}TV</button><button class="ink" aria-label="Another colour" title="Another colour"></button></header><div class="plot"><p class="none">Loading...</p></div></section>`).join('')}</div></div>`);
 $$('[data-tv]').forEach(b=>b.onclick=()=>tv(+b.dataset.tv));
 const el=$('#desk .grid');S.boards.forEach(async(b,k)=>{const at=el.querySelector(`[data-b="${k}"]`);at.querySelector('.ink').onclick=()=>{b.ink=((b.ink||0)+1)%3;save();at.className=`board ink${b.ink} ${b.big?'wide':''}`};
  let r;try{r=await ask(1,b.sql)}catch(e){r={error:e.message}}at.querySelector('.plot').innerHTML=r.error?`<p class="none">This board needs a new query: ${esc(r.error)}</p>`:chart(r,b)})}
addEventListener('pointerover',e=>{const c=e.target.dataset?.cap;if(c)e.target.closest('.plot').querySelector('.cap').textContent=c});

/* The TV in the hall: one board at a time, as big as the screen, and on to the next one. */
const BELOW=['BREAKS ARE HOLY.','OVER 20 KG: TWO PEOPLE. OR ONE BRAM.','THE CAT IS NOT A BOX.','DRINK SOMETHING.','THE COLD STORE DOOR STICKS. PUSH.','GOOD WORK. ALL OF YOU.'];
let channel;
function tv(k){
 clearTimeout(channel);let n=0;const off=()=>{clearTimeout(channel);removeEventListener('keydown',key);cover();boards()},key=e=>{if(e.key==='Escape')off();else if(e.key==='ArrowRight')show(1)};addEventListener('keydown',key);
 const show=async step=>{k=(k+step+S.boards.length)%S.boards.length;const b=S.boards[k];let r;try{r=await ask(1,b.sql)}catch(e){r={error:e.message}}if(S.app!=='Boards'||S.scene!=='desk')return removeEventListener('keydown',key);
  cover('tv',`<div class="screen ink${b.ink||0}"><header><h2>${esc(b.title)}</h2><span class="live">LIVE</span><time>${date(today(),SHORT)}, ${time()}</time></header><div class="plot">${r.error?`<p class="none">${esc(r.error)}</p>`:chart(r,b)}</div><footer><p>${BELOW[n++%BELOW.length]}</p>${S.boards.length>1?'<button class="alt" id="next">Next board</button>':''}<button class="alt" id="off">Turn off the TV</button></footer></div>`);
  $('#off').onclick=off;if($('#next'))$('#next').onclick=()=>show(1);clearTimeout(channel);if(S.boards.length>1&&!calm)channel=setTimeout(()=>$('.screen')&&show(1),12000)};show(0)}

/* ---------- Settings: the laptop itself ---------- */
$('#gear').onclick=()=>settings();
function settings(){
 if(!['desk','work'].includes(S.scene)||S.last&&S.left>0&&!S.crisis)return;clearInterval(tick);S.scene='desk';S.app='Settings';cover();
 const t=document.documentElement.dataset.theme||'auto',shop=[['','Standard'],...SHOP.wallpapers.map(x=>[x.id,x.name,x.image])];
 win('settings','Settings',`<div class="scr"><h2>Settings</h2><h3>Appearance</h3><div class="tones">${[['light','Light','sun'],['dark','Dark','moon'],['auto','Same as my computer','settings']].map(([k,n,i])=>`<button class="chip ${k===t?'on':''}" data-theme-pick="${k}">${ic(i,15)}${n}</button>`).join('')}</div>
 <h3>Wallpaper</h3><div class="walls">${shop.map(([k,n,pic])=>{const mine=!k||S.bought.includes(k);return`<button data-w="${k}" class="${S.wall===k?'on':''}" ${mine?'':'disabled'}><span class="${k?'':'plainwall'}">${!mine?ic('lock',18):pic?`<img src="${esc(pic)}" alt="" loading="lazy">`:''}</span>${mine?n:'On payday, maybe'}</button>`}).join('')}</div>
 <h3>How you write</h3><p>Your answers are sent as soon as they're right. This is how they sound.</p><div class="tones">${TONES.map(([t],n)=>`<button class="chip ${n===(S.tone||0)?'on':''}" data-tone="${n}">${t}</button>`).join('')}</div>
 <h3>Your signature</h3><p>It goes under every mail you send.</p><textarea id="sign" maxlength="160" rows="4" aria-label="Your signature">${esc(signature())}</textarea>
 <h3>Sound</h3><div class="tones"><button class="chip ${quiet?'':'on'}" id="mute">${ic(quiet?'volume-x':'volume-2',15)}${quiet?'Off':'On'}</button></div></div>`);
 $$('[data-theme-pick]').forEach(b=>b.onclick=()=>{const k=b.dataset.themePick;if(k==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=k;try{k==='auto'?localStorage.removeItem(KEY+'-theme'):localStorage.setItem(KEY+'-theme',k)}catch{}settings()});
 $$('[data-w]').forEach(b=>b.onclick=()=>{S.wall=b.dataset.w;save();settings()});
 $$('[data-tone]').forEach(b=>b.onclick=()=>{S.tone=+b.dataset.tone;save();$$('[data-tone]').forEach(x=>x.classList.toggle('on',x===b))});$('#sign').oninput=e=>{S.sign=e.target.value;save()};
 $('#mute').onclick=()=>{quiet=!quiet;try{localStorage.setItem(KEY+'-quiet',quiet?'1':'0')}catch{}ping();settings()}}
async function again(){S=fresh((S.branch+1)%BRANCH.length,S.run+1);saved=false;await story();save();go('desk')}
async function story(){await stocked();const r=await fetch(`story/month${S.month}.json`);if(!r.ok)throw Error('No story for this month');M=await r.json();Object.assign(M,by(M.variants||[])?.month);await openExchange()}
async function ahead(){                                          // builds the next month's warehouse while you look at your payslip
 if(S.month>=LAST_MONTH)return;try{const m=await(await fetch(`story/month${S.month+1}.json`)).json();await call('build',[S.branch,m.days[0],S.name].join('|'),S.branch,m.days[0],S.name,!!m.limited)}catch{}}
async function nextMonth(){                                      // the calendar turns: a clean desk, but everybody remembers
 S.crises[S.month]=S.crisis;Object.assign(S,{month:S.month+1,used:0,mins:0,last:false,left:null,crisis:null,paid:null,facts:null,urgent:null,pop:null,open:null,app:'Mail',late:[],scene:'desk'});
 await story();save();open(1).catch(()=>{});go('desk');bell2()}

/* ---------- scenes ---------- */
const dark=()=>document.documentElement.dataset.theme?document.documentElement.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
$('#theme').onclick=()=>{const t=dark()?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem(KEY+'-theme',t)}catch{}status()};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>M&&status());
const logo='<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8"/><circle cx="16" cy="16" r="8.4"/><path d="M16 4.6v5M16 22.4v5M4.6 16h5M22.4 16h5"/><path class="needle" d="M21.8 10.2 17.3 22l-1.9-5.4-5.4-1.9z"/></svg>';
const scenes={
title(){const n=new Date;$('#desk').innerHTML='';                 // only for a career that is already going
 cover('lock',`<p class="day">${n.toLocaleDateString('en-GB',LONG)}</p><p class="big">${n.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</p><div class="login">${ava('me',92)}<h1>Nolan's Join</h1><p>${esc(S.name)}, South-East, ${branch()}</p><button data-go id="start">Continue as ${esc(first())}</button><button class="plain" id="again">Start a new career</button></div>`,()=>{open(S.last?2:1).catch(()=>{});go(S.scene)});
 $('#again').onclick=e=>{if(!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent='Really? This deletes your saved career';return}S=fresh();saved=false;story().then(()=>{save();go('desk')})}},
hr(){inbox('Mail','hello');S.scene='hr';save();
 cover('sign modal',`<div class="card split people"><div class="brand">${logo}<h2>Welcome to South-East, ${branch()}</h2><p>${S.run>1?'Nobody here has heard about your last job. Yet.':'We move things. Mostly on time.'}</p><dl><dt>Position</dt><dd>Intern, Data</dd><dt>First day</dt><dd>${date(M.calendar[0],LONG)} 2026</dd><dt>Salary</dt><dd>${euro(M.salary)} a month</dd></dl></div>
 <form id="hr"><h3>Complete your personnel file</h3><p>Fields may not be left blank. This has been a problem.</p><label for="hr-name">Full name</label><input id="hr-name" maxlength="24" required pattern=".*\\S.*" autocomplete="off" placeholder="Robin Peeters" value="${esc(S.name)}"><fieldset><legend>Profile picture</legend><div class="faces">${ME.map((_,i)=>`<label><input type="radio" name="face" value="${i}" aria-label="Colour ${i+1}" ${i===S.face&&!S.photo?'checked':''}><span></span></label>`).join('')}<label class="up"><input type="file" id="photo" accept="image/*" aria-label="Upload your own picture"><span></span></label></div><small>Your picture stays on this device.</small></fieldset><button>Sign the contract</button><button type="button" class="plain" id="later">Back to the mail</button></form></div>`);
 const faces=()=>{const keep=[S.face,S.photo];$$('.faces input[type=radio]+span').forEach((s,n)=>{S.face=n;S.photo='';s.innerHTML=ava('me',52)});[S.face,S.photo]=keep;$('.up span').innerHTML=S.photo?ava('me',52):`<span class="ava" style="--s:52px">${ic('camera',22)}</span>`;$('.up').classList.toggle('on',!!S.photo)};faces();
 $('#later').onclick=()=>go('desk');
 $('#hr').oninput=e=>{if(e.target.id==='hr-name')S.name=e.target.value;if(e.target.name==='face'){S.face=+e.target.value;S.photo=''}save();faces()};
 $('#photo').onchange=e=>{const f=e.target.files[0];if(!f)return;const u=URL.createObjectURL(f),m=new Image;m.onload=()=>{const c=document.createElement('canvas');c.width=c.height=256;const s=Math.min(m.width,m.height);c.getContext('2d').drawImage(m,(m.width-s)/2,(m.height-s)/2,s,s,0,0,256,256);S.photo=c.toDataURL('image/jpeg',.85);URL.revokeObjectURL(u);$$('.faces input[type=radio]').forEach(r=>r.checked=false);save();faces()};m.onerror=()=>URL.revokeObjectURL(u);m.src=u};
 $('#hr').onsubmit=e=>{e.preventDefault();S.name=S.name.trim();saved=true;if(!signed())S.finished.push('hello');S.open=null;open(1).catch(()=>{});go('badge')}},
badge(){good();cover('sign',`<div class="pass"><header>${logo}<b>South-East</b><span>${branch()}</span></header>${ava('me',128)}<h2>${esc(S.name)}</h2><p>Intern, Data</p><footer><span>Data</span><span>No. 907</span></footer></div><button data-go>Back to your inbox</button>`,()=>{S.app='Mail';go('desk')})},
desk(){S.app==='Tools'?toolbox():S.app==='Boards'?boards():S.app==='Settings'?settings():S.app==='People'?file():S.app==='Web'?web():inbox(S.app==='Chat'?'Chat':'Mail')},
work(){const i=S.open&&item(S.open);i&&!i.asks?go('desk'):work(i||undefined)},
call(extra=''){$('#toasts').innerHTML='';const i=crisis(),pal=S.friend&&i.friends?.[S.friend],near=adult()?HOMES[S.home].minutes||0:0,min=Math.max(5,i.minutes+(pal?3:0)+near+S.mins);ring();S.pool=null;open(2).then(()=>M.pool&&one(2,M.pool.sql)).then(v=>{if(M.pool){S.pool=M.pool.steps.filter(x=>v>=x).length;save()}}).catch(()=>{});S.app='Mail';win('mail','Mail',`<div class="two reading"><article>${letter(i)}</article></div>`);
 cover('call',`<div class="card small">${extra?`<p class="warn">${ic('triangle-alert')}${extra}</p>`:''}<div class="pulse">${ava(i.from,112)}</div><h2>${nameOf(i.from)}</h2><p>Incoming call</p><p class="quote">${i.call}</p>${pal?`<p class="pal">${ava(S.friend,30)}<span>${pal} <b>3 minutes extra.</b></span></p>`:''}${near?`<p class="pal">${ic('house',22)}<span>You live around the corner, so you were here first. <b>${near} minutes extra.</b></span></p>`:''}${S.mins<0?`<p class="warn">${ic('clock',18)}It's been one of those months outside work as well. ${plural(-S.mins,'minute')} less.</p>`:''}<p>You have ${min} minutes. The clock starts when you answer.</p><button data-go class="green">${ic('phone')}Answer</button></div>`,()=>{S.left=min*60;S.open=i.id;save();go('work')})},
outcome(){const i=crisis(),made=S.crisis==='made';made?good():buzz();$('#desk').innerHTML='';
 cover('call',`<div class="card small">${ava(i.from,112)}<h2>${say(txt(made?i.good:i.bad))}</h2><p>Call ended at ${hm(due()-(made?1:0))}</p><p class="quote">${say(txt(made?i.made:i.missed))}</p><button data-go>Shut down and go home</button></div>`,()=>{pay(made);go('night')})},
night(){const n=M.night;ahead();$('#desk').innerHTML='';cover('lock night',`<p class="day">${date(n.date,LONG)}</p><p class="big">${n.time}</p><div class="note"><span class="ava" style="--s:40px">${ic('file-text',20)}</span><span><b>${n.from}: ${n.subject}</b>${n.body.map(l=>`<code>${l}</code>`).join('')}</span></div><p class="think">${say(txt(n.line))}</p><button data-go>Next morning</button>`,()=>go('payday'));setTimeout(()=>S.scene==='night'&&ping(),900)},
payday(){cover();S.app='People';const p=S.paid;ping();
 win('people','HR portal',`${hrbar}<div class="scr"><div class="slip"><header>${logo}<span><b>Payslip, ${date(M.payday,{month:'long',year:'numeric'})}</b><small>South-East Logistics &amp; Warehousing, ${branch()}</small></span></header><div class="me">${ava('me',48)}<span><b>${esc(S.name)}</b><small>${M.role}</small></span></div><table>${p.rows.map(([a,b])=>`<tr><td>${a}</td><td>${euro(b)}</td></tr>`).join('')}<tr><td>${costs().length?'Left for you':'Paid to you'}</td><td>${euro(p.total)}</td></tr></table>${S.warnings.length?`<p class="warn">${ic('triangle-alert')}Written warnings: ${S.warnings.length} of 3.</p>`:''}</div><div class="acts"><button id="nx">Treat yourself</button></div></div>`);$('#nx').onclick=()=>go('shop')},
shop(){web('')},
promotion(){good();const n=by(M.promotion);$('#desk').innerHTML='';cover('sign',`<div class="pass"><header>${logo}<b>South-East</b><span>${branch()}</span></header>${ava('me',128)}<h2>${esc(S.name)}</h2><p>${n.role}</p><footer><span>Data</span><span>No. 907</span></footer></div><p class="think">${say(n.text)}</p><button data-go>${n.button}</button>`,()=>go('end'))},
end(){const n=by(M.end),more=S.month<LAST_MONTH;$('#desk').innerHTML='';cover('lock',`<p class="day">${date(n.date,LONG)}</p><p class="big">${n.time}</p><div class="note">${ava(n.from,40)}<span><b>${nameOf(n.from)}</b>${say(n.text)}</span></div><p class="think">${more?n.think||'':`${M.epilogue?n.think:`You made it through ${M.name}. The next month is not built yet, and your career is saved. You can also start again at another branch, with a different warehouse.`}`}</p><button data-go>${more?'Go to work':M.epilogue?'Go to work':'Start at another branch'}</button>`,()=>more?nextMonth():M.epilogue?go('epilogue'):again())},
epilogue(){                                                      // what became of everybody, one page at a time, and then the card
 const l=M.epilogue.filter(p=>met(p.if)),n=Math.min(S.page.epilogue||0,l.length),p=l[n],next=()=>{S.page.epilogue=n+1;go('epilogue')};$('#desk').innerHTML='';
 if(p)return cover('lock',`<p class="day">${p.day}</p>${p.card?`<div class="card small lastcard">${ic('cat',40)}<p>${say(p.card)}</p></div>`:''}<div class="tale">${p.text.filter(x=>met(x.if)).map(x=>`<p>${say(x.text||x)}</p>`).join('')}</div><button data-go>${p.button||'Go on'}</button>`,next);
 good();cover('lock',`<div class="login">${logo}<h1>Nolan's Join</h1><p>${esc(S.name)}, CTO, South-East, ${branch()}<br>${plural(Object.keys(S.solved).length,'question')} answered, ${plural(S.things.length,'thing')} in your drawer, one cat.</p><p>Thank you for reading to the end.</p><button data-go>Start again at another branch</button><button class="plain" id="reread">Read the last pages again</button></div>`,again);$('#reread').onclick=()=>{S.page.epilogue=0;go('epilogue')}},
fired(){buzz();$('#desk').innerHTML='';cover('lock off',`<div class="login">${ic('lock',44)}<h1>Your account has been disabled</h1><p>Reason: ${S.why||'three written warnings'}.</p><p>HR would like a quick chat. 15 minutes, no agenda, and two people have already accepted. The farewell email says ${esc(first())} is pursuing new opportunities.</p><button data-go>Start again at another branch</button></div>`,again)}
};
function pay(made){if(S.paid)return;const rows=[[M.role+', base salary',M.salary],[`Bonus: ${plural(daysLeft(),'workday')} to spare`,daysLeft()*PER_DAY]];if(solved())rows.push([`Bonus: ${plural(solved(),'urgent case')} solved in time`,solved()*M.urgent.bonus]);if(made)rows.push(['Bonus: '+crisis().bonus,FULL]);if(M.pool&&S.flags.includes('pool'+S.pool))rows.push([M.pool.name,M.pool.prize]);rows.push(...costs());const total=rows.reduce((t,r)=>t+r[1],0);S.paid={rows,total};S.money+=total;save()}
function go(s,arg){clearInterval(tick);calendar();$('#toasts').innerHTML='';if(s!=='title'){S.scene=s;save()}$('#game').dataset.scene=s;scenes[s](arg);status()}
$('#task').onclick=e=>{const a=e.target.closest('button')?.dataset.a;if(!a||!['desk','work'].includes(S.scene))return;if(S.last&&S.left>0&&!S.crisis){if(a!=='Query')toast(ava(crisis().from,36),nameOf(crisis().from),crisis().hush);return}
 clearInterval(tick);if(a==='Query'){const i=S.open&&item(S.open);return work(S.app!=='Query'&&i?.asks&&!done(i)&&!late(i)&&!i.game&&trail(i).end==='asks'?i:undefined)}a==='People'?file():a==='Web'?web():a==='Tools'?toolbox():a==='Boards'?boards():inbox(a)};
addEventListener('resize',()=>M&&status());
(async()=>{
 try{await story()}catch{$('#load').hidden=false;$('#load').textContent='The story could not be loaded. Open the game through a web server, not as a file.';return}
 if(S.name&&S.scene!=='hr'&&!signed()){S.finished.unshift('hello');S.read.push('hello');S.known.push('hello');S.got.hello='1 Sept|08:30'} // careers from before the HR mail
 if(S.sent===null)S.sent=Object.fromEntries(S.finished.map(id=>[id,0])); // and from before you could write back
 go(saved&&S.name?'title':S.scene==='hr'?'hr':'desk');call('tables').catch(()=>{})})();
