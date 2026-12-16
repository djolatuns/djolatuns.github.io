const SUPABASE_URL='https://tiqracqtgggoctyvtuqo.supabase.co';
const SUPABASE_KEY='sb_publishable_9UYttF-UC-2xgb6KBYBvLQ_4rCob3LO';
const cloud=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage}});
let cloudUser=null,cloudProfile=null,coverSelected=null,profileFileSelected=null;
let accountSetupPromise=null;
let isOlatunsAdmin=false,cloudPosts=[],cloudLikeIds=new Set(),selectedCommunityFile=null;
function authMsg(t){document.getElementById('authMessage').textContent=t||''}
function showLogin(){document.getElementById('loginForm').style.display='block';document.getElementById('signupForm').style.display='none';document.getElementById('recoveryForm').style.display='none';document.getElementById('authTitle').textContent='Welcome back.';}
function showSignup(){document.getElementById('loginForm').style.display='none';document.getElementById('signupForm').style.display='block';document.getElementById('recoveryForm').style.display='none';document.getElementById('authTitle').textContent='Join Olatuns.';authMsg('');}

document.getElementById('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const identity=document.getElementById('loginIdentity').value.trim(),password=document.getElementById('loginPassword').value;
 if(!identity.includes('@')){authMsg('Please sign in using your email address. Username is your public handle.');return}
 const button=e.currentTarget.querySelector('button[type="submit"]');
 if(button.disabled)return;
 button.disabled=true;button.textContent='Signing in…';authMsg('Signing in securely…');
 try{
  const {data,error}=await cloud.auth.signInWithPassword({email:identity,password});
  if(error){authMsg(error.message);return}
  if(!data?.session){authMsg('Sign-in did not create a session. Please try again.');return}
  cloudUser=data.user||data.session.user;
  await showApp();
  if(!document.body.classList.contains('locked'))authMsg('Welcome back. You are signed in.');
 }catch(error){console.error('Sign-in failed after authentication:',error);authMsg('You are signed in, but the app could not finish loading. Please refresh once.');}
 finally{button.disabled=false;button.textContent='Sign in';}
});
document.getElementById('signupForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const form=e.currentTarget,button=form.querySelector('button[type="submit"]');
 if(button.disabled)return;
 const name=document.getElementById('signupName').value.trim(),username=document.getElementById('signupUsername').value.trim().toLowerCase(),email=document.getElementById('signupEmail').value.trim().toLowerCase(),password=document.getElementById('signupPassword').value,confirm=document.getElementById('signupConfirm').value;
 if(!name){authMsg('Please enter your display name.');return}
 if(!/^[a-z0-9_]{3,20}$/.test(username)){authMsg('Username must be 3–20 letters, numbers or underscores.');return}
 const {data:usernameAvailable,error:usernameCheckError}=await cloud.rpc('username_available',{candidate:username});
 if(usernameCheckError){authMsg('Could not verify that username. Please try again.');return}
 if(!usernameAvailable){authMsg('That username is already taken. Choose another one.');return}
 if(password.length<8){authMsg('Password must be at least 8 characters.');return}
 if(password!==confirm){authMsg('Passwords do not match.');return}
 button.disabled=true;button.textContent='Please wait…';authMsg('Connecting securely…');
 let timeoutId=null,finished=false;
 try{
  const request=cloud.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,data:{display_name:name,username}}});
  const timeout=new Promise((_,reject)=>{timeoutId=setTimeout(()=>{if(!finished)reject(new Error('SIGNUP_TIMEOUT'))},10000)});
  const result=await Promise.race([request,timeout]);finished=true;clearTimeout(timeoutId);
  const {data,error}=result;
  if(error){
   const m=String(error.message||'');
   authMsg(/already registered|already exists|user already/i.test(m)?'This email may already have an account. Try signing in or Forgot password.':/invalid email/i.test(m)?'Please enter a valid email address.':/password/i.test(m)?'Please choose a stronger password (at least 8 characters).':'Account creation failed. Please try again.');
   return
  }
  if(data.session){authMsg('Account created. Welcome to Olatuns!')}
  else{authMsg('Almost done! Check your email for the confirmation link, then sign in here.')}
 }catch(err){
  finished=true;clearTimeout(timeoutId);
  authMsg(err?.message==='SIGNUP_TIMEOUT'?'The server is taking too long to respond. Your request may still be processing—check your email before trying again.':'Connection interrupted. Check your internet and try again.');
 }finally{
  clearTimeout(timeoutId);button.disabled=false;button.textContent='Create account'
 }
});
document.getElementById('recoveryForm').addEventListener('submit',async e=>{e.preventDefault();const p=document.getElementById('recoveryPassword').value,confirm=document.getElementById('recoveryConfirm').value;if(p.length<8){authMsg('Password must be at least 8 characters.');return}if(p!==confirm){authMsg('Passwords do not match.');return}authMsg('Updating password…');const {error}=await cloud.auth.updateUser({password:p});if(error){authMsg(error.message);return}authMsg('Password updated. You can now sign in.');await cloud.auth.signOut();showLogin()});
async function forgotPassword(){
 const identity=document.getElementById('loginIdentity').value.trim();
 if(!identity.includes('@')){authMsg('Enter your email address first, then choose Forgot password.');return}
 authMsg('Sending reset email…');
 try{
  const {error}=await cloud.auth.resetPasswordForEmail(identity,{redirectTo:location.origin+location.pathname});
  authMsg(error?error.message:'If an account exists for that email, a password reset email has been sent.');
 }catch(_){authMsg('Could not send the reset email. Check your connection and try again.')}
}
function resetCloudProfile(){
 cloudProfile=null;
 user={name:'',username:'',bio:'',photo:'',cover:''};
 updateProfileUI();
 document.getElementById('profileDisplay').textContent='Member';
 document.getElementById('profileHeading').textContent='Your profile';
 document.getElementById('profileUsername').textContent='';
 document.getElementById('profileUsernameInput').value='';
 document.getElementById('profileCover').style.backgroundImage='';
 document.getElementById('profileCover').classList.remove('hascover');
 document.getElementById('profileCover').textContent='Cover photo · add yours below';
 document.getElementById('followStats').textContent='Followers 0 · Following 0';
 const followerCount=document.getElementById('followersCount');if(followerCount)followerCount.textContent='0';
 const followingCount=document.getElementById('followingCount');if(followingCount)followingCount.textContent='0';
 const followPanel=document.getElementById('followListPanel');if(followPanel)followPanel.style.display='none';
 document.getElementById('bioCard').textContent='Your bio will appear here.';
 document.getElementById('postCount').textContent='0';
 document.getElementById('likesCount').textContent='0';
}
async function signOutApp(){
 await cloud.auth.signOut();
 cloudUser=null;cloudPosts=[];cloudLikeIds=new Set();isOlatunsAdmin=false;window.olatunsAdmin=false;
 selectedCommunityFile=null;profileFileSelected=null;coverSelected=null;
 resetCloudProfile();
 const adminSection=document.getElementById('adminToolsSection');if(adminSection)adminSection.style.display='none';const growthLink=document.getElementById('growthDrawerLink');if(growthLink)growthLink.style.display='none';
 document.getElementById('announcementForm').style.display='none';
 document.getElementById('moderationSection').style.display='none';
 document.body.classList.add('locked');showLogin();authMsg('You have signed out.');
 if(typeof go==='function')go('home');
}
function profileInitials(n){return (String(n||'O').trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase()||'O')}
async function loadAdminAccountLink(){
 const section=document.getElementById('adminToolsSection');
 const status=document.getElementById('adminToolsStatus');
 if(!section||!cloudUser)return;
 section.style.display='none';
 if(status)status.textContent='Checking administrator access…';
 try{
  const {data,error}=await cloud.from('admin_users').select('user_id').eq('user_id',cloudUser.id).maybeSingle();
  if(error)throw error;
  if(!data){if(status)status.textContent='Administrator tools are not enabled for this account.';return}
  section.style.display='block';
  if(status)status.textContent='Administrator access verified.';const growthLink=document.getElementById('growthDrawerLink');if(growthLink)growthLink.style.display='flex';
 }catch(error){
  console.error('Administrator access check failed:',error);
  if(status)status.textContent='Could not verify administrator access. Refresh and try again.';
 }
}
async function loadCloudProfile(){
 if(!cloudUser)return;
 const section=document.getElementById('profileSavedSection');
 const adminSection=document.getElementById('adminToolsSection');if(adminSection)adminSection.style.display='none';
 resetCloudProfile();
 const {data,error}=await cloud.from('profiles').select('*').eq('id',cloudUser.id).maybeSingle();
 if(error){console.error(error);authMsg('Signed in, but your profile could not load. Check your connection and refresh.');return false}
 if(!data){authMsg('Your account is signed in, but its profile has not been created yet. Please contact support if this continues.');return false}
 cloudProfile=data;
 user={name:data.display_name||'',username:data.username||'',bio:data.bio||'',photo:data.avatar_path||'',cover:data.cover_photo_path||''};
 updateProfileUI();
 document.getElementById('profileDisplay').textContent=user.name||'Member';
 document.getElementById('profileHeading').textContent=user.name||'Member profile';
 document.getElementById('profileUsername').textContent=user.username?'@'+user.username:'';
 document.getElementById('profileUsernameInput').value=user.username;
 document.getElementById('profileCover').style.backgroundImage=user.cover?'url('+user.cover+')':'';
 document.getElementById('profileCover').classList.toggle('hascover',!!user.cover);
 document.getElementById('profileCover').textContent=user.cover?'':'Cover photo · add yours below';
 document.getElementById('name').value=user.name;
 document.getElementById('bio').value=user.bio;
 await loadAdminAccountLink();
 const [followers,following]=await Promise.all([
  cloud.from('community_follows').select('follower_id',{count:'exact',head:true}).eq('following_id',cloudUser.id),
  cloud.from('community_follows').select('following_id',{count:'exact',head:true}).eq('follower_id',cloudUser.id)
 ]);
 const followerTotal=followers.count||0,followingTotal=following.count||0;
 const stats=document.getElementById('followStats');
 if(stats)stats.textContent='Followers '+followerTotal+' · Following '+followingTotal;
 const followerButtonCount=document.getElementById('followersCount');if(followerButtonCount)followerButtonCount.textContent=followerTotal;
 const followingButtonCount=document.getElementById('followingCount');if(followingButtonCount)followingButtonCount.textContent=followingTotal;
 return true;
}
function finishStartup(){const splash=document.getElementById('appStartup');if(splash)splash.style.display='none'}
function beginStartup(){const splash=document.getElementById('appStartup');if(splash)splash.style.display='flex';document.body.classList.add('locked');document.getElementById('authGate').style.display='none'}

