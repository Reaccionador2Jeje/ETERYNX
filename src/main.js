import * as THREE from 'three';
import './style.css';

const $ = (s) => document.querySelector(s);
const viewport=$('#viewport'), toast=$('#toast'), fileInput=$('#file-input'), worldName=$('#world-name');
const entityCount=$('#entity-count'), coordinates=$('#coordinates'), engineStatus=$('#engine-status');
const introPanel=$('.intro-panel'), mobileControls=$('#mobile-controls'), hub=$('#hub'), grid=$('#world-grid');
let worldData=null, entities=[], portalMeshes=[], activePortal=null, entered=false, yaw=0, pitch=0, moveForward=0, moveSide=0, pointerLocked=false, touchLook=null;
const keys=new Set(), customWorlds=loadCustomWorlds(), catalog=[];
const portalHint=document.createElement('div');portalHint.className='portal-hint';portalHint.textContent='E · ENTER PORTAL';portalHint.hidden=true;viewport.append(portalHint);
const scene=new THREE.Scene(); scene.background=new THREE.Color('#101c2d');
scene.fog=new THREE.FogExp2('#101c2d',.012);
const camera=new THREE.PerspectiveCamera(72,1,.1,700); camera.position.set(0,1.7,8);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12; viewport.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight('#d7f5ff','#26364a',2));
const sun=new THREE.DirectionalLight('#fff1d6',2.8); sun.position.set(-35,65,25); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); scene.add(sun);
const worldGroup=new THREE.Group(); scene.add(worldGroup);
function loadCustomWorlds(){try{return JSON.parse(localStorage.getItem('eternyx:worlds')||'[]')}catch{return []}}
function saveCustomWorlds(){localStorage.setItem('eternyx:worlds',JSON.stringify(customWorlds))}
function material(color){return new THREE.MeshStandardMaterial({color,roughness:.88})}
function addMesh(geometry,mat,pos,cast=true){const m=new THREE.Mesh(geometry,mat);m.position.set(...pos);m.castShadow=cast;m.receiveShadow=true;worldGroup.add(m);entities.push(m);return m}
function seeded(seed){let v=seed>>>0;return()=>{v=(v*1664525+1013904223)>>>0;return v/4294967296}}
function clearWorld(){for(const child of [...worldGroup.children]){child.geometry?.dispose();if(Array.isArray(child.material))child.material.forEach(m=>m.dispose());else child.material?.dispose()}worldGroup.clear();entities=[];portalMeshes=[];activePortal=null;portalHint.hidden=true}
function validWorld(data){if(!data||data.format!=='eternyx-world'||data.version!==1||!data.world||typeof data.world.name!=='string')throw new Error('Invalid .etx world file');return data}
function buildWorld(data){
 validWorld(data);clearWorld();worldData=data;const w=data.world;
 worldName.textContent=w.name.toUpperCase();$('#hero-title').textContent=w.title||w.name;$('#world-description').textContent=w.description||'A new reality awaits.';
 scene.background=new THREE.Color(w.environment?.sky||'#9ac6d1');scene.fog.color.set(w.environment?.fog||w.environment?.sky||'#9ac6d1');scene.fog.density=w.environment?.fogDensity??.012;
 addMesh(new THREE.PlaneGeometry(500,500),material(w.environment?.ground||'#536b61'),[0,-.08,0],false).rotation.x=-Math.PI/2;
 const rand=seeded(w.seed||42),palette=w.palette||['#b8d8c8','#d5b98c','#7796a5','#e2e7d8'];
 for(let i=0;i<100;i++){const x=(rand()-.5)*190,z=(rand()-.5)*190,r=1.5+rand()*8;const hill=addMesh(new THREE.SphereGeometry(r,8,6),material(w.environment?.terrain||'#718c79'),[x,-r*.72,z],false);hill.scale.y=.25+rand()*.45}
 const structures=w.structures||[];
 if(structures.length){for(const item of structures){const size=item.size||[2,2,2];addMesh(new THREE.BoxGeometry(...size),material(item.color||palette[Math.floor(rand()*palette.length)]),item.position||[0,1,0]).rotation.y=item.rotation||0}}
 else for(let i=0;i<35;i++){const a=rand()*Math.PI*2,d=13+rand()*75,h=3+rand()*17,s=2.5+rand()*5;const b=addMesh(new THREE.BoxGeometry(s,h,s),material(palette[Math.floor(rand()*palette.length)]),[Math.cos(a)*d,h/2,Math.sin(a)*d]);b.rotation.y=rand()*.4}
 for(const portal of (w.portals||[])){const pos=portal.position||[0,2.5,-8];const ring=new THREE.Mesh(new THREE.TorusGeometry(2.1,.16,12,48),new THREE.MeshStandardMaterial({color:portal.color||'#8ce8e3',emissive:portal.color||'#8ce8e3',emissiveIntensity:1.8,metalness:.25,roughness:.25}));ring.position.set(...pos);ring.castShadow=false;worldGroup.add(ring);const field=new THREE.Mesh(new THREE.CircleGeometry(1.94,48),new THREE.MeshBasicMaterial({color:portal.color||'#8ce8e3',transparent:true,opacity:.2,side:THREE.DoubleSide,depthWrite:false}));field.position.set(pos[0],pos[1],pos[2]-.035);worldGroup.add(field);portalMeshes.push({data:portal,ring,field})}
 entityCount.textContent=String(entities.length+portalMeshes.length);camera.position.set(...(w.spawn||[0,1.7,8]));yaw=0;pitch=0;updateCamera();entered=false;
 introPanel.classList.remove('hidden');introPanel.style.opacity='1';introPanel.style.pointerEvents='auto';mobileControls.style.display='none';$('#export-btn').disabled=false;hub.classList.add('hidden');showToast('Loaded '+w.name);
}
function updateCamera(){camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch}
function showToast(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove('show'),2300)}
function makeCard(item){
 const card=document.createElement('button');card.className='world-card';card.type='button';
 const art=document.createElement('div');art.className='world-art';art.style.setProperty('--world-color',item.color||'#3d7280');
 const orb=document.createElement('span');orb.className='world-orb';art.append(orb);
 const info=document.createElement('div');info.className='world-card-info';
 const category=document.createElement('span');category.className='world-category';category.textContent=item.category||'COMMUNITY WORLD';
 const name=document.createElement('strong');name.textContent=item.name;
 const desc=document.createElement('p');desc.textContent=item.description||'Explore this world.';
 const action=document.createElement('span');action.className='world-open';action.textContent='EXPLORE ↗';
 info.append(category,name,desc,action);card.append(art,info);card.addEventListener('click',()=>openCatalogWorld(item));return card;
}
async function openCatalogWorld(item){try{let data=item.data;if(!data){if(item.endpoint){const response=await fetch(new URL(item.endpoint,ETERYNX_API));if(!response.ok)throw new Error('World file unavailable');const payload=await response.json();if(!payload.ok||!payload.world)throw new Error('Invalid world API response');data={format:'eternyx-world',version:1,world:payload.world}}else{const response=await fetch(item.file);if(!response.ok)throw new Error('World file unavailable');data=await response.json()}}buildWorld(data)}catch(e){showToast(e.message)}}
function renderCatalog(){grid.replaceChildren();catalog.forEach(item=>grid.append(makeCard(item)));customWorlds.forEach(data=>grid.append(makeCard({name:data.world.name,description:data.world.description,color:data.world.environment?.sky,category:'MY WORLD',data})));$('#world-total').textContent=(catalog.length+customWorlds.length)+' worlds available'}
function openHub(){entered=false;document.exitPointerLock?.();hub.classList.remove('hidden');introPanel.classList.add('hidden');mobileControls.style.display='none';$('#export-btn').disabled=!worldData;worldName.textContent='MULTIVERSE HUB'}
function createWorld(){
 const name=prompt('Name your new world:','My new world');if(!name?.trim())return;
 const data={format:'eternyx-world',version:1,world:{name:name.trim().slice(0,48),title:name.trim().slice(0,60),description:'A world created with ETERYNX World Creator.',seed:Math.floor(Math.random()*999999),spawn:[0,1.7,8],environment:{sky:'#342e58',fog:'#342e58',ground:'#27233d',terrain:'#51456f'},palette:['#8b7bd1','#e7a6c8','#78c8d0','#e5d9b8'],structures:[]}};
 customWorlds.push(data);saveCustomWorlds();renderCatalog();buildWorld(data);showToast('Your world was created and saved on this device');
}
function activatePortal(){if(!activePortal)return;const destination=catalog.find(item=>item.id===activePortal.data.target);if(!destination){showToast('This portal destination is not available yet');return}openCatalogWorld(destination);showToast('Portal activated · '+destination.name)}
function enterWorld(){entered=true;introPanel.classList.add('hidden');mobileControls.style.display=matchMedia('(hover:none)').matches?'flex':'none';if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();showToast('You entered '+worldData.world.name)}
$('#enter-btn').addEventListener('click',enterWorld);$('#hub-btn').addEventListener('click',openHub);$('#home-link').addEventListener('click',e=>{e.preventDefault();openHub()});$('#create-btn').addEventListener('click',createWorld);
renderer.domElement.addEventListener('click',()=>{if(entered&&matchMedia('(pointer:fine)').matches&&!pointerLocked)renderer.domElement.requestPointerLock?.()});
document.addEventListener('pointerlockchange',()=>pointerLocked=document.pointerLockElement===renderer.domElement);
document.addEventListener('mousemove',e=>{if(!pointerLocked)return;yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0022,-1.48,1.48);updateCamera()});
document.addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyE'&&entered)activatePortal();if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()});document.addEventListener('keyup',e=>keys.delete(e.code));
const joystick=$('#joystick'),stick=$('#stick');let joystickPointer=null;
joystick.addEventListener('pointerdown',e=>{joystickPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);updateJoystick(e)});
joystick.addEventListener('pointermove',e=>{if(joystickPointer===e.pointerId)updateJoystick(e)});
function updateJoystick(e){const r=joystick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.min(36,Math.hypot(dx,dy)),a=Math.atan2(dy,dx),x=Math.cos(a)*len,y=Math.sin(a)*len;stick.style.transform=`translate(${x}px,${y}px)`;moveSide=x/36;moveForward=-y/36}
function releaseJoystick(){joystickPointer=null;moveSide=moveForward=0;stick.style.transform=''}
joystick.addEventListener('pointerup',releaseJoystick);joystick.addEventListener('pointercancel',releaseJoystick);
renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&entered)touchLook={x:e.clientX,y:e.clientY}});
renderer.domElement.addEventListener('pointermove',e=>{if(!touchLook||e.pointerType!=='touch')return;yaw-=(e.clientX-touchLook.x)*.006;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-touchLook.y)*.006,-1.48,1.48);touchLook={x:e.clientX,y:e.clientY};updateCamera()});
renderer.domElement.addEventListener('pointerup',()=>touchLook=null);renderer.domElement.addEventListener('pointercancel',()=>touchLook=null);
$('#import-btn').addEventListener('click',()=>fileInput.click());
fileInput.addEventListener('change',async()=>{const f=fileInput.files?.[0];if(!f)return;try{const data=validWorld(JSON.parse(await f.text()));customWorlds.push(data);saveCustomWorlds();renderCatalog();buildWorld(data);showToast('Imported world added to your library')}catch(e){showToast(e.message||'Could not import world')}fileInput.value=''});
$('#export-btn').addEventListener('click',()=>{if(!worldData)return;const blob=new Blob([JSON.stringify(worldData,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(worldData.world.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')||'world')+'.etx';a.click();URL.revokeObjectURL(url);showToast('World exported as .etx')});
const clock=new THREE.Clock();function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);if(entered){activePortal=null;for(const portal of portalMeshes){portal.ring.rotation.z+=dt*.35;portal.field.rotation.z-=dt*.12;const p=new THREE.Vector3(...(portal.data.position||[0,2.5,-8]));if(camera.position.distanceTo(p)<4.5)activePortal=portal}portalHint.hidden=!activePortal;if(activePortal)portalHint.textContent=`E · ENTER ${activePortal.data.label||'PORTAL'}`;const f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+moveForward,s=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+moveSide;const dir=new THREE.Vector3(s,0,-f).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);camera.position.addScaledVector(dir,(keys.has('ShiftLeft')?13:6)*dt);camera.position.y=1.7;coordinates.textContent=`X ${camera.position.x.toFixed(1)} Y 1.7 Z ${camera.position.z.toFixed(1)}`}renderer.render(scene,camera)}
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}
new ResizeObserver(resize).observe(viewport);resize();
const ETERYNX_API='https://eterynx.cristopheriguaran-7.workers.dev';

const GITHUB_SESSION_KEY='eterynx:github-session';
let githubSession=sessionStorage.getItem(GITHUB_SESSION_KEY)||'';
let githubPollTimer=null, githubPollId='';
function githubHeaders(){return {'content-type':'application/json',...(githubSession?{authorization:`Bearer ${githubSession}`}:{})}}
async function githubRequest(path,options={}){const response=await fetch(`${ETERYNX_API}${path}`,{...options,headers:{...githubHeaders(),...(options.headers||{})}});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error?.message||'GitHub request failed');return payload}
function setGithubUser(user){const target=$('#github-user');if(!user){target.classList.add('hidden');target.replaceChildren();$('#github-status').textContent='Sign in to connect your GitHub repositories and manage your worlds.';$('#github-login').classList.remove('hidden');$('#github-refresh').classList.add('hidden');$('#github-logout').classList.add('hidden');$('#github-repo-browser').classList.add('hidden');$('#github-account-btn').textContent='Sign in with GitHub';return}const avatar=document.createElement('img');avatar.src=user.avatar_url;avatar.alt='';const label=document.createElement('strong');label.textContent=user.name||user.login;const handle=document.createElement('span');handle.textContent='@'+user.login;target.replaceChildren(avatar,label,handle);target.classList.remove('hidden');$('#github-status').textContent='Your GitHub account is connected. Select a public repository to add it to your ETERYNX library.';$('#github-login').classList.add('hidden');$('#github-refresh').classList.remove('hidden');$('#github-logout').classList.remove('hidden');$('#github-repo-browser').classList.remove('hidden');$('#github-account-btn').textContent='@'+user.login}
async function loadGithubRepositories(){const list=$('#github-repo-list');list.textContent='Loading repositories…';try{const [repos,connected]=await Promise.all([githubRequest('/api/github/repos'),githubRequest('/api/github/connections')]);list.replaceChildren();if(!repos.repositories.length){list.textContent='No public repositories found.'}for(const repo of repos.repositories){const row=document.createElement('div');row.className='github-repo-row';const details=document.createElement('div');const name=document.createElement('strong');name.textContent=repo.full_name;const desc=document.createElement('span');desc.textContent=repo.description||'No description';details.append(name,desc);const action=document.createElement('button');action.textContent=connected.repositories.some(item=>item.full_name.toLowerCase()===repo.full_name.toLowerCase())?'Connected':'Connect';action.disabled=action.textContent==='Connected';action.addEventListener('click',()=>connectGithubRepository(repo.full_name));row.append(details,action);list.append(row)}renderGithubConnections(connected.repositories)}catch(error){list.textContent=error.message}}
function renderGithubConnections(items){const target=$('#github-connected-list');target.replaceChildren();if(!items.length)return;const heading=document.createElement('h3');heading.textContent='Connected repositories';target.append(heading);for(const item of items){const row=document.createElement('div');row.className='connected-repo';const link=document.createElement('a');link.href=item.html_url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=item.full_name;const status=document.createElement('span');status.textContent=item.world_path?'ETX world detected':'Repository connected';row.append(link,status);if(item.world_path){const open=document.createElement('button');open.className='open-repo-world';open.textContent='Open world';open.addEventListener('click',async()=>{try{const result=await githubRequest(`/api/github/connections/${item.full_name}/world`);buildWorld(result.world);showToast('Imported '+result.world.world.name+' from GitHub')}catch(error){showToast(error.message)}});row.append(open)}target.append(row)}}
async function connectGithubRepository(fullName){try{const result=await githubRequest('/api/github/connections',{method:'POST',body:JSON.stringify({full_name:fullName})});showToast('Connected '+result.repository.full_name);await loadGithubRepositories()}catch(error){showToast(error.message)}}
async function refreshGithubSession(){if(!githubSession){setGithubUser(null);return}try{const result=await githubRequest('/api/auth/me');setGithubUser(result.user);await loadGithubRepositories()}catch{sessionStorage.removeItem(GITHUB_SESSION_KEY);githubSession='';setGithubUser(null)}}
async function beginGithubDeviceFlow(){
 const dialog=$('#github-device-dialog'),status=$('#github-device-status'),code=$('#github-device-code');
 const buttons=[$('#github-login'),$('#github-account-btn')].filter(Boolean);
 if(githubPollId)return;
 buttons.forEach(button=>{button.disabled=true;button.setAttribute('aria-busy','true')});
 dialog.classList.remove('hidden');code.textContent='…';status.textContent='Connecting securely to GitHub…';
 try{
  const start=await githubRequest('/api/auth/github/device/start',{method:'POST',signal:AbortSignal.timeout(15000)});
  if(!start.poll_id||!start.user_code||!start.verification_uri)throw new Error('GitHub returned an incomplete device authorization response.');
  githubPollId=start.poll_id;code.textContent=start.user_code;
  $('#github-device-link').href=start.verification_uri;
  status.textContent='Open GitHub, enter the code, and approve ETERYNX. This window will finish automatically.';
  const poll=async()=>{
   if(!githubPollId)return;
   try{
    const result=await githubRequest('/api/auth/github/device/poll',{method:'POST',body:JSON.stringify({poll_id:githubPollId})});
    if(result.pending){githubPollTimer=setTimeout(poll,Math.max(2,result.retry_after||start.interval)*1000);return}
    if(result.authenticated&&result.session_id){
     sessionStorage.setItem(GITHUB_SESSION_KEY,result.session_id);githubSession=result.session_id;githubPollId='';
     dialog.classList.add('hidden');setGithubUser(result.user);await loadGithubRepositories();showToast('GitHub connected successfully');return;
    }
    throw new Error(result.error?.message||'GitHub authorization could not be completed.');
   }catch(error){githubPollId='';status.textContent='Authorization error: '+(error.message||'Unknown error');showToast(error.message||'GitHub authorization failed');}
  };
  githubPollTimer=setTimeout(poll,Math.max(2,start.interval)*1000);
 }catch(error){status.textContent='Could not start GitHub sign-in: '+(error.message||'Unknown error');showToast(error.message||'GitHub sign-in failed');}
 finally{buttons.forEach(button=>{button.disabled=false;button.removeAttribute('aria-busy')})}
}
$('#github-login').addEventListener('click',beginGithubDeviceFlow);
$('#github-device-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#github-device-code').textContent);$('#github-device-status').textContent='Code copied. Enter it on GitHub.'}catch{$('#github-device-status').textContent='Select and copy the code above.'}});
$('#github-device-cancel').addEventListener('click',()=>{if(githubPollTimer)clearTimeout(githubPollTimer);githubPollTimer=null;githubPollId='';$('#github-device-dialog').classList.add('hidden')});
$('#github-account-btn').addEventListener('click',beginGithubDeviceFlow);
$('#github-refresh').addEventListener('click',loadGithubRepositories);
$('#github-logout').addEventListener('click',async()=>{try{await githubRequest('/api/auth/logout',{method:'POST'})}catch{}sessionStorage.removeItem(GITHUB_SESSION_KEY);githubSession='';setGithubUser(null);showToast('Signed out of GitHub')});
$('#github-connect-form').addEventListener('submit',async event=>{event.preventDefault();const raw=$('#github-repo-url').value.trim();const match=raw.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i)||raw.match(/^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)$/);if(!match){showToast('Enter a valid GitHub repository URL');return}await connectGithubRepository(match[1].replace(/\.git$/,''));$('#github-repo-url').value=''});
function consumeGithubCallback(){const params=new URLSearchParams(location.hash.slice(1));const session=params.get('github_session');if(session&&/^[a-f0-9]{64}$/.test(session)){sessionStorage.setItem(GITHUB_SESSION_KEY,session);githubSession=session;history.replaceState(null,'',location.pathname+location.search);showToast('GitHub connected successfully')}}


