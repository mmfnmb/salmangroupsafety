const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const FPS=15,DUR=parseFloat(process.argv[2]||20),N=Math.round(FPS*DUR);fs.mkdirSync('fr',{recursive:true});
const srv=http.createServer((q,s)=>{const f=path.join(__dirname,q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html':'text/javascript'});s.end(d)})}).listen(8777,async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});const pg=await b.newPage({viewport:{width:960,height:540}});
 pg.on('console',m=>console.log('console',m.text()));pg.on('pageerror',e=>console.log('err',e.message));
 await pg.goto('http://127.0.0.1:8777/page.html');await pg.waitForTimeout(500);
 const T=process.env.TIMES?process.env.TIMES.split(',').map(Number):null;const L=T?T.length:N;for(let k=0;k<L;k++){const i=T?Math.round(T[k]*FPS):k;await pg.evaluate(t=>setT(t),i/FPS);await pg.locator('#c').screenshot({path:`fr/${String(i).padStart(4,'0')}.png`});const _i=k;if(_i%60==0)console.log(_i)}
 await b.close();srv.close();console.log('frames done')});
