const {chromium}=require(process.env.SITE+'/node_modules/playwright');
const fs=require('fs'), path=require('path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:2,colorScheme:'light',locale:'en-US'});
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.hostname!='localhost')return r.abort();
  let f=path.join(process.env.SITE,'dist',decodeURIComponent(u.pathname));
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory()) f+='/index.html';
  if(!fs.existsSync(f))return r.abort();
  await r.fulfill({path:f});
 });
 const load=async href=>{await p.goto('http://localhost/'+href); await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1700)};
 const shot=async n=>p.screenshot({path:'assets/'+n+'.png'});
 await load('');
 await p.addStyleTag({content:'.logo-cursor{animation:none!important;opacity:1!important}'});
 await shot('home');
 }finally{await browser.close()}
})()
