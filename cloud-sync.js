/* GitHub private-repository sync. A remembered token stays on this browser. */
(() => {
'use strict';
const REPO='qingyu308/YiShu-data', FILE='timetable.json';
const API='https://api.github.com/repos/'+REPO;
const DATA_KEY='school_timetable_v1', TOKEN_KEY='school_timetable_github_token', BASE_KEY='school_timetable_github_baseline_v1';
let token='', sha=null, ready=false, busy=false, writing=false, dirty=false, timer=null, panel=null, generation=0, reading=false, interaction=0;
let getState, replaceState;
const valid=x=>x && typeof x==='object' && Array.isArray(x.classes) && Array.isArray(x.teachers) && Array.isArray(x.lessons);
function read(key){try{return localStorage.getItem(key)}catch{return undefined}}
function write(key,value){try{localStorage.setItem(key,value);return true}catch{return false}}
function remove(key){try{localStorage.removeItem(key);return true}catch{return false}}
function baseline(){try{const b=JSON.parse(read(BASE_KEY));return b&&typeof b.data==='string'&&typeof b.sha==='string'?b:null}catch{return null}}
function snapshot(){return JSON.stringify(getState())}
function recordBaseline(value,remoteSha){return write(BASE_KEY,JSON.stringify({data:typeof value==='string'?value:JSON.stringify(value),sha:remoteSha}))}
function status(message){const el=document.getElementById('cloud-status');if(el)el.textContent=message;const box=document.getElementById('cloud-message');if(box)box.textContent=message;}
function syncView(){const s=document.getElementById('cloud-connection');if(s)s.textContent=ready?'已连接，修改后会自动同步。':'未开始自动同步，请查看下方提示。';}
function fail(message){ready=false;clearTimeout(timer);status(message);syncView();}
async function request(path,options={}){
 return fetch(API+path,{...options,headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(options.body?{'Content-Type':'application/json'}:{})}});
}
function encode(value){const bytes=new TextEncoder().encode(JSON.stringify(value));let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);}
function decode(value){let binary=atob(value.replace(/\s/g,'')),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
function choices(){const el=document.getElementById('cloud-choices');if(el)el.hidden=false;}
function isSafeLocal(current,stored,base){
 // Never assume a previously saved timetable without a baseline is disposable.
 return stored===null || (!!base && current===base.data && stored===base.data);
}
async function connectWithToken(value,remember){
 if(busy){status('同步正在进行，请稍候。');return;}
 if(!value){status('请输入 GitHub 访问令牌。');return;}
 busy=true;reading=true;token=value;ready=false;sha=null;const startGeneration=++generation;
 const startState=snapshot(), startStored=read(DATA_KEY), base=baseline(),startInteraction=interaction;
 if(startStored!==null&&!isSafeLocal(startState,startStored,base))dirty=true;
 syncView();status('正在连接 GitHub…');
 try{
  const repo=await request('');if(!repo.ok)throw Error('无法访问数据仓库，请检查令牌是否有该私有仓库的读取和写入权限。');
  const info=await repo.json();if(token!==value)return;if(info.private!==true)throw Error('数据仓库不是私有仓库，已停止连接。');
  const res=await request('/contents/'+FILE);
  if(res.status!==404&&!res.ok)throw Error('读取云端课表失败（'+res.status+'）。');
  let data=null,parsed=null;
  if(res.ok){data=await res.json();if(token!==value)return;if(data.encoding!=='base64'||!data.content||!data.sha)throw Error('云端数据格式无法读取，请联系维护人员。');parsed=decode(data.content);if(!valid(parsed))throw Error('云端课表格式无效，已停止同步。');sha=data.sha;}
  if(token!==value)return;
  let credentialWarning='';
  if(remember===true&&!write(TOKEN_KEY,token))credentialWarning='令牌未能保存，下次需要重新输入。';
  if(remember===false&&!remove(TOKEN_KEY))credentialWarning='未能移除浏览器中的旧令牌，请检查浏览器设置。';
  if(!data){choices();status((dirty?'云端还没有课表，本机有内容。请确认后选择上传，并先导出备份。':'云端还没有课表。确认本机内容后，选择上传；不会自动上传。')+credentialWarning);syncView();return;}
  // Re-check after each network request: edits in this or another tab must win.
  const current=snapshot(), stored=read(DATA_KEY);
  if(generation!==startGeneration||interaction!==startInteraction||document.querySelector('#modal-root .modal-overlay')||current!==startState||stored!==startStored||!isSafeLocal(current,stored,base)){
   dirty=true;choices();status('本机可能有未同步的修改，已暂停自动下载。请先导出本机备份，再选择云端或本机版本。'+credentialWarning);syncView();return;
  }
  replaceState(parsed);generation++;dirty=false;ready=true;
  const saved=recordBaseline(parsed,sha);
  status((saved?'已同步至 GitHub':'已下载云端课表，但无法保存同步标记；下次打开可能需要手动确认。')+credentialWarning);syncView();
 }catch(e){if(token===value)fail(e instanceof TypeError?'连接失败，请检查网络；本机课表仍保留。':e.message);}
 finally{busy=false;reading=false;}
}
async function connect(){
 const field=document.getElementById('cloud-token'), value=field?.value.trim()||'';
 const remember=!!document.getElementById('cloud-remember')?.checked;
 if(field)field.value='';
 await connectWithToken(value,remember);
}
async function download(){
 if(busy){status('同步正在进行，请稍候。');return;}
 if(!token||!sha){status('云端没有可下载的课表，请先连接。');return;}
 if(!confirm('下载云端课表会替换此浏览器里当前的课表。请先导出本机备份。确定继续吗？'))return;
 busy=true;reading=true;const startGeneration=generation,startState=snapshot(),startStored=read(DATA_KEY),startInteraction=interaction;
 try{
  status('正在下载云端课表…');const res=await request('/contents/'+FILE);if(!res.ok)throw Error('读取失败（'+res.status+'）。');
  const data=await res.json();if(data.encoding!=='base64'||!data.content||!data.sha)throw Error('云端课表格式无法读取。');const value=decode(data.content);if(!valid(value))throw Error('云端课表格式无效。');
  if(generation!==startGeneration||interaction!==startInteraction||document.querySelector('#modal-root .modal-overlay')||snapshot()!==startState||read(DATA_KEY)!==startStored)throw Error('下载期间您正在编辑或本机课表发生变化，已取消替换。请先备份本机课表。');
  replaceState(value);sha=data.sha;dirty=false;ready=true;generation++;
  status(recordBaseline(value,sha)?'已同步至 GitHub':'已下载云端课表，但无法保存同步标记；下次打开可能需要手动确认。');syncView();
 }catch(e){fail(e instanceof TypeError?'下载失败，请检查网络；本机课表未被替换。':e.message);}finally{busy=false;reading=false;}
}
async function firstUpload(){
 if(busy){status('同步正在进行，请稍候。');return;}
 if(!token){status('请先连接私有仓库。');return;}
 const text=sha?'将用本机课表替换云端课表。建议先分别导出本机和云端备份。确定继续吗？':'确定将此浏览器里的课表首次保存到 GitHub 私有仓库吗？';
 if(!confirm(text))return;
 ready=true;dirty=true;generation++;syncView();await flush();
}
async function flush(){
 clearTimeout(timer);if(!ready||!token||busy||!dirty)return;
 const snap=snapshot(),stored=read(DATA_KEY);
 if(stored!==null&&stored!==snap){dirty=true;fail('另一标签页的本机课表发生变化，已暂停同步。请先备份并重新打开网页。');return;}
 busy=true;writing=true;const version=generation;const priorSha=sha;dirty=false;status('正在同步到 GitHub…');
 try{
  const body={message:'Update timetable',content:encode(JSON.parse(snap)),...(priorSha?{sha:priorSha}:{})};
  const res=await request('/contents/'+FILE,{method:'PUT',body:JSON.stringify(body)});
  if(res.status===409||res.status===422){dirty=true;fail('云端课表已变化或无法创建文件，本机修改仍在。请先导出本机备份，再重新连接并核对云端版本。');return;}
  if(!res.ok){dirty=true;throw Error('同步失败（'+res.status+'），本机修改仍在。请检查权限及网络后重新连接。');}
  const data=await res.json();if(!data.content||!data.content.sha){dirty=true;throw Error('未能确认云端保存结果，请重新连接后核对。');}
  sha=data.content.sha;const marked=recordBaseline(snap,sha);
  if(generation!==version||snapshot()!==snap||read(DATA_KEY)!==stored)dirty=true;
  if(dirty){status('还有修改等待同步…');}else status(marked?'已同步至 GitHub':'已保存到 GitHub，但无法保存本机同步标记；下次打开可能需要确认。');
 }catch(e){dirty=true;fail(e instanceof TypeError?'网络连接失败，本机修改仍在。请检查网络并重新连接。':e.message);}
 finally{busy=false;writing=false;if(ready&&dirty)timer=setTimeout(flush,1000);}
}
function onChange(){generation++;dirty=true;if(!ready){status('本机有修改，尚未同步到 GitHub');return;}status('本机有修改，等待同步…');clearTimeout(timer);timer=setTimeout(flush,1200);}
function disconnect(){
 if(busy){status('同步正在进行，请稍候。');return;}
 if(dirty&&!confirm('有修改尚未同步到 GitHub，断开后修改仅保存在本机。建议先导出备份。确定断开吗？'))return;
 token='';sha=null;ready=false;generation++;clearTimeout(timer);
 const choicesEl=document.getElementById('cloud-choices');if(choicesEl)choicesEl.hidden=true;
 status('未连接 GitHub，本机保存');syncView();
}
function forget(){
 if(busy){status('同步正在进行，请稍候。');return;}
 if(dirty&&!confirm('本机有未同步修改。移除令牌不会删除课表，但请先导出备份。确定移除吗？'))return;
 if(!remove(TOKEN_KEY)){status('无法移除已保存的令牌，请检查浏览器设置。');return;}
 token='';ready=false;sha=null;generation++;clearTimeout(timer);
 const choicesEl=document.getElementById('cloud-choices');if(choicesEl)choicesEl.hidden=true;
 const remember=document.getElementById('cloud-remember');if(remember)remember.checked=false;
 status('已移除本机保存的令牌；课表仍保存在本机。');syncView();
}
function openPanel(){
 if(panel)return;panel=document.createElement('div');panel.className='cloud-overlay';panel.innerHTML=`<div class="cloud-dialog" role="dialog" aria-modal="true" aria-labelledby="cloud-title"><h2 id="cloud-title">GitHub 同步</h2><p>同步到 GitHub 私有仓库。每台电脑首次使用时输入有该仓库读写权限的访问令牌。</p><p>在 GitHub <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">创建细粒度访问令牌</a>：只选择 <strong>YiShu-data</strong> 仓库，权限 <strong>Contents</strong> 选择 <strong>Read and write</strong>。</p><p class="muted">选择记住令牌后，令牌保存在此浏览器，下次打开会自动连接。请只在可信设备使用；同一网站中的代码可能读取该令牌。不要把令牌发到聊天里。并非实时多人协作。</p><label for="cloud-token">GitHub 访问令牌</label><input id="cloud-token" type="password" autocomplete="off" spellcheck="false" placeholder="粘贴访问令牌"><label><input id="cloud-remember" type="checkbox" checked style="width:auto"> 在此浏览器记住令牌并自动连接</label><div class="cloud-actions"><button class="btn primary" id="cloud-connect">连接 GitHub</button><button class="btn" id="cloud-disconnect">断开连接</button><button class="btn" id="cloud-forget">移除本机保存的令牌</button></div><p id="cloud-connection"></p><div id="cloud-choices" hidden><p>本机或云端内容可能被替换，请先备份并选择要保留的版本。</p><div class="cloud-actions"><button class="btn" id="cloud-download">下载云端课表到本机</button><button class="btn" id="cloud-upload">将本机课表保存到云端</button></div></div><p id="cloud-message" role="status"></p><div class="cloud-actions"><button class="btn" id="cloud-close">关闭</button></div></div>`;
 document.body.appendChild(panel);document.getElementById('cloud-connect').onclick=connect;document.getElementById('cloud-download').onclick=download;document.getElementById('cloud-upload').onclick=firstUpload;document.getElementById('cloud-disconnect').onclick=disconnect;document.getElementById('cloud-forget').onclick=forget;document.getElementById('cloud-close').onclick=()=>{panel.remove();panel=null;};syncView();
 const msg=document.getElementById('cloud-message'),current=document.getElementById('cloud-status');if(msg&&current)msg.textContent=current.textContent;
 if(token)choices();
}
function init(callbacks){
 getState=callbacks.getState;replaceState=callbacks.replaceState;const footer=document.querySelector('.sidebar-footer');if(!footer)return;
 footer.innerHTML='<span id="cloud-status">未连接 GitHub，本机保存</span><br>请定期导出备份<br><button type="button" class="cloud-open" id="cloud-open">设置 GitHub 同步</button>';document.getElementById('cloud-open').onclick=openPanel;
 const saved=read(TOKEN_KEY);if(saved)connectWithToken(saved,null);
}
window.addEventListener('storage',e=>{
 if(e.key===DATA_KEY){generation++;dirty=true;fail('另一标签页修改了本机课表，已暂停同步。请先备份并重新打开网页。');}
 if(e.key===TOKEN_KEY){generation++;token='';ready=false;clearTimeout(timer);status('本机令牌已在其他页面变更，自动同步已停止，请重新打开网页。');syncView();}
});
for(const name of ['pointerdown','keydown','input','change'])document.addEventListener(name,e=>{if(reading&&e.isTrusted!==false)interaction++;},true);
window.addEventListener('beforeunload',e=>{if(writing||(dirty&&(token||read(TOKEN_KEY)||baseline()))){e.preventDefault();e.returnValue='';}});
window.TimetableCloud={init,onChange};
})();
