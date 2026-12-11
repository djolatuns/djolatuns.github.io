const { chromium } = require('playwright');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const browser=await chromium.launch({headless:true});
 let lastError=null,passed=null;
 for(let attempt=1;attempt<=12&&!passed;attempt++){
  const page=await browser.newPage();
  try{
   const failed=[];
   page.on('requestfailed',r=>failed.push(r.url()+': '+(r.failure()?.errorText||'request failed')));
   page.on('pageerror',e=>failed.push('page error: '+e.message));
   page.on('console',m=>{if(m.type()==='error')failed.push('console: '+m.text())});
   const response=await page.goto('https://djolatuns.github.io/?smoke='+Date.now(),{waitUntil:'domcontentloaded',timeout:45000});
   if(!response||response.status()!==200) throw new Error('Homepage HTTP '+(response?.status()||'unavailable'));
   await page.waitForTimeout(1200);
   const title=await page.title();
   if(!/olatuns/i.test(title)) throw new Error('Unexpected page title: '+title);
   const deepLinkPage=await browser.newPage();
   await deepLinkPage.goto('https://djolatuns.github.io/?page=community&smoke='+Date.now(),{waitUntil:'domcontentloaded',timeout:45000});
   await deepLinkPage.waitForTimeout(500);
   const activePage=await deepLinkPage.locator('section.page.active').getAttribute('id');
   if(activePage!=='community') throw new Error('Community notification deep link did not open the Community page.');
   const body=await page.locator('body').innerText();
   if(/Ideas\. People\. Possibilities\.|YOUR NEW DIGITAL SPACE/i.test(body)) throw new Error('An old starter template is still being served');
   for(const asset of ['styles.css','app-core.js','app-cloud.js','manifest.webmanifest','icon.svg']){
    const res=await page.request.get('https://djolatuns.github.io/'+asset+'?smoke='+Date.now());
    if(!res.ok()) throw new Error('Required asset failed: '+asset+' HTTP '+res.status());
   }
   const coreSource=await (await page.request.get('https://djolatuns.github.io/app-core.js?smoke='+Date.now())).text();
   const experienceSource=await (await page.request.get('https://djolatuns.github.io/app-experience.js?smoke='+Date.now())).text();
   const swSource=await (await page.request.get('https://djolatuns.github.io/sw.js?smoke='+Date.now())).text();
   if(!await page.locator('#appStartup img').count()||!await page.locator('#authGate').isVisible()||!await page.locator('#loginForm').isVisible()){
    const state=await page.locator('#authGate').evaluate(el=>({display:getComputedStyle(el).display,inline:el.getAttribute('style'),body:document.body.className,startup:getComputedStyle(document.getElementById('appStartup')).display}));
    throw new Error('Branded app shell or member sign-in screen is missing. UI='+JSON.stringify(state)+'; browser errors='+failed.slice(-8).join(' | '));
   }
    if(!await page.locator('#messagesPanel').count()||!await page.locator('#messengerSearchForm').count()||!await page.locator('#conversationList').count()||!await page.locator('#messageThread').count()) throw new Error('Private one-to-one Messenger interface is missing');
    if(body.includes('OLATUNS AI')) throw new Error('Removed AI mode is still visible');
    if(!experienceSource.includes('searchMessengerMembers')||!experienceSource.includes('postgres_changes')||!experienceSource.includes('start_direct_conversation')) throw new Error('Private chat search or realtime chat support is missing');
    if(!await page.locator('#voiceRecordButton').count()||!await page.locator('#voicePreviewAudio').count()||!experienceSource.includes('MediaRecorder')||!experienceSource.includes('sendVoiceMessage')||!experienceSource.includes('private-voice-messages')||!experienceSource.includes('createSignedUrl')) throw new Error('Private voice recording, upload or playback support is missing');
   if(!experienceSource.includes("const OLATUNS_APP_VERSION='2026.12.08.1'")) throw new Error('App version label is missing or stale');
   if(!swSource.includes('olatuns-shell-v59')||!swSource.includes('styles.css?v=26')||!swSource.includes('app-core.js?v=15')||!swSource.includes('app-cloud.js?v=28')||!swSource.includes('app-experience.js?v=15')) throw new Error('Service worker cache references are stale');
   const cloudSource=await (await page.request.get('https://djolatuns.github.io/app-cloud.js?smoke='+Date.now())).text();
   if(!cloudSource.includes('persistSession:true')||!cloudSource.includes('autoRefreshToken:true')) throw new Error('Persistent sign-in session configuration is missing');
   if(/turnstile|captcha|cf-turnstile/i.test(cloudSource)||await page.locator('#authTurnstile, #authCaptchaRetry, .cf-turnstile').count()) throw new Error('Cloudflare verification is still present despite being disabled.');
   if(!cloudSource.includes('resetCloudProfile')||!cloudSource.includes("username_available")) throw new Error('Live account protections are not updated yet');
   if(!cloudSource.includes('submitCommunityComment')||!cloudSource.includes('toggleCommunityFollow')) throw new Error('Live community comments/follows code is not updated yet');
   if(!cloudSource.includes('video/webm')||!cloudSource.includes('postvideo')) throw new Error('Live community video upload/playback code is not updated yet');
   if(!await page.locator('#followStats').count()) throw new Error('Live profile follower statistics are missing');
   const primaryNav=page.locator('.primary-nav button, .primary-nav a');
   if(await primaryNav.count()!==6) throw new Error('Compact primary navigation must contain six destinations.');
   for(const target of ['home','mixtapes','discover','community','profile']) if(!await page.locator('.primary-nav [data-page="'+target+'"]').count()) throw new Error('Primary navigation is missing '+target+'.');
   if(!await page.locator('.primary-nav [data-page="bookings"]').count()) throw new Error('Primary navigation is missing the in-app Bookings page.');
   await deepLinkPage.goto('https://djolatuns.github.io/?page=bookings&smoke='+Date.now(),{waitUntil:'domcontentloaded',timeout:45000});
   await deepLinkPage.waitForTimeout(300);
   if(await deepLinkPage.locator('section.page.active').getAttribute('id')!=='bookings') throw new Error('Bookings navigation did not open the in-app booking page.');
   if(await deepLinkPage.locator('#authGate').isVisible()) throw new Error('Public booking page incorrectly requires member sign-in.');
   if(await deepLinkPage.locator('.primary-nav').isVisible()) throw new Error('The bottom navigation should be hidden on the dedicated booking page.');
   if(!await deepLinkPage.locator('.menu-trigger').isVisible()) throw new Error('The main app menu should remain available on the booking page.');
   if(!await deepLinkPage.locator('#inAppBookingForm').count()||!await deepLinkPage.locator('#appBookingName').isVisible()||!await deepLinkPage.locator('#appBookingDate').isVisible()||!await deepLinkPage.locator('#appBookingLocation').isVisible()) throw new Error('In-app booking form is missing required customer fields.');
   if(!await deepLinkPage.locator('#appBookingSubmit').isVisible()) throw new Error('In-app booking submission button is missing.');
   if(!(await deepLinkPage.locator('#bookings').innerText()).includes('Pricing is discussed directly.')) throw new Error('In-app booking pricing guidance is missing.');

   const pages=await page.locator('section.page').evaluateAll(nodes=>nodes.map(n=>n.id));
   const expected=['home','mixtapes','discover','community','bookings','profile','about'];
   for(const id of expected){
    if(!pages.includes(id)) throw new Error('Missing app page: '+id);
    await deepLinkPage.goto('https://djolatuns.github.io/?page='+encodeURIComponent(id)+'&smoke='+Date.now(),{waitUntil:'domcontentloaded',timeout:45000});
    await deepLinkPage.waitForTimeout(180);
    const active=deepLinkPage.locator('section.page.active');
    if(await active.getAttribute('id')!==id) throw new Error('App page failed to open: '+id);
    const authVisible=await deepLinkPage.locator('#authGate').isVisible();
    if(id!=='bookings'&&authVisible){
     if(!await deepLinkPage.locator('#loginForm').isVisible()) throw new Error('Protected page did not show the sign-in screen: '+id);
    }else{
     const visibleText=(await active.innerText()).trim();
     if(visibleText.length<35) throw new Error('App page is effectively blank: '+id);
    }
   }
   const panelIds=await page.locator('.experience-panel').evaluateAll(nodes=>nodes.map(n=>n.id));
   for(const id of panelIds){
    const route=id+'Page';
    await deepLinkPage.goto('https://djolatuns.github.io/?page='+encodeURIComponent(route)+'&smoke='+Date.now(),{waitUntil:'domcontentloaded',timeout:45000});
    await deepLinkPage.waitForTimeout(150);
    const active=await deepLinkPage.locator('section.page.active').getAttribute('id');
    if(active!==route) throw new Error('Dedicated page failed to open: '+route+' (active: '+active+')');
    const routeText=(await deepLinkPage.locator('section.page.active').innerText()).trim();
    if(routeText.length<15) throw new Error('Dedicated experience page is effectively blank: '+route);
   }
   await deepLinkPage.close();
   const css=await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor);
   if(!css||css==='rgba(0, 0, 0, 0)'||css==='rgb(255, 255, 255)') throw new Error('App stylesheet did not apply a dark background: '+css);
   for(const [path,marker] of [['admin.html','pinForm'],['admin-upload.html','uploadPinForm']]){
    const res=await page.request.get('https://djolatuns.github.io/'+path+'?smoke='+Date.now());
    if(!res.ok()) throw new Error(path+' failed: HTTP '+res.status());
    const html=await res.text();
    if(!html.includes(marker)||html.includes('mfa.')) throw new Error(path+' is not serving the new administrator PIN security page.');
   }
   const bookingResponse=await page.request.get('https://djolatuns.github.io/booking.html?smoke='+Date.now());
   if(!bookingResponse.ok()) throw new Error('Public booking page failed: HTTP '+bookingResponse.status());
   const bookingHtml=await bookingResponse.text();
   if(!bookingHtml.includes("location.replace('./?page=bookings')")||bookingHtml.includes('class="app-nav"')) throw new Error('Legacy booking URL must redirect into the app without a second navigation bar.');
   const downloadResponse=await page.request.get('https://djolatuns.github.io/download.html?smoke='+Date.now());
   if(!downloadResponse.ok()) throw new Error('APK download guide failed: HTTP '+downloadResponse.status());
   const downloadHtml=await downloadResponse.text();
   if(!downloadHtml.includes('Add to Home screen')||!downloadHtml.includes('manifest.webmanifest')) throw new Error('PWA installation instructions are missing.');
   const adminResponse=await page.request.get('https://djolatuns.github.io/admin.html?smoke='+Date.now());
   if(!adminResponse.ok()) throw new Error('Admin dashboard page failed: HTTP '+adminResponse.status());
   const adminHtml=await adminResponse.text();
   if(!/noindex,nofollow/i.test(adminHtml)) throw new Error('Admin dashboard is missing noindex protection.');
   for(const feature of ['Administrator Control Centre','OFFICIAL_ADMIN_EMAIL','admin_users','adminPinCall','pinForm','changePinForm','functions/v1/admin-pin','15*60*1000','Member directory','Bookings','Community review','Announcements','Support requests','Payment transactions','Administrator activity','data-tab="growth"','id="growth"','admin_growth_summary']){
    if(!adminHtml.includes(feature)) throw new Error('Admin control centre check failed: missing '+feature);
   }
   const uploadResponse=await page.request.get('https://djolatuns.github.io/admin-upload.html?smoke='+Date.now());
   if(!uploadResponse.ok()) throw new Error('Mixtape studio failed: HTTP '+uploadResponse.status());
   const uploadHtml=await uploadResponse.text();
   for(const feature of ['OFFICIAL_ADMIN_EMAIL','admin_users','adminPinCall','uploadPinForm','functions/v1/admin-pin','15*60*1000']){
    if(!uploadHtml.includes(feature)) throw new Error('Mixtape studio security check failed: missing '+feature);
   }
   const manifest=await page.request.get('https://djolatuns.github.io/manifest.webmanifest?smoke='+Date.now());
   const data=await manifest.json();
   if(data.name!=='DJ Olatuns App') throw new Error('Incorrect PWA manifest name');
   if(failed.length) throw new Error('Failed browser requests: '+failed.join('; '));
   passed={status:'passed',attempt,title,pages,background:css,checkedAssets:5};
  }catch(e){lastError=e;console.log('Live check attempt '+attempt+' not ready: '+e.message)}
  finally{await page.close()}
  if(!passed&&attempt<12) await sleep(10000);
 }
 await browser.close();
 if(!passed) throw lastError||new Error('Live smoke test did not pass');
 console.log(JSON.stringify(passed));
})().catch(e=>{console.error(e);process.exit(1)});
