/* The calculator: a small window beside your work. It reads sums the way you'd write them: 1,234.50 x 3, 200 + 21%, (4 - 1)^2 */
function sum(text){                                               // its own little reader, so nothing that somebody types is ever run as code
 const t=String(text).toLowerCase().replace(/[€\s_]/g,'').replace(/[×x]/g,'*').replace(/[÷:]/g,'/').replace(/−/g,'-').replace(/\*\*/g,'^')
  .replace(/\d[\d.,]*/g,n=>/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(n)?n.replace(/,/g,''):/^\d{1,3}(\.\d{3})+,\d*$/.test(n)?n.replace(/\./g,'').replace(',','.'):/^\d+,\d+$/.test(n)?n.replace(',','.'):n);
 let k=0;const bad=()=>{throw Error('sum')},eat=c=>t[k]===c&&(k++,true);
 const atom=()=>{if(eat('(')){const v=add();if(!eat(')')&&k<t.length)bad();return v}const m=/^\d*\.?\d+|^\d+\.?/.exec(t.slice(k));if(!m)bad();k+=m[0].length;return Number(m[0])};
 const signed=()=>eat('-')?-signed():eat('+')?signed():power2(),power2=()=>{const v=atom();return eat('^')?v**signed():v};
 let share=false;                                                 // was the last number a percentage on its own? Then 200 + 21% means 21% of 200
 const part=()=>{let v=signed();share=false;while(eat('%')){v/=100;share=true}return v};
 const times=()=>{let v=part(),p=share;while(k<t.length){if(eat('*'))v*=part(),p=false;else if(eat('/')){const d=part();if(d===0)throw Error('zero');v/=d;p=false}else if(t[k]==='(')v*=part(),p=false;else break}share=p;return v};
 const add=()=>{let v=times();while(k<t.length){const minus=t[k]==='-';if(!eat('+')&&!eat('-'))break;const w=times();v+=(minus?-1:1)*(share?v*w:w)}share=false;return v};
 if(!t)return null;const v=add();if(k<t.length||!isFinite(v))bad();return Math.round(v*1e10)/1e10}
if(typeof module!=='undefined')module.exports={sum};

let calc=null;                                                   // where it is and what it has worked out, as long as it's open
const wrote=v=>v.toLocaleString('en-GB',{maximumFractionDigits:8});
function calculator(open=!calc){
 $('#calc')?.remove();if(!open){calc=null;$('#sums').setAttribute('aria-expanded',false);return}
 calc=calc||{tape:[]};const el=document.createElement('section');el.id='calc';el.setAttribute('aria-label','Calculator');
 const KEYS=['C','(',')','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','%','='];
 el.innerHTML=`<header><b>Calculator</b><button id="calcx" aria-label="Close the calculator">${ic('x',16)}</button></header><ol id="tape" aria-label="What you worked out"></ol><input id="calcin" aria-label="Your sum" placeholder="0" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="120"><output id="calcout" for="calcin"></output><div class="keys">${KEYS.map(k=>`<button data-key="${k}" class="${/[\d.]/.test(k)?'':k==='='?'eq':'op'}" ${k==='C'?'aria-label="Clear"':k==='÷'?'aria-label="Divide"':k==='×'?'aria-label="Times"':k==='−'?'aria-label="Minus"':''}>${k}</button>`).join('')}</div>`;
 $('#game').append(el);$('#sums').setAttribute('aria-expanded',true);const x=$('#calcin'),out=$('#calcout');
 const tape=()=>{$('#tape').innerHTML=calc.tape.slice(-20).map(([a,b])=>`<li><button data-take="${b}" title="Use this">${esc(a)} = <b>${wrote(b)}</b></button></li>`).join('');$('#tape').scrollTop=1e6;el.querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>put(b.dataset.take))};
 const show=()=>{try{const v=sum(x.value);out.textContent=v===null||/^[\d.,\s]*$/.test(x.value)?'':'= '+wrote(v)}catch(e){out.textContent=e.message==='zero'?'You can\'t divide by zero. Kevin has tried.':''}};
 const put=t=>{const a=x.selectionStart??x.value.length,b=x.selectionEnd??a;x.setRangeText(t,a,b,'end');show();if(!small())x.focus()};
 const done2=()=>{let v;try{v=sum(x.value)}catch(e){if(e.message!=='zero')out.textContent='That isn\'t a sum yet.';return}if(v===null)return;if(!/^[\d.,\s]*$/.test(x.value))calc.tape.push([x.value.trim(),v]);x.value=String(v);tape();show();x.setSelectionRange(x.value.length,x.value.length)};
 calc.put=put;x.oninput=show;x.onkeydown=e=>{if(e.key==='Enter'||e.key==='='){e.preventDefault();done2()}else if(e.key==='Escape'){e.stopPropagation();calculator(false)}};
 el.querySelectorAll('[data-key]').forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>{const k=b.dataset.key;if(k==='=')done2();else if(k==='C'){x.value='';show()}else put(k)}});
 $('#calcx').onclick=()=>calculator(false);
 const place=()=>{if(small()||!calc.at)return;const g=$('#game').getBoundingClientRect();el.style.left=Math.max(0,Math.min(g.width-el.offsetWidth,calc.at[0]))+'px';el.style.top=Math.max(34,Math.min(g.height-60,calc.at[1]))+'px';el.style.right='auto'};
 el.querySelector('header').onpointerdown=e=>{if(small()||e.target.closest('button'))return;const h=e.currentTarget,b=el.getBoundingClientRect(),g=$('#game').getBoundingClientRect(),dx=e.clientX-b.left,dy=e.clientY-b.top;h.setPointerCapture(e.pointerId);h.onpointermove=m=>{calc.at=[m.clientX-g.left-dx,m.clientY-g.top-dy];place()};h.onpointerup=()=>h.onpointermove=null};
 tape();show();place();if(!small())x.focus()}
/* With the calculator open, a click on a number in a result puts it into your sum. */
document.addEventListener('click',e=>{const c=calc&&e.target.closest?.('.res td.num');if(c&&!String(getSelection()))calc.put(c.textContent.trim())});