let appActivitySessionId=null;
function getAppActivitySessionId(){
 if(appActivitySessionId)return appActivitySessionId;
 try{appActivitySessionId=sessionStorage.getItem('olatuns_activity_session')||'';if(!appActivitySessionId){appActivitySessionId=crypto.randomUUID();sessionStorage.setItem('olatuns_activity_session',appActivitySessionId)}}catch(_){appActivitySessionId=crypto.randomUUID()}
 return appActivitySessionId;
}
async function trackAppActivity(eventType,pageKey){
 if(!cloudUser||!['page_view','mixtape_play','community_post','community_follow','share_click','booking_view'].includes(eventType))return;
 const allowed=['home','mixtapes','discover','community','profile','about','booking','messagesPanelPage','notificationsPanelPage','savedMusicPanelPage','settingsPanelPage','supportPanelPage','transactionsPanelPage','updatePanelPage','searchPanelPage','memberProfilePanelPage','followListPanelPage','creatorPanelPage'];
 if(!allowed.includes(pageKey))return;
 const {error}=await cloud.from('app_activity_events').insert({user_id:cloudUser.id,session_id:getAppActivitySessionId(),event_type:eventType,page_key:pageKey});
 if(error&&error.code!=='23505')console.debug('App activity was not recorded:',error.message);
}