/* ETERYNX AI Studio: provider-aware task handoff */
const AI_PROVIDERS={
 opencode:{name:'OpenCode',url:'https://opencode.ai/'},
 claude:{name:'Claude Code',url:'https://claude.ai/new'},
 antigravity:{name:'Google Antigravity',url:'https://antigravity.google/'},
 copilot:{name:'GitHub Copilot',url:'https://github.com/copilot'},
 codex:{name:'ChatGPT Codex',url:'https://chatgpt.com/codex'}
};
function buildAiTask(){
 const request=$('#ai-task').value.trim();
 if(!request)throw new Error('Describe what you want to create first.');
 const world=worldData?JSON.stringify(worldData,null,2):'No world is currently loaded. Start by proposing a valid ETERYNX .etx world document.';
 const repoContext='Repository: https://github.com/Reaccionador2Jeje/ETERYNX\nStack: Vite + JavaScript ES modules + Three.js.\nRead AGENTS.md before changing files. Preserve .etx format version 1 and validate all imported data. Keep desktop and Android touch controls working. Do not add fake controls, placeholders, secrets, or claim unimplemented features.';
 return [
  'You are helping build a 3D world inside ETERYNX.',
  repoContext,
  'TASK FROM THE WORLD CREATOR:\n'+request,
  'CURRENT WORLD CONTEXT (.etx JSON):\n'+world,
  'IMPLEMENTATION REQUIREMENTS:',
  '- Make concrete, complete changes in the connected ETERYNX repository when repository tools are available.',
  '- For scene content, use the existing world schema and Three.js runtime; do not silently break older .etx files.',
  '- If proposing a world edit, return a complete valid .etx JSON document, not fragments.',
  '- Explain changed files and report checks actually executed. Ask before destructive actions or publishing.'
 ].join('\n\n');
}
$('#ai-studio-btn').addEventListener('click',()=>$('#ai-studio').classList.toggle('hidden'));
$('#ai-studio-close').addEventListener('click',()=>$('#ai-studio').classList.add('hidden'));
$('#ai-provider').addEventListener('change',()=>{
 const p=AI_PROVIDERS[$('#ai-provider').value];
 $('#ai-open-provider').textContent='Open '+p.name+' ↗';
});
$('#ai-copy-prompt').addEventListener('click',async()=>{
 try{await navigator.clipboard.writeText(buildAiTask());showToast('AI task and world context copied')}
 catch(error){showToast('Clipboard unavailable. Check browser permissions.')}
});
$('#ai-open-provider').addEventListener('click',()=>{
 const p=AI_PROVIDERS[$('#ai-provider').value];
 window.open(p.url,'_blank','noopener,noreferrer');
});

