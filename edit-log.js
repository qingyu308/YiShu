/* Recent activity is kept in the timetable data, never sent separately. */
(() => {
  'use strict';
  const EDITOR_KEY='school_timetable_editor_name';
  let getState;
  const readEditor=()=>{try{return (localStorage.getItem(EDITOR_KEY)||'').trim().slice(0,30)}catch{return ''}};
  function record(state, stored) {
    let previous=null;
    try { if(stored) previous=JSON.parse(stored); } catch {}
    const parts=[['classes','班级'],['teachers','老师'],['lessons','课程']];
    const changed=parts.filter(([key])=>JSON.stringify(previous?.[key]??null)!==JSON.stringify(state[key]??null)).map(([,label])=>label);
    if(!changed.length)return;
    // Imports may replace the data object; preserve the activity already on this device.
    const old=Array.isArray(previous?.editLogs)?previous.editLogs:[];
    const incoming=Array.isArray(state.editLogs)?state.editLogs:[];
    const seen=new Set(), merged=[];
    for(const item of [...incoming,...old]){
      if(!item||typeof item!=='object')continue;
      const key=String(item.id||[item.at,item.editor,item.action].join('|'));
      if(!seen.has(key)){seen.add(key);merged.push(item)}
    }
    const now=new Date().toISOString();
    merged.unshift({id:now+'-'+Math.random().toString(36).slice(2,10),at:now,editor:readEditor()||'未填写',action:'修改了'+changed.join('、')});
    state.editLogs=merged.slice(0,100);
  }
  function show() {
    const root=document.createElement('div'); root.className='edit-log-overlay';
    root.innerHTML='<section class="edit-log-panel" role="dialog" aria-modal="true" aria-labelledby="edit-log-title"><div class="edit-log-header"><h2 id="edit-log-title">修改记录</h2><button class="edit-log-close" type="button" aria-label="关闭修改记录">×</button></div><p class="edit-log-hint">记录人由本机填写，修改记录随课表同步。最多保留最近 100 条。</p><div class="edit-log-editor"><label for="edit-log-name">本机记录人</label><input id="edit-log-name" maxlength="30" placeholder="填写您的姓名"><button type="button" class="edit-log-save-name">保存</button></div><p class="edit-log-feedback" role="status"></p><ol class="edit-log-list"></ol></section>';
    document.body.appendChild(root);
    const name=root.querySelector('#edit-log-name'); name.value=readEditor();
    const feedback=root.querySelector('.edit-log-feedback');
    root.querySelector('.edit-log-save-name').onclick=()=>{
      try {localStorage.setItem(EDITOR_KEY,name.value.trim().slice(0,30));feedback.textContent='记录人已保存';}
      catch {feedback.textContent='保存失败，请检查浏览器设置';}
    };
    const list=root.querySelector('.edit-log-list'),logs=Array.isArray(getState()?.editLogs)?getState().editLogs:[];
    if(!logs.length){const li=document.createElement('li');li.textContent='暂无修改记录';list.appendChild(li)}
    for(const entry of logs.slice(0,100)){
      const li=document.createElement('li'),line=document.createElement('strong'),date=document.createElement('small');
      line.textContent=(String(entry.editor||'未填写').slice(0,30))+'：'+String(entry.action||'修改了课程表').slice(0,100);
      const time=new Date(entry.at); date.textContent=Number.isNaN(time.valueOf())?'时间未知':time.toLocaleString('zh-CN',{hour12:false});
      li.append(line,date);list.appendChild(li);
    }
    root.querySelector('.edit-log-close').onclick=()=>root.remove();
    root.addEventListener('click',event=>{if(event.target===root)root.remove()});
    root.addEventListener('keydown',event=>{if(event.key==='Escape')root.remove()});
    name.focus();
  }
  function init(get){getState=get;document.getElementById('edit-log-button')?.addEventListener('click',show)}
  window.TimetableEditLog={init,record};
})();