async function showApp(){
 if(accountSetupPromise)return accountSetupPromise;
 accountSetupPromise=(async()=>{
  beginStartup();
  const requested=new URLSearchParams(window.location.search).get('page');
  const destination=typeof pageNames!=='undefined'&&pageNames.includes(requested)?requested:'home';
  try{
   // Never leave the entire app hidden forever if the profile service stalls.
   // The signed-in shell remains usable while the profile request finishes in the background.
   const profileReady=await Promise.race([
    loadCloudProfile(),
    new Promise(resolve=>setTimeout(()=>resolve(false),12000))
   ]);
   if(!profileReady)throw new Error('Your profile is taking too long to load. The app has been opened; refresh your profile when your connection is stable.');
   // Optional content must never prevent a member from entering the app.
   const results=await Promise.allSettled([loadCommunity(),loadOlatunsMixtapes()]);
   results.forEach((result,index)=>{
    if(result.status==='rejected')console.error(index===0?'Community startup failed:':'Mixtape startup failed:',result.reason);
   });
   document.body.classList.remove('locked','public-booking');
   if(typeof go==='function')go(destination,false);
   finishStartup();
   authMsg('Welcome back. You are signed in.');
  }catch(error){
   console.error('Account setup did not finish:',error);
   finishStartup();
   // Keep the authenticated session and preserve the page requested by the member.
   document.body.classList.remove('locked','public-booking');
   if(typeof go==='function')go(destination,false);
   document.getElementById('authGate').style.display='none';
   authMsg('You are signed in. Some account information could not load: '+(error?.message||'Please refresh and try again.'));
  }
 })();
 try{return await accountSetupPromise}finally{accountSetupPromise=null}
}
cloud.auth.onAuthStateChange((event,session)=>{
 setTimeout(()=>{
  const previousId=cloudUser?.id||null;
  cloudUser=session?.user||null;
  if(cloudUser){
   if(previousId!==cloudUser.id||event==='SIGNED_IN'||event==='INITIAL_SESSION')showApp();
   if(event==='PASSWORD_RECOVERY'){
    document.getElementById('loginForm').style.display='none';
    document.getElementById('signupForm').style.display='none';
    document.getElementById('recoveryForm').style.display='block';
    document.getElementById('authTitle').textContent='Reset password.';
    authMsg('Choose a new password.');
    document.body.classList.add('locked');
    document.getElementById('authGate').style.display='flex';
   }
   return;
  }

  // Make the correct public screen visible before any profile cleanup runs.
  finishStartup();
  const requestedPage=new URLSearchParams(window.location.search).get('page');
  const authGate=document.getElementById('authGate');
  if(requestedPage==='bookings'){
   document.body.classList.remove('locked');
   document.body.classList.add('public-booking');
   if(authGate)authGate.style.display='none';
   if(typeof go==='function')go('bookings',false);
  }else{
   document.body.classList.remove('public-booking');
   document.body.classList.add('locked');
   if(authGate)authGate.style.display='flex';
   showLogin();
  }

  // Cleanup is secondary: an error here must never hide the sign-in screen.
  try{
   cloudPosts=[];cloudLikeIds=new Set();isOlatunsAdmin=false;window.olatunsAdmin=false;
   selectedCommunityFile=null;profileFileSelected=null;coverSelected=null;
   resetCloudProfile();
   const adminSection=document.getElementById('adminToolsSection');if(adminSection)adminSection.style.display='none';
   const announcementForm=document.getElementById('announcementForm');if(announcementForm)announcementForm.style.display='none';
   const moderationSection=document.getElementById('moderationSection');if(moderationSection)moderationSection.style.display='none';
  }catch(error){console.error('Signed-out profile cleanup failed; sign-in screen remains available:',error)}
 },0);
});
async function removeCoverPhoto(){if(!cloudUser){document.getElementById('profileMsg').textContent='Please sign in first.';return}if(!user.cover&&!coverSelected){document.getElementById('profileMsg').textContent='There is no cover photo to remove.';return}if(coverSelected){coverSelected=null;document.getElementById('coverFile').value='';document.getElementById('coverPreview').innerHTML='';document.getElementById('profileMsg').textContent='Selected cover cleared. Save profile to keep this change.';return}const msg=document.getElementById('profileMsg');msg.textContent='Removing cover photo…';const {error}=await cloud.from('profiles').update({cover_photo_path:null,updated_at:new Date().toISOString()}).eq('id',cloudUser.id);if(error){msg.textContent='Could not remove cover: '+error.message;return}user.cover='';coverSelected=null;document.getElementById('coverFile').value='';document.getElementById('coverPreview').innerHTML='';await loadCloudProfile();msg.textContent='Cover photo removed from your profile.'}
async function uploadProfileAsset(file,kind){if(!file)return null;if(!['image/jpeg','image/png','image/webp'].includes(file.type)){throw new Error('Use a JPG, PNG or WebP image.')}if(file.size>5*1024*1024)throw new Error('Image must be 5 MB or smaller.');const ext=file.type.split('/')[1].replace('jpeg','jpg'),path=cloudUser.id+'/'+kind+'-'+Date.now()+'.'+ext;const {error}=await cloud.storage.from('member-profile-media').upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;const {data}=cloud.storage.from('member-profile-media').getPublicUrl(path);return data.publicUrl}
document.getElementById('photoFile').addEventListener('change',e=>{profileFileSelected=e.target.files[0]||null;if(profileFileSelected)document.getElementById('profilePreview').textContent='Selected: '+profileFileSelected.name});
document.getElementById('coverFile').addEventListener('change',e=>{coverSelected=e.target.files[0]||null;if(coverSelected){const preview=document.getElementById('coverPreview');preview.innerHTML='<p class="small">Cover selected: '+esc(coverSelected.name)+'</p>';readImage(coverSelected,5*1024*1024,data=>preview.innerHTML='<img class="postimg" alt="Cover preview" src="'+data+'">')}});
document.getElementById('profileForm').addEventListener('submit',async e=>{e.preventDefault();if(!cloudUser){document.getElementById('profileMsg').textContent='Please sign in first.';return}const name=document.getElementById('name').value.trim(),username=document.getElementById('profileUsernameInput').value.trim().toLowerCase(),bio=document.getElementById('bio').value.trim();if(!name||!username){document.getElementById('profileMsg').textContent='Display name and username are required.';return}if(!/^[a-z0-9_]{3,20}$/.test(username)){document.getElementById('profileMsg').textContent='Username must be 3–20 letters, numbers or underscores.';return}const msg=document.getElementById('profileMsg');msg.textContent='Saving profile securely…';try{let avatarUrl=user.photo||null,coverUrl=user.cover||null;if(profileFileSelected)avatarUrl=await uploadProfileAsset(profileFileSelected,'avatar');if(coverSelected)coverUrl=await uploadProfileAsset(coverSelected,'cover');if(username!==(cloudProfile?.username||'')){const {data:usernameAvailable,error:usernameCheckError}=await cloud.rpc('username_available',{candidate:username});if(usernameCheckError)throw usernameCheckError;if(!usernameAvailable){msg.textContent='Username already taken. Please choose another.';return}}const {error}=await cloud.from('profiles').update({display_name:name,username,bio,avatar_path:avatarUrl,cover_photo_path:coverUrl,updated_at:new Date().toISOString()}).eq('id',cloudUser.id);if(error)throw error;user={name,username,bio,photo:avatarUrl||'',cover:coverUrl||''};profileFileSelected=null;coverSelected=null;msg.textContent='Profile saved to your account. It will sync across devices.';await loadCloudProfile()}catch(err){msg.textContent='Save failed: '+(err.message||'Please try again.')}})

