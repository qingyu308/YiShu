/* GitHub private-repository sync; the access token lives only in this page's memory. */
(() => {
'use strict';
const REPO='qingyu308/YiShu-data', FILE='timetable.json';
const API='https://api.github.com/repos/'+REPO;
let token='', sha=null, ready=false, busy=false, writing=false, dirty=false, timer=null, panel=null, generation=0;
let getState, replaceState;
const valid=x=>x && typeof x==='object' && Array.isArray(x.classes) && Array.isArray(x.teachers) && Array.isArray(x.lessons);
function status(message){const el=document.getElementById('cloud-status');if(el)el.textContent=message;const box=document.getElementById('cloud-message');if(box)box.textContent=message;}
function syncView(){const s=document.getElementById('cloud-connection');if(s)s.textContent=ready?'已连接，修改后会自动同步。':'尚未连接。连接后可选择云端或本机数据。';}
function fail(message){ready=false;clearTimeout(timer);status(message);syncView();}
async function request(path,options={}){
 const response=await fetch(API+path,{...options,headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(options.body?{'Content-Type':'application/json'}:{})}});
 return response;
}
function encode(value){const bytes=new TextEncoder().encode(JSON.stringify(value));let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);}
function decode(value){let binary=atob(value.replace(/\s/g,'')), bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
async function connect(){
 if(busy){status('同步正在进行，请稍候。');return;}busy=true;
 const field=document.getElementById('cloud-token');const value=field.value.trim();if(!value){busy=false;status('请输入 GitHub 访问令牌。');return;}
 token=value;field.value='';ready=false;sha=null;generation++;syncView();status('正在检查私有仓库…');
 try{
  const repo=await request('');if(!repo.ok)throw Error('无法访问数据仓库，请检查令牌是否有该私有仓库的读取和写入权限。');
  const info=await repo.json();if(info.private!==true)throw Error('数据仓库不是私有仓库，已停止连接。');
  const res=await request('/contents/'+FILE);
  if(res.status===404){sha=null;status('云端还没有课表。确认本机是要上传的数据后，点击“将本机课表保存到云端”。');}
  else if(!res.ok)throw Error('读取云端课表失败（'+res.status+'）。');
  else {const data=await res.json();if(data.encoding!=='base64'||!data.content||!data.sha)throw Error('云端数据格式无法读取，请联系维护人员。');const parsed=decode(data.content);if(!valid(parsed))throw Error('云端课表格式无效，已停止同步。');sha=data.sha;status(dirty?'本机有尚未同步的修改。请先导出备份，再选择云端或本机版本。':'已找到云端课表。请选择“下载云端课表”或“将本机课表保存到云端”。');}
  const choices=document.getElementById('cloud-choices');if(choices)choices.hidden=false;syncView();
 }catch(e){token='';fail(e instanceof TypeError?'连接失败，请检查网络后重试。':e.message);}finally{busy=false;}
}
async function download(){
 if(busy){status('同步正在进行，请稍候。');return;}
 if(!token||!sha){status('云端没有可下载的课表，请先连接。');return;}
 if(!confirm('下载云端课表会替换此浏览器里当前的课表。请先导出本机备份。确定继续吗？'))return;
 busy=true;const startGeneration=generation;
 try{status('正在下载云端课表…');const res=await request('/contents/'+FILE);if(!res.ok)throw Error('读取失败（'+res.status+'）。');const data=await res.json();if(data.encoding!=='base64'||!data.content||!data.sha)throw Error('云端课表格式无法读取。');const value=decode(data.content);if(!valid(value))throw Error('云端课表格式无效。');if(generation!==startGeneration)throw Error('下载期间本机课表发生变化，已取消替换。请先备份本机课表。');replaceState(value);sha=data.sha;dirty=false;ready=true;generation++;status('已同步至 GitHub');syncView();}catch(e){fail(e instanceof TypeError?'下载失败，请检查网络；本机课表未被替换。':e.message);}finally{busy=false;}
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
 busy=true;writing=true;const version=generation;const snapshot=getState();const priorSha=sha;dirty=false;status('正在同步到 GitHub…');
 try{
  const body={message:'Update timetable',content:encode(snapshot),...(priorSha?{sha:priorSha}:{})};
  const res=await request('/contents/'+FILE,{method:'PUT',body:JSON.stringify(body)});
  if(res.status===409||res.status===422){dirty=true;fail('云端课表已变化或无法创建文件，本机修改仍在。请先导出本机备份，再重新连接并核对云端版本。');return;}
  if(!res.ok){dirty=true;throw Error('同步失败（'+res.status+'），本机修改仍在。请检查权限及网络后重新连接。');}
  const data=await res.json();if(!data.content||!data.content.sha){dirty=true;throw Error('未能确认云端保存结果，请重新连接后核对。');}
  sha=data.content.sha;
  if(generation!==version)dirty=true;
  if(dirty){status('还有修改等待同步…');}else status('已同步至 GitHub');
 }catch(e){dirty=true;fail(e instanceof TypeError?'网络连接失败，本机修改仍在。请检查网络并重新连接。':e.message);}
 finally{busy=false;writing=false;if(ready&&dirty)timer=setTimeout(flush,1000);}
}
function onChange(){generation++;if(!ready)return;dirty=true;status('本机有修改，等待同步…');clearTimeout(timer);timer=setTimeout(flush,1200);}
function disconnect(){if(busy){status('同步正在进行，请稍候。');return;}if(dirty&&!confirm('有修改尚未同步到 GitHub，断开后修改仅保存在本机。建议先导出备份。确定断开吗？'))return;token='';sha=null;ready=false;dirty=false;generation++;clearTimeout(timer);document.getElementById('cloud-choices').hidden=true;status('未连接 GitHub，本机保存');syncView();}
function openPanel(){
 if(panel)return;panel=document.createElement('div');panel.className='cloud-overlay';panel.innerHTML=`<div class="cloud-dialog" role="dialog" aria-modal="true" aria-labelledby="cloud-title"><h2 id="cloud-title">GitHub 同步</h2><p>课表保存在 GitHub 私有仓库中。每台电脑使用时，需要输入有该仓库读写权限的 GitHub 访问令牌。</p><p>在 GitHub <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">创建细粒度访问令牌</a>：仓库选择 <strong>YiShu-data</strong>，仓库权限 <strong>Contents</strong> 选择 <strong>Read and write</strong>，设置有效期。</p><p class="muted">令牌只保存在当前网页会话内，关闭或刷新网页后需要重新连接。请勿把令牌发给他人。另一台电脑修改后，请重新连接并下载云端课表；这不是实时多人协作。</p><label for="cloud-token">GitHub 访问令牌</label><input id="cloud-token" type="password" autocomplete="off" spellcheck="false" placeholder="粘贴访问令牌"><div class="cloud-actions"><button class="btn primary" id="cloud-connect">连接 GitHub</button><button class="btn" id="cloud-disconnect">断开连接</button></div><p id="cloud-connection"></p><div id="cloud-choices" hidden><p>请选择要保留的课表，确认后才会开始自动同步。</p><div class="cloud-actions"><button class="btn" id="cloud-download">下载云端课表到本机</button><button class="btn" id="cloud-upload">将本机课表保存到云端</button></div></div><p id="cloud-message" role="status"></p><div class="cloud-actions"><button class="btn" id="cloud-close">关闭</button></div></div>`;
 document.body.appendChild(panel);document.getElementById('cloud-connect').onclick=connect;document.getElementById('cloud-download').onclick=download;document.getElementById('cloud-upload').onclick=firstUpload;document.getElementById('cloud-disconnect').onclick=disconnect;document.getElementById('cloud-close').onclick=()=>{panel.remove();panel=null;};syncView();
 if(token)document.getElementById('cloud-choices').hidden=false;
}
function init(callbacks){getState=callbacks.getState;replaceState=callbacks.replaceState;const footer=document.querySelector('.sidebar-footer');if(!footer)return;footer.innerHTML='<span id="cloud-status">未连接 GitHub，本机保存</span><br>请定期导出备份<br><button type="button" class="cloud-open" id="cloud-open">设置 GitHub 同步</button>';document.getElementById('cloud-open').onclick=openPanel;}
window.addEventListener('beforeunload',e=>{if(dirty||writing){e.preventDefault();e.returnValue='';}});
window.TimetableCloud={init,onChange};
})();
