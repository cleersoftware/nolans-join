// Draws the frames of the trailer. node frames.cjs <h|v> <folder> <fps> [from] [to] [every] [offset]
// To look at single moments: node frames.cjs h /tmp/x at 3.2 9.8 15.5
const{chromium}=require('playwright'),fs=require('fs'),path=require('path');
const[form,dir,fps,...rest]=process.argv.slice(2),[w,h]=form==='v'?[1080,1920]:[1920,1080];fs.mkdirSync(dir,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>{console.log('ERROR',e.message);process.exitCode=1});
 await p.goto(`file://${path.join(__dirname,'trailer.html')}?still&w=${w}&h=${h}`);await p.evaluate(()=>ready);const c=await p.context().newCDPSession(p),LEN=await p.evaluate(()=>LEN);
 const shot=async(t,name)=>{await p.evaluate(t=>{seek(t);return new Promise(k=>requestAnimationFrame(()=>requestAnimationFrame(k)))},t);const r=await c.send('Page.captureScreenshot',{format:'jpeg',quality:94,optimizeForSpeed:true});fs.writeFileSync(path.join(dir,name),Buffer.from(r.data,'base64'))};
 if(fps==='at')for(const t of rest)await shot(+t,`${form}-${(+t).toFixed(2).padStart(5,'0')}.jpg`);
 else{const n=Math.round(LEN*fps),[from=0,to=n,every=1,off=0]=rest.map(Number);for(let k=from+off;k<Math.min(to,n);k+=every)await shot(k/fps,String(k).padStart(5,'0')+'.jpg')}
 await b.close()})();