function safeMessage(id,message){const el=document.getElementById(id);if(el)el.textContent=message||''}
function displayDate(value){const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toLocaleString()}
async function loadAnnouncements(){
 const list=document.getElementById('announcementList');
 const {data,error}=await cloud.from('site_notifications').select('id,title,message,created_at').eq('published',true).order('created_at',{ascending:false}).limit(20);
 if(error){list.innerHTML='<div class="card">Official updates are temporarily unavailable. Please try again later.</div>';console.error(error);return}
 if(!data?.length){list.innerHTML='<div class="card">There are no official announcements yet. Check back for updates.</div>';return}
 list.innerHTML=data.map(n=>'<article class="card"><b>'+esc(n.title)+'</b><p>'+esc(n.message)+'</p><div class="small">'+esc(displayDate(n.created_at))+'</div></article>').join('');
}
async function loadCommunity(){
 if(!cloudUser)return;
 const adminCheck=await cloud.from('admin_users').select('user_id').eq('user_id',cloudUser.id).maybeSingle();
 isOlatunsAdmin=!!adminCheck.data;
 window.olatunsAdmin=isOlatunsAdmin;
  document.getElementById('announcementForm').style.display=isOlatunsAdmin?'block':'none';
 document.getElementById('moderationSection').style.display=isOlatunsAdmin?'block':'none';
 await Promise.all([loadAnnouncements(),loadCloudFeed()]);
 if(isOlatunsAdmin)await loadPendingPosts();
}
async function loadCloudFeed(){
 const feed=document.getElementById('feed');
 const {data,error}=await cloud.from('community_posts').select('id,title,caption,media_url,media_type,created_by,created_at,moderation_status').order('created_at',{ascending:false}).limit(30);
 if(error){feed.innerHTML='<div class="card">Could not load the community feed. Please refresh and try again.</div>';console.error(error);return}
 cloudPosts=data||[];
 if(!cloudPosts.length){feed.innerHTML='<div class="card">No community posts yet. Be the first to share something.</div>';return}
 const ids=[...new Set(cloudPosts.map(p=>p.created_by))],postIds=cloudPosts.map(p=>p.id);
 const [profilesResult,likesResult,commentsResult,followsResult]=await Promise.all([
  cloud.from('profiles').select('id,display_name,username,avatar_path').in('id',ids),
  cloud.from('community_post_likes').select('post_id,user_id').in('post_id',postIds),
  cloud.from('community_post_comments').select('id,post_id,user_id,body,created_at').in('post_id',postIds).order('created_at',{ascending:true}).limit(150),
  cloud.from('community_follows').select('follower_id,following_id').in('following_id',ids)
 ]);
 const profileMap=new Map((profilesResult.data||[]).map(p=>[p.id,p]));
 const likeRows=likesResult.data||[],commentRows=commentsResult.data||[],followRows=followsResult.data||[];
 cloudLikeIds=new Set(likeRows.filter(x=>x.user_id===cloudUser.id).map(x=>x.post_id));
 const commentsByPost=new Map();
 commentRows.forEach(c=>{if(!commentsByPost.has(c.post_id))commentsByPost.set(c.post_id,[]);commentsByPost.get(c.post_id).push(c)});
 const mediaPaths=cloudPosts.filter(p=>p.media_url&&['image','video'].includes(p.media_type)).map(p=>p.media_url);
 let signedMap=new Map();
 if(mediaPaths.length){const {data:signed}=await cloud.storage.from('community-media').createSignedUrls(mediaPaths,3600);(signed||[]).forEach((item,i)=>{if(item.signedUrl)signedMap.set(mediaPaths[i],item.signedUrl)})}
 feed.innerHTML=cloudPosts.map(p=>{
  const profile=profileMap.get(p.created_by)||{},name=profile.display_name||'Olatuns member',photo=profile.avatar_path||'';
  const count=likeRows.filter(x=>x.post_id===p.id).length,liked=cloudLikeIds.has(p.id),mine=p.created_by===cloudUser.id;
  const media=signedMap.get(p.media_url),comments=commentsByPost.get(p.id)||[];
  const followers=followRows.filter(x=>x.following_id===p.created_by).length,following=followRows.some(x=>x.following_id===p.created_by&&x.follower_id===cloudUser.id);
  const status=p.moderation_status==='pending'&&mine?'<span class="chip">Awaiting review</span>':'';
  const commentHtml=comments.map(c=>'<div class="comment-row"><span>'+esc(c.body)+'</span><small>'+esc(displayDate(c.created_at))+'</small></div>').join('');
  const social=p.moderation_status==='published'?'<div class="social-post-stats"><span>♡ '+count+' likes</span><span>'+comments.length+' comments</span>'+(followers?'<span>'+followers+' followers</span>':'')+'</div><div class="social-actions"><button class="'+(liked?'is-liked':'')+'" type="button" onclick="toggleCloudLike(\''+p.id+'\')"><span>'+(liked?'♥':'♡')+'</span> Like</button><button type="button" onclick="document.getElementById(\'comment-form-'+p.id+'\').querySelector(\'input\').focus()"><span>▢</span> Comment</button>'+(mine?'<button type="button" onclick="deleteCloudPost(\''+p.id+'\')"><span>⌫</span> Delete</button>':'<button type="button" onclick="toggleCommunityFollow(\''+p.created_by+'\')"><span>＋</span> '+(following?'Following':'Follow')+'</button>')+'</div><div class="post-comments"><div class="comment-list">'+commentHtml+'</div><form id="comment-form-'+p.id+'" class="comment-form" onsubmit="submitCommunityComment(event,\''+p.id+'\')"><input maxlength="1500" aria-label="Write a comment" placeholder="Write a comment…" required><button type="submit">Post</button></form></div>':'<div class="post-review-state">◷ Your post is awaiting review</div>';
  const mediaHtml=media?(p.media_type==='video'?'<video class="postvideo" controls preload="metadata" playsinline src="'+esc(media)+'"></video>':'<img class="postimg" loading="lazy" decoding="async" alt="Community post image" src="'+esc(media)+'">'):'';
  return '<article class="post social-post-card"><div class="posthead social-post-head">'+avatar(name,photo)+'<div class="social-author"><button class="profile-link" type="button" onclick="openMemberProfile(\''+p.created_by+'\')">'+esc(name)+'</button><div class="social-post-meta">'+(profile.username?'@'+esc(profile.username)+' · ':'')+esc(displayDate(p.created_at))+' <span>· Public</span></div></div>'+(mine?'<span class="social-you-label">YOU</span>':'')+'</div>'+status+(p.caption?'<div class="postbody social-post-body">'+esc(p.caption)+'</div>':'')+mediaHtml+social+'</article>';
 }).join('');
 const own=cloudPosts.filter(p=>p.created_by===cloudUser.id),ownIds=own.map(p=>p.id);
 document.getElementById('postCount').textContent=own.length;
 document.getElementById('likesCount').textContent=likeRows.filter(x=>ownIds.includes(x.post_id)).length;
}
async function submitCommunityComment(event,postId){
 event.preventDefault();if(!cloudUser)return;
 const form=event.currentTarget,input=form.querySelector('input'),body=input.value.trim();if(!body)return;
 const button=form.querySelector('button');button.disabled=true;
 const {error}=await cloud.from('community_post_comments').insert({post_id:postId,user_id:cloudUser.id,body});
 if(error){alert('Could not add comment: '+error.message);button.disabled=false;return}
 await loadCloudFeed();
}
let activeFollowList=null;
async function loadFollowList(kind){
 if(!cloudUser)return;
 if(!['followers','following'].includes(kind))return;
 activeFollowList=kind;
 const panel=document.getElementById('followListPanel'),title=document.getElementById('followListTitle'),list=document.getElementById('followListItems');
 if(!panel||!title||!list)return;
 panel.style.display='block';
 title.textContent=kind==='followers'?'Your followers':'People you follow';
 list.innerHTML='<div class="small">Loading members…</div>';
 const column=kind==='followers'?'follower_id':'following_id';
 const matchColumn=kind==='followers'?'following_id':'follower_id';
 const {data:rows,error}=await cloud.from('community_follows').select('follower_id,following_id,created_at').eq(matchColumn,cloudUser.id).order('created_at',{ascending:false}).limit(100);
 if(error){list.innerHTML='<div class="small">Could not load this list. Please try again.</div>';console.error('Follow list error:',error);return}
 if(!rows?.length){list.innerHTML='<div class="small">'+(kind==='followers'?'You do not have any followers yet.':'You are not following anyone yet.')+'</div>';return}
 const ids=rows.map(row=>row[column]).filter(id=>id!==cloudUser.id);
 if(!ids.length){list.innerHTML='<div class="small">No members to display yet.</div>';return}
 const [{data:profiles,error:profileError},{data:myFollowing,error:followingError}]=await Promise.all([
  cloud.from('profiles').select('id,display_name,username,avatar_path').in('id',ids),
  cloud.from('community_follows').select('following_id').eq('follower_id',cloudUser.id).in('following_id',ids)
 ]);
 if(profileError||followingError){list.innerHTML='<div class="small">Could not load member details. Please try again.</div>';console.error(profileError||followingError);return}
 const profileMap=new Map((profiles||[]).map(profile=>[profile.id,profile]));
 const followingSet=new Set((myFollowing||[]).map(row=>row.following_id));
 list.innerHTML=ids.map(id=>{
  const profile=profileMap.get(id)||{},name=profile.display_name||profile.username||'Olatuns member',username=profile.username?'@'+profile.username:'Olatuns member';
  const photo=profile.avatar_path?'<img loading="lazy" decoding="async" src="'+esc(profile.avatar_path)+'" alt="" style="width:42px;height:42px;border-radius:50%;object-fit:cover">':'<span class="avatar" style="width:42px;height:42px;min-width:42px;font-size:14px">'+esc(profileInitials(name))+'</span>';
  const isFollowing=followingSet.has(id),isSelf=id===cloudUser.id;
  const action=!isSelf?'<button class="btn secondary" type="button" onclick="toggleCommunityFollow(\''+id+'\')">'+(isFollowing?'Following · Unfollow':kind==='followers'?'Follow back':'Follow')+'</button>':'';
  return '<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0"><div style="display:flex;align-items:center;gap:10px;min-width:0">'+photo+'<div><button class="profile-link" type="button" onclick="openMemberProfile(\''+id+'\')">'+esc(name)+'</button><div class="small">'+esc(username)+'</div></div></div>'+action+'</div>';
 }).join('');
}
async function toggleCommunityFollow(targetId){
 if(!cloudUser||targetId===cloudUser.id)return;
 const {data,error}=await cloud.from('community_follows').select('follower_id').eq('follower_id',cloudUser.id).eq('following_id',targetId).maybeSingle();
 if(error){alert('Could not check follow status: '+error.message);return}
 const result=data?await cloud.from('community_follows').delete().eq('follower_id',cloudUser.id).eq('following_id',targetId):await cloud.from('community_follows').insert({follower_id:cloudUser.id,following_id:targetId});
 if(result.error){alert('Could not update follow: '+result.error.message);return}
 if(!data)trackAppActivity('community_follow','community');
 await Promise.all([loadCloudFeed(),loadCloudProfile()]);
 if(activeFollowList)await loadFollowList(activeFollowList);
}
async function loadPendingPosts(){
 const el=document.getElementById('moderationList');
 const {data,error}=await cloud.from('community_posts').select('id,caption,media_url,media_type,created_by,created_at').eq('moderation_status','pending').order('created_at',{ascending:true}).limit(50);
 if(error){el.innerHTML='<div class="card">Could not load posts awaiting approval.</div>';console.error(error);return}
 if(!data?.length){el.innerHTML='<div class="card">There are no posts waiting for approval.</div>';return}
 const ids=[...new Set(data.map(p=>p.created_by))];
 const {data:profiles}=await cloud.from('profiles').select('id,display_name,username').in('id',ids);
 const names=new Map((profiles||[]).map(p=>[p.id,p.display_name||p.username||'Member']));
 const paths=data.filter(p=>p.media_url).map(p=>p.media_url);
 const {data:signed}=paths.length?await cloud.storage.from('community-media').createSignedUrls(paths,3600):{data:[]};
 const mediaMap=new Map();(signed||[]).forEach((item,i)=>{if(item.signedUrl)mediaMap.set(paths[i],item.signedUrl)});
 el.innerHTML=data.map(p=>{
  const media=mediaMap.get(p.media_url);
  const preview=media?(p.media_type==='video'?'<video class="postvideo" controls preload="metadata" playsinline src="'+esc(media)+'"></video>':'<img class="postimg" alt="Pending community post image" src="'+esc(media)+'">'):'';
  return '<article class="card"><b>'+esc(names.get(p.created_by)||'Member')+'</b><p>'+esc(p.caption||'Media post')+'</p>'+preview+'<div class="small">'+esc(displayDate(p.created_at))+'</div><div class="postfoot"><button class="btn" type="button" onclick="reviewCommunityPost(\''+p.id+'\',\'published\')">Approve</button><button class="btn danger" type="button" onclick="reviewCommunityPost(\''+p.id+'\',\'rejected\')">Reject</button></div></article>';
 }).join('');
}
async function reviewCommunityPost(id,status){
 if(!isOlatunsAdmin)return;
 const {error}=await cloud.from('community_posts').update({moderation_status:status,reviewed_by:cloudUser.id,reviewed_at:new Date().toISOString()}).eq('id',id);
 if(error){alert('Could not update this post: '+error.message);return}
 await Promise.all([loadCloudFeed(),loadPendingPosts()]);
 if(status==='published'){
  try{const {error:pushError}=await cloud.functions.invoke('member-push',{body:{action:'community-post-published',post_id:id}});if(pushError)console.warn('Community push notification was not delivered:',pushError.message)}catch(pushError){console.warn('Community push notification unavailable:',pushError)}
 }
}
async function toggleCloudLike(id){
 if(!cloudUser)return;
 const liked=cloudLikeIds.has(id);
 const result=liked?await cloud.from('community_post_likes').delete().eq('post_id',id).eq('user_id',cloudUser.id):await cloud.from('community_post_likes').insert({post_id:id,user_id:cloudUser.id});
 if(result.error){alert('Could not update your like: '+result.error.message);return}
 await loadCloudFeed();
}
async function deleteCloudPost(id){
 const post=cloudPosts.find(p=>p.id===id);
 if(!post||post.created_by!==cloudUser.id)return;
 if(!confirm('Delete your community post?'))return;
 const {error}=await cloud.from('community_posts').delete().eq('id',id);
 if(error){alert('Could not delete post: '+error.message);return}
 if(post.media_url)await cloud.storage.from('community-media').remove([post.media_url]);
 await loadCloudFeed();
}
document.getElementById('postImageFile').addEventListener('change',e=>{
 selectedCommunityFile=e.target.files[0]||null;
 const preview=document.getElementById('postPreview');
 if(!selectedCommunityFile){preview.innerHTML='';return}
 const type=selectedCommunityFile.type;
 const imageTypes=['image/jpeg','image/png','image/webp'],videoTypes=['video/mp4','video/webm'];
 const isImage=imageTypes.includes(type),isVideo=videoTypes.includes(type);
 const maxSize=isVideo?50*1024*1024:5*1024*1024;
 if((!isImage&&!isVideo)||selectedCommunityFile.size>maxSize){
  selectedCommunityFile=null;e.target.value='';
  preview.textContent='Choose JPG, PNG or WebP up to 5 MB, or MP4/WebM video up to 50 MB.';
  return
 }
 if(isImage){readImage(selectedCommunityFile,5*1024*1024,data=>preview.innerHTML='<img class="postimg" alt="Post preview" src="'+data+'">')}
 else{
  const video=document.createElement('video');video.className='postvideo';video.controls=true;video.playsInline=true;video.preload='metadata';video.src=URL.createObjectURL(selectedCommunityFile);
  preview.replaceChildren(video);
 }
});
document.getElementById('postForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!cloudUser){safeMessage('postMsg','Please sign in to post.');return}
 const caption=document.getElementById('postText').value.trim();
 const category=document.getElementById('postCategory')?.value||'';
 const allowedCategories=['DJing & Music','Mixes & Releases','Events & Bookings','DJ Academy'];
 if(!allowedCategories.includes(category)){safeMessage('postMsg','Choose a music-related category before sharing.');return}
 if(!caption&&!selectedCommunityFile){safeMessage('postMsg','Add a music-related caption or photo/video first.');return}
 const button=e.target.querySelector('button[type="submit"]');button.disabled=true;safeMessage('postMsg','Submitting your post for review…');
 try{
  let mediaPath=null;
  if(selectedCommunityFile){
   const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'})[selectedCommunityFile.type];
   mediaPath=cloudUser.id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
   const {error:uploadError}=await cloud.storage.from('community-media').upload(mediaPath,selectedCommunityFile,{upsert:false,contentType:selectedCommunityFile.type});
   if(uploadError)throw uploadError;
  }
  const {error}=await cloud.from('community_posts').insert({title:'',caption,media_url:mediaPath,media_type:mediaPath?(selectedCommunityFile?.type.startsWith('video/')?'video':'image'):null,created_by:cloudUser.id,moderation_status:'pending',category});
  if(error){if(mediaPath)await cloud.storage.from('community-media').remove([mediaPath]);throw error}
  e.target.reset();selectedCommunityFile=null;document.getElementById('postPreview').innerHTML='';
  safeMessage('postMsg','Submitted. Your post will appear after approval.');trackAppActivity('community_post','community');
  await loadCloudFeed();if(isOlatunsAdmin)await loadPendingPosts();
 }catch(err){safeMessage('postMsg','Post failed: '+(err.message||'Please try again.'))}
 finally{button.disabled=false}
});
document.getElementById('announcementForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!isOlatunsAdmin){safeMessage('announcementMsg','Admin access is required.');return}
 const title=document.getElementById('announcementTitle').value.trim(),message=document.getElementById('announcementMessage').value.trim();
 if(!title||!message)return;
 const button=e.target.querySelector('button[type="submit"]');button.disabled=true;safeMessage('announcementMsg','Publishing…');
 const {data:announcement,error}=await cloud.from('site_notifications').insert({title,message,published:true}).select('id').single();
 if(error)safeMessage('announcementMsg','Could not publish: '+error.message);
 else{
  e.target.reset();safeMessage('announcementMsg','Announcement published. Sending device alerts…');
  try{
   const {data:pushData,error:pushError}=await cloud.functions.invoke('member-push',{body:{action:'announcement-published',announcement_id:announcement.id}});
   if(pushError)throw pushError;
   if(pushData?.error)throw new Error(pushData.error);
   safeMessage('announcementMsg','Announcement published. Device alerts sent to '+(pushData?.sent||0)+' subscribed device(s).');
  }catch(pushError){
   console.warn('Announcement push notification unavailable:',pushError);
   safeMessage('announcementMsg','Announcement published, but push delivery needs attention: '+(pushError?.message||'unknown error'));
  }
  await loadAnnouncements()
 }
 button.disabled=false;
});