// Optional local agent bridge. The token is kept in memory only.
let bridgeAgents=[];
let bridgeConnected=false;
let bridgeBusy=false;
function bridgeBase(){return ($('#ai-bridge-url').value.trim()||'http://127.0.0.1:4179').replace(/\\/$/,'')}
function bridgeHeaders(){return {'authorization':'Bearer '+$('#ai-bridge-token').value.trim(),'content-type':'application/json'}}
function bridgeStatus(message){$('#ai-bridge-status').textContent=message}
function updateBridgeRunButton(){
 const selected=$('#ai-provider').value;
 const supported=bridgeAgents.some(agent=>agent.id===selected&&agent.available);
 $('#ai-run-local').disabled=!bridgeConnected||!supported||bridgeBusy;
}
async function bridgeRequest(path,options={}){
 const response=await fetch(bridgeBase()+path,{...options,headers:{...bridgeHeaders(),...(options.headers||{})}});
 const payload=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(payload.error||'Local bridge request failed');
 return payload;
}
$('#ai-bridge-connect').addEventListener('click',async()=>{
 bridgeStatus('Connecting to Lubuntu…');
 try{
  const health=await fetch(bridgeBase()+'/api/health');
  if(!health.ok)throw new Error('Bridge is not responding at this address.');
  const payload=await bridgeRequest('/api/agents');
  bridgeAgents=payload.agents||[];
  bridgeConnected=true;
  const ready=bridgeAgents.filter(agent=>agent.available).map(agent=>agent.name);
  bridgeStatus(ready.length?'Connected · Available: '+ready.join(', '):'Connected, but no supported agent CLI was detected. Install and sign in to a supported CLI.');
  updateBridgeRunButton();
 }catch(error){bridgeConnected=false;bridgeAgents=[];updateBridgeRunButton();bridgeStatus(error.message+' Keep the bridge terminal running and check the token.')}
});
$('#ai-provider').addEventListener('change',updateBridgeRunButton);
$('#ai-run-local').addEventListener('click',async()=>{
 if(bridgeBusy)return;
 try{
  const prompt=buildAiTask();
  bridgeBusy=true;updateBridgeRunButton();
  $('#ai-bridge-output').hidden=false;$('#ai-bridge-output').textContent='Submitting task…';
  const created=await bridgeRequest('/api/tasks',{method:'POST',body:JSON.stringify({agent:$('#ai-provider').value,prompt})});
  const taskId=created.task.id;
  bridgeStatus('Task submitted. Approve it in the Lubuntu terminal by typing YES.');
  const poll=async()=>{
   try{
    const result=await bridgeRequest('/api/tasks/'+taskId);
    const task=result.task;
    $('#ai-bridge-output').textContent=(task.output||'').slice(-12000)||(task.status==='awaiting_approval'?'Waiting for terminal approval…':task.status==='running'?'Agent is working…':'No output yet.');
    if(['awaiting_approval','running'].includes(task.status)){setTimeout(poll,1600);return}
    bridgeBusy=false;updateBridgeRunButton();
    bridgeStatus(task.status==='completed'?'Task completed. Review the repository changes before committing.':task.status==='rejected'?'Task rejected in terminal.':'Task '+task.status+(task.error?' · '+task.error:''));
   }catch(error){bridgeBusy=false;updateBridgeRunButton();bridgeStatus('Could not read task status: '+error.message)}
  };
  setTimeout(poll,700);
 }catch(error){bridgeBusy=false;updateBridgeRunButton();bridgeStatus(error.message)}
});

async function loadWorldCatalog(){try{const response=await fetch(`${ETERYNX_API}/api/worlds`);if(!response.ok)throw new Error('World API unavailable');const payload=await response.json();if(!payload.ok||!Array.isArray(payload.worlds))throw new Error('Invalid world catalog response');catalog.push(...payload.worlds);showToast('Connected to ETERYNX World API')}catch(apiError){try{const response=await fetch(`${import.meta.env.BASE_URL}worlds/index.json`);if(!response.ok)throw new Error('World directory unavailable');catalog.push(...await response.json());showToast('Using offline catalog fallback')}catch{showToast('Could not load world catalog')}}renderCatalog();openHub()}
consumeGithubCallback();
refreshGithubSession();
loadWorldCatalog();
engineStatus.textContent='WEBGL · RUNTIME READY';animate();