let olatunsMixPlayStarted=new Set();
async function loadOlatunsMixtapes(){
 if(!cloudUser)return;
 const {data:tracks,error}=await cloud.from('olatuns_mixtapes').select('id,title,description,cover_path,audio_path,audio_source,external_url,published,play_count,created_at').eq('published',true).order('created_at',{ascending:false}).limit(50);
 if(error){console.warn('Mixtape cloud library:',error.message);return}
 if(!tracks?.length)return;
 const audioPaths=tracks.filter(t=>t.audio_source!=='mixcloud'&&t.audio_path).map(t=>t.audio_path);
 const coverPaths=tracks.map(t=>t.cover_path).filter(Boolean);
 const paths=[...audioPaths,...coverPaths];
 const signed=new Map();
 if(paths.length){
  const {data:signs,error:signError}=await cloud.storage.from('olatuns-mixtapes').createSignedUrls(paths,3600);
  if(signError){console.warn('Could not create playback URLs:',signError.message);return}
  (signs||[]).forEach((s,i)=>{if(s.signedUrl)signed.set(paths[i],s.signedUrl)});
 }
 window.olatunsMixSources=Object.fromEntries(tracks.map(t=>[t.id,signed.get(t.audio_path)]));window.olatunsMixTitles=Object.fromEntries(tracks.map(t=>[t.id,t.title]));
 const [{data:follows},{data:savedRows}]=await Promise.all([cloud.from('olatuns_mixtape_follows').select('mixtape_id,user_id'),cloud.from('user_saved_mixtapes').select('mixtape_id').eq('user_id',cloudUser.id)]);const savedIds=new Set((savedRows||[]).map(x=>x.mixtape_id));
 const rows=follows||[],counts={},mine=new Set();
 rows.forEach(x=>{counts[x.mixtape_id]=(counts[x.mixtape_id]||0)+1;if(x.user_id===cloudUser.id)mine.add(x.mixtape_id)});
 const cards=tracks.map(t=>{
  const cover=signed.get(t.cover_path),audio=signed.get(t.audio_path);
  const mixcloudUrl=t.audio_source==='mixcloud'&&/^https:\/\/www\.mixcloud\.com\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/?$/.test(t.external_url||'')?t.external_url:null;
  const player=mixcloudUrl?'<a class="btn" href="'+esc(mixcloudUrl)+'" target="_blank" rel="noopener noreferrer" onclick="recordMixtapePlay(\''+t.id+'\')">↗ Listen on Mixcloud</a>':'<button class="btn" type="button" onclick="playOlatunsMix(\''+t.id+'\')">▶ Play mix</button>';
  return '<article class="release">'+(cover?'<img class="postimg" style="width:100%;height:150px;object-fit:cover;margin:0;border-radius:0" src="'+esc(cover)+'" alt="'+esc(t.title)+' artwork">':'<div class="cover">DJ OLATUNS</div>')+'<div class="release-body"><h3>'+esc(t.title)+'</h3><p>'+esc(t.description||'Official DJ Olatuns mixtape')+'</p>'+player+'<button class="btn secondary" type="button" onclick="toggleSavedMixtape(\''+t.id+'\')">'+(savedIds.has(t.id)?'♥ Saved':'♡ Save')+'</button><p class="small"><span id="mixplays-'+t.id+'">'+Number(t.play_count||0).toLocaleString()+'</span> plays · <span id="mixfollows-'+t.id+'">'+(counts[t.id]||0)+'</span> followers</p><button class="btn secondary" type="button" onclick="toggleMixtapeFollow(\''+t.id+'\')">'+(mine.has(t.id)?'Following':'Follow mixtape')+'</button></div></article>'
 });
 const html=cards.join('');
 const mixGrid=document.getElementById('mixGrid'),homeMix=document.getElementById('homeMix');
 if(mixGrid)mixGrid.innerHTML=html+mixes.map(mixCard).join('');if(homeMix)homeMix.innerHTML=cards.slice(0,2).join('')+mixes.slice(0,2).map(mixCard).join('');
}
async function recordMixtapePlay(id){
 if(!cloudUser||olatunsMixPlayStarted.has(id))return;olatunsMixPlayStarted.add(id);
 const {data,error}=await cloud.rpc('olatuns_increment_mixtape_play',{p_mixtape_id:id});
 if(error){olatunsMixPlayStarted.delete(id);console.warn('Play count not recorded:',error.message);return}
 const el=document.getElementById('mixplays-'+id);if(el)el.textContent=Number(data||0).toLocaleString();trackAppActivity('mixtape_play','mixtapes');
}
async function toggleMixtapeFollow(id){
 if(!cloudUser)return;const {data,error}=await cloud.from('olatuns_mixtape_follows').select('mixtape_id').eq('mixtape_id',id).eq('user_id',cloudUser.id).maybeSingle();
 if(error){alert('Follow status could not be checked.');return}
 const result=data?await cloud.from('olatuns_mixtape_follows').delete().eq('mixtape_id',id).eq('user_id',cloudUser.id):await cloud.from('olatuns_mixtape_follows').insert({mixtape_id:id,user_id:cloudUser.id});
 if(result.error){alert('Could not update follow: '+result.error.message);return}
 await loadOlatunsMixtapes();
}


function initInAppBookingForm(){
 const form=document.getElementById('inAppBookingForm');
 if(!form||form.dataset.initialized==='true')return;
 form.dataset.initialized='true';
 const dateInput=document.getElementById('appBookingDate');
 const today=new Date();
 const todayValue=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 if(todayValue>dateInput.min&&todayValue<=dateInput.max)dateInput.min=todayValue;
 const button=document.getElementById('appBookingSubmit');
 const status=document.getElementById('appBookingStatus');
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(button.disabled)return;
  const value=id=>document.getElementById(id).value.trim();
  const full_name=value('appBookingName'),email=value('appBookingEmail'),phone=value('appBookingPhone');
  const event_type=value('appBookingType'),event_date=value('appBookingDate'),event_location=value('appBookingLocation');
  if(full_name.length<2||phone.length<7||event_location.length<2){status.textContent='Please check your name, phone number and event location.';return}
  if(!event_date||event_date<dateInput.min||event_date>'2026-12-31'){status.textContent='Please choose a valid event date between today and 31 December 2026.';dateInput.focus();return}
  const bookingId=crypto.randomUUID();
  const payload={id:bookingId,full_name,email,phone,event_type,event_date,event_time:value('appBookingTime')||null,event_location,budget_range:null,details:value('appBookingDetails')||null,status:'new'};
  button.disabled=true;button.textContent='Sending request…';status.textContent='Submitting your booking request securely…';
  try{
   const {error}=await cloud.from('booking_requests').insert(payload);
   if(error)throw error;
   let notice='';
   try{
    const {error:pushError}=await cloud.functions.invoke('member-push',{body:{action:'booking-created',booking_id:bookingId}});
    if(pushError)notice=' Your request is saved; notification delivery may be delayed.';
   }catch(_){notice=' Your request is saved; the team will review it shortly.'}
   form.reset();
   status.textContent='Your booking request has been received. DJ Olatuns will contact you to discuss the details.'+notice;
  }catch(error){
   console.error('In-app booking request failed:',error);
   status.textContent='We could not send your request right now. Please check your connection and try again.';
  }finally{button.disabled=false;button.textContent='Send booking request'}
 });
}
initInAppBookingForm();
