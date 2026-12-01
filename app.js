(() => {
'use strict';
const DAYS=['周一','周二','周三','周四','周五','周六','周日'];
const PERIODS=[['第一节','8:00-8:45'],['第二节','8:45-9:30'],['第三节','9:40-10:25'],['第四节','10:25-11:10'],['第五节','13:00-13:45'],['第六节','13:45-14:30'],['第七节','14:40-15:25'],['第八节','15:25-16:10'],['第九节','16:20-17:05'],['第十节','17:05-17:50'],['晚自习一','18:50-20:20'],['晚自习二','20:30-22:00']];
const INITIAL=['示例班级','1v1'];
const KEY='school_timetable_v1';
const id=()=> 'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const subjectOf=x=>x.courseLabel || teacherBy(x.teacherId)?.subject || x.subject || '待确认';
const unstaffed=x=>!x.teacherId && ['自习','自习|通关','周测','体活'].includes(subjectOf(x));
const norm=s=>String(s??'').trim().toLowerCase().replace(/[\s\-']/g,'');
let state, page='class', currentClass='', currentTeacher='', modalState=null;
try { const v=localStorage.getItem(KEY); state=v?JSON.parse(v):null; if(!state||!Array.isArray(state.classes)||!Array.isArray(state.teachers)||!Array.isArray(state.lessons)) throw 0; } catch(e) { state=null; }
if(!state) state={classes:INITIAL.map(name=>({id:id(),name})),teachers:[],lessons:[]};
currentClass=state.classes[0]?.id||''; currentTeacher=state.teachers[0]?.id||'';
function save(){try{window.TimetableEditLog?.record(state,localStorage.getItem(KEY));localStorage.setItem(KEY,JSON.stringify(state));document.getElementById('saved').textContent='已自动保存';window.TimetableCloud?.onChange()}catch(e){alert('保存失败，请检查浏览器存储空间，并尽快导出备份。')}}
function classBy(k){return state.classes.find(x=>x.id===k)}
function teacherBy(k){return state.teachers.find(x=>x.id===k)}
function lessonsFor(c,d,p){return state.lessons.filter(x=>x.classId===c&&x.day===d&&x.period===p)}
function overlapping(t,d,p,c){if(!t)return [];return state.lessons.filter(x=>x.teacherId===t&&x.day===d&&x.period===p&&x.classId!==c).map(x=>classBy(x.classId)?.name).filter(Boolean)}
function top(title,subtitle){document.getElementById('title').textContent=title;document.getElementById('subtitle').textContent=subtitle}
function middayRows(){return `<tr class="break-row"><th class="slot">11:10-11:40</th>${DAYS.map(()=>'<td></td>').join('')}</tr><tr class="break-row"><th class="slot">11:40-12:20</th><td colspan="7">午餐午休</td></tr><tr class="break-row"><th class="slot">12:20-12:55</th><td colspan="7">午　睡</td></tr>`}
function dinnerRow(){return '<tr class="break-row"><th class="slot">17:50-18:50</th><td colspan="7">晚餐晚休</td></tr>'}
function schedule(view){let rows='';for(let p=0;p<PERIODS.length;p++){
 if(p===4)rows+=middayRows();if(p===10)rows+=dinnerRow();
 rows+=`<tr><th class="slot">${PERIODS[p][0]}<small>${PERIODS[p][1]}</small></th>`;
 for(let d=0;d<7;d++){
  if(view==='class'){
   const ls=lessonsFor(currentClass,d,p), teachers=ls.map(x=>teacherBy(x.teacherId)).filter(Boolean);
   let names=ls.map(x=>{let t=teacherBy(x.teacherId);if(!t)return unstaffed(x)?'':'<span class="overlap">待确认老师</span>';let others=[...new Set(overlapping(x.teacherId,d,p,currentClass))];return esc(t.name)+(others.length?' <span class="overlap">（同时上 '+esc(others.join('、'))+'）</span>':'')}).filter(Boolean);
   let subjects=teachers.map(t=>esc(t.subject)).join('｜');
   let detail=names.join('、'); let notes=ls.map(x=>x.note).filter(Boolean).map(esc).join('；');
   rows+=`<td><button class="lesson" data-slot="${d},${p}" title="点击编辑">${subjects||'<span class="add-mark">＋</span>'}${detail?`<small>${detail}</small>`:''}${notes?`<small>${notes}</small>`:''}</button></td>`;
  }else{
   let ls=state.lessons.filter(x=>x.teacherId===currentTeacher&&x.day===d&&x.period===p);
   let names=ls.map(x=>esc(classBy(x.classId)?.name||'')).filter(Boolean);
   rows+=`<td><button class="lesson" data-teacher-slot="${d},${p}" title="点击编辑">${names.length?names.join('｜'):'<span class="add-mark">＋</span>'}${names.length>1?'<small class="overlap">同时上课</small>':''}</button></td>`;
  }
 }
 rows+='</tr>';
 }
 return `<div class="schedule-wrap"><table class="schedule"><thead><tr><th>时间</th>${DAYS.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
function classSchedule(){
 let rows='', big=['第一大节','第二大节','第三大节','第四大节','第五大节','第六大节','第七大节'];
 for(let group=0;group<7;group++){
  const groupPeriods=group<5?[group*2,group*2+1]:[group+5];
  if(group===2)rows+=middayRows();if(group===5)rows+=dinnerRow();
  rows+=`<tr><th class="slot big-slot">${big[group]}${groupPeriods.map(p=>`<small>${PERIODS[p][0]} ${PERIODS[p][1]}</small>`).join('')}</th>`;
  for(let d=0;d<7;d++){
   let halves='';for(const p of groupPeriods){
    const ls=lessonsFor(currentClass,d,p), teachers=ls.map(x=>teacherBy(x.teacherId)).filter(Boolean);
    const subjects=ls.map(x=>esc(subjectOf(x))).join('｜');
    const names=ls.map(x=>{let t=teacherBy(x.teacherId);if(!t)return unstaffed(x)?'':'<span class="overlap">待确认老师</span>';let others=[...new Set(overlapping(x.teacherId,d,p,currentClass))];return esc(t.name)+(others.length?' <span class="overlap">（同时上 '+esc(others.join('、'))+'）</span>':'')}).filter(Boolean).join('、');
    halves+=`<button class="lesson half-lesson" data-slot="${d},${p}" title="点击编辑${PERIODS[p][0]}">${subjects||'<span class="add-mark">＋</span>'}${names?`<small>${names}</small>`:''}</button>`;
   }rows+=`<td><div class="paired-lessons">${halves}</div></td>`;
  }rows+='</tr>';
 }
 return `<div class="schedule-wrap"><table class="schedule"><thead><tr><th>大节 / 时间</th>${DAYS.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
function summary(view){
 const counts=new Map();
 state.lessons.filter(x=>view==='class'?x.classId===currentClass:x.teacherId===currentTeacher).forEach(x=>{let key=view==='class'?x.teacherId:x.classId;counts.set(key,(counts.get(key)||0)+(x.period>=10?1:0.5))});
 const items=[...counts.entries()].map(([key,count])=>({item:view==='class'?teacherBy(key):classBy(key),count})).filter(x=>x.item);
 let rows='';for(let i=0;i<Math.max(7,items.length);i++){let a=items[i];rows+=`<tr><td>${i+1}</td><td>${a?esc(a.item.name):''}</td>${view==='class'?`<td>${a?esc(a.item.subject):''}</td>`:''}<td>${a?a.count:''}</td></tr>`}
 return `<div class="summary"><h3>${view==='class'?'老师':'所带班级'}</h3><table class="summary-table"><thead><tr><th>序号</th><th>${view==='class'?'老师':'班级'}</th>${view==='class'?'<th>学科</th>':''}<th>课时</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function render(){
 document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.page===page));let content=document.getElementById('content');
 if(page==='class'){
  top('班级 / 1v1 课表','拖动班级标签可排序；按住 Control 拖动课程可复制，停留在班级标签可切换');
  if(!classBy(currentClass))currentClass=state.classes[0]?.id||'';
  content.innerHTML=`<section class="card"><div class="tabs">${state.classes.map(c=>`<button class="tab ${c.id===currentClass?'active':''}" data-class="${esc(c.id)}" draggable="true" title="拖动排序；也可按住 Shift 和左右方向键调整顺序">${esc(c.name)}</button>`).join('')}</div><div class="toolbar sectionbar"><strong>${esc(classBy(currentClass)?.name||'暂无班级')}</strong><span class="muted">${state.teachers.length?'点击格子添加老师，可同时添加多位':'可先安排自习|通关、周测或体活；安排老师课程时请先导入老师和学科'}</span><span class="spacer"></span><button class="btn small" data-act="add-class">＋ 添加班级 / 1v1</button><button class="btn small" data-act="rename-class" ${currentClass?'':'disabled'}>改名</button><button class="btn small danger" data-act="delete-class" ${currentClass?'':'disabled'}>删除</button></div>${currentClass?classSchedule()+summary('class'):'<div class="empty">请先添加班级或 1v1。</div>'}</section>`;
 }else if(page==='teacher'){
  top('老师课表','点击格子安排班级或 1v1；按住 Control 拖动可复制');if(!teacherBy(currentTeacher))currentTeacher=state.teachers[0]?.id||'';
  content.innerHTML=`<section class="card"><div class="toolbar sectionbar"><label for="teacher-select">选择老师</label><select id="teacher-select">${state.teachers.map(t=>`<option value="${esc(t.id)}" ${t.id===currentTeacher?'selected':''}>${esc(t.name)} · ${esc(t.subject)}</option>`).join('')}</select><span class="spacer"></span><button class="btn" data-act="manage-teachers">管理 / 批量导入老师</button></div>${currentTeacher?schedule('teacher')+summary('teacher'):'<div class="empty">还没有老师。点击上方按钮，批量添加姓名和学科。</div>'}</section>`;
 }else{
  top('导出与导入','保存课表，或把导出的课表重新导入');
  const hasSaturday=state.lessons.some(x=>x.day===5&&x.period>=6);
  content.innerHTML=`<section class="card"><h2>导出 Excel 课表</h2><p class="muted">每个班级或老师各一张工作表。文件同时保存完整排课信息，可用于备份和转移。</p><p class="muted">班级表打印周一至周六，周六 14:40 起显示休息；周日课程仍保存在备份中，老师课表保留周日。</p>${hasSaturday?'<p class="notice">现有周六 14:40 后的课程不会显示在班级打印表中，但仍保存在备份和老师课表中。</p>':''}<div class="toolbar"><button class="btn primary" data-act="export-class">导出班级 / 1v1 课表</button><button class="btn" data-act="export-teacher">导出老师课表</button></div></section><section class="card"><h2>导入课表</h2><p class="muted">可导入本软件导出的备份、原有班级或老师课表，也支持通用格式。备份会替换当前数据，其他课表会合并到当前数据；请先导出备份。</p><div class="toolbar"><button class="btn" data-act="import">选择 Excel 文件</button><button class="btn" data-act="references">查看原表待核对内容</button></div><p class="muted export-tip">可在 Excel 中修改课表格子后导回。请保留工作表名称和表头；老师或班级有变动时，请先在软件内修改。前五大节一行表示两个小节相同；不同时用两行分别填写，空的小节写“—”。晚自习一、二分别属于第六、第七大节。在老师表中新增班级名称后导入，会自动创建对应的班级课表。底部统计由软件自动生成，修改统计区不会导入。</p></section>`;
 }
}
function showModal(html){document.getElementById('modal-root').innerHTML=`<div class="modal-overlay"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`}
function closeModal(){modalState=null;document.getElementById('modal-root').innerHTML=''}
function modalLesson(d,p){modalState={kind:'lesson',d,p,selected:null};renderLessonModal()}
function renderLessonModal(){let {d,p,selected}=modalState;let ls=lessonsFor(currentClass,d,p);showModal(`<h2>${esc(classBy(currentClass).name)} · ${DAYS[d]} ${PERIODS[p][0]}</h2><p class="muted">${PERIODS[p][1]}　可以添加多位老师共同上课。</p><div class="assigned">${ls.length?ls.map(x=>{let t=teacherBy(x.teacherId);return `<div class="assigned-row"><div><strong>${esc(subjectOf(x))}${unstaffed(x)?'':' · '+esc(t?.name||'待确认老师')}</strong>${overlapping(x.teacherId,d,p,currentClass).length?`<div class="overlap">同时在 ${esc([...new Set(overlapping(x.teacherId,d,p,currentClass))].join('、'))} 上课</div>`:''}</div>${!t&&!unstaffed(x)?`<button class="btn small" data-assign-lesson="${esc(x.id)}">指定老师</button>`:''} <button class="btn small danger" data-remove-lesson="${esc(x.id)}">移除</button></div>`}).join(''):'<p class="muted">本节尚未安排课程</p>'}</div><div class="field"><label>无须安排老师</label><div class="toolbar"><button class="btn" data-activity="自习|通关">＋ 自习|通关</button><button class="btn" data-activity="周测">＋ 周测</button><button class="btn" data-activity="体活">＋ 体活</button></div></div><div class="field search-field"><label for="teacher-search">${modalState.assignId?'为待确认课程选择老师':'添加老师'}</label><input id="teacher-search" autocomplete="off" placeholder="输入姓名、拼音或首字母" value="${esc(selected?teacherBy(selected)?.name:'')}"><div id="suggestions" class="suggestions" style="display:none"></div></div><div class="field"><label for="lesson-note">备注（选填，如 1v1 学生姓名）</label><input id="lesson-note" placeholder="可留空"></div><div class="modal-actions"><button class="btn" data-act="close">完成</button><button class="btn primary" data-act="save-lesson">添加课程</button></div>`);document.getElementById('teacher-search').addEventListener('input',suggest);document.getElementById('teacher-search').addEventListener('focus',suggest)}
function teacherSlot(d,p){modalState={kind:'teacher-lesson',d,p};renderTeacherSlot()}
function renderTeacherSlot(){
 const {d,p}=modalState, teacher=teacherBy(currentTeacher);
 const ls=state.lessons.filter(x=>x.teacherId===currentTeacher&&x.day===d&&x.period===p);
 showModal(`<h2>${esc(teacher.name)} · ${DAYS[d]} ${PERIODS[p][0]}</h2><p class="muted">同一节可以安排多个班级或 1v1。</p><div class="assigned">${ls.length?ls.map(x=>`<div class="assigned-row"><strong>${esc(classBy(x.classId)?.name||'')}</strong><button class="btn small danger" data-remove-teacher-lesson="${esc(x.id)}">移除</button></div>`).join(''):'<p class="muted">本节尚未安排班级</p>'}</div><div class="field"><label for="class-input">添加班级 / 1v1 名称</label><input id="class-input" list="class-options" autocomplete="off" placeholder="输入或选择班级名称"><datalist id="class-options">${state.classes.map(c=>`<option value="${esc(c.name)}"></option>`).join('')}</datalist><span class="muted">名称不存在时会自动创建对应课表。</span></div><div class="modal-actions"><button class="btn" data-act="close">完成</button><button class="btn primary" data-act="save-teacher-lesson">添加课程</button></div>`);
}
function suggest(){const input=document.getElementById('teacher-search');if(!input)return;modalState.selected=null;let q=norm(input.value);let matches=state.teachers.filter(t=>{let arr=[];try{arr=pinyinPro.pinyin(t.name,{toneType:'none',type:'array'})}catch(e){}let py=arr.join(''), initials=arr.map(x=>x[0]).join('');return !q||[t.name,t.subject,py,initials].some(s=>norm(s).includes(q))}).slice(0,15);let box=document.getElementById('suggestions');box.innerHTML=matches.length?matches.map(t=>`<button data-suggest="${esc(t.id)}">${esc(t.name)} <span class="muted">${esc(t.subject)}</span></button>`).join(''):'<div class="suggest-empty">没有找到老师，请先导入姓名和学科</div>';box.style.display='block'}
function renderTeachers(){modalState={kind:'teachers'};showModal(`<h2>管理老师</h2><p class="muted">每位老师需要姓名和学科。支持批量粘贴或导入 Excel / CSV。</p><div class="teacher-list">${state.teachers.map(t=>`<div class="teacher-row"><span><strong>${esc(t.name)}</strong>　${esc(t.subject)}</span><span><button class="btn small" data-edit-teacher="${esc(t.id)}">编辑</button> <button class="btn small danger" data-delete-teacher="${esc(t.id)}">删除</button></span></div>`).join('')||'<p class="muted">还没有老师</p>'}</div><div class="field"><label for="teacher-paste">批量添加（每行：姓名，学科）</label><textarea id="teacher-paste" rows="4" placeholder="张老师，物理&#10;李老师，政治"></textarea></div><div class="modal-actions"><button class="btn" data-act="teacher-file">导入 Excel / CSV</button><button class="btn" data-act="close">完成</button><button class="btn primary" data-act="teacher-paste">添加</button></div>`)}
function addTeachers(rows){let errors=[],added=0;for(let i=0;i<rows.length;i++){let [name,subject]=rows[i].map(v=>String(v??'').trim());if(!name&&!subject)continue;if(i===0&&/^(姓名|老师姓名|教师姓名|老师|教师)$/.test(name)&&/学科|科目/.test(subject))continue;if(!name||!subject){errors.push(`第 ${i+1} 行缺少姓名或学科`);continue}if(/[|｜\n\r]/.test(name+subject)){errors.push(`第 ${i+1} 行含有不支持的竖线或换行`);continue}if(state.teachers.some(t=>t.name===name)){errors.push(`“${name}”已存在，姓名不能重复`);continue}state.teachers.push({id:id(),name,subject});added++}if(added){save();currentTeacher ||= state.teachers[0].id}alert(`已添加 ${added} 位老师。${errors.length?'\n'+errors.join('\n'):''}`);render();renderTeachers()}
function fileToRows(file){return file.arrayBuffer().then(buf=>{let wb=XLSX.read(buf,{type:'array'});return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:'',raw:false}).map(row=>[row[0],row[1]])})}

// Reorder only class IDs; lessons continue to refer to the same class.
let draggedClass=null;
function clearClassDrop(){document.querySelectorAll('.class-dragging,.class-drop-before,.class-drop-after').forEach(el=>el.classList.remove('class-dragging','class-drop-before','class-drop-after'))}
function moveClass(source,target,after){
 const from=state.classes.findIndex(c=>c.id===source), original=state.classes.map(c=>c.id).join('\0');
 if(from<0||!state.classes.some(c=>c.id===target))return;
 const [item]=state.classes.splice(from,1);const dest=state.classes.findIndex(c=>c.id===target);
 if(dest<0){state.classes.splice(from,0,item);return}
 state.classes.splice(dest+(after?1:0),0,item);
 if(state.classes.map(c=>c.id).join('\0')===original)return;
 const scroll=document.querySelector('.tabs')?.scrollLeft||0;save();render();const tabs=document.querySelector('.tabs');if(tabs)tabs.scrollLeft=scroll;
}
document.addEventListener('dragstart',e=>{const tab=e.target.closest('[data-class]');if(!tab||copyDrag||e.ctrlKey)return;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',tab.dataset.class);draggedClass=tab.dataset.class;tab.classList.add('class-dragging')});
document.addEventListener('dragover',e=>{const tab=e.target.closest('[data-class]');if(!draggedClass||!tab||copyDrag)return;e.preventDefault();e.dataTransfer.dropEffect='move';clearClassDrop();const r=tab.getBoundingClientRect();tab.classList.add(e.clientX<r.left+r.width/2?'class-drop-before':'class-drop-after')});
document.addEventListener('drop',e=>{const tab=e.target.closest('[data-class]');if(!draggedClass||!tab||copyDrag)return;e.preventDefault();const r=tab.getBoundingClientRect(),source=draggedClass;draggedClass=null;clearClassDrop();moveClass(source,tab.dataset.class,e.clientX>=r.left+r.width/2)});
document.addEventListener('dragend',()=>{draggedClass=null;clearClassDrop()});
document.addEventListener('keydown',e=>{const tab=e.target.closest('[data-class]');if(!tab||!e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key)||copyDrag)return;const i=state.classes.findIndex(c=>c.id===tab.dataset.class),next=i+(e.key==='ArrowLeft'?-1:1);if(i<0||next<0||next>=state.classes.length)return;e.preventDefault();const source=tab.dataset.class;moveClass(source,state.classes[next].id,e.key==='ArrowRight');document.querySelectorAll('[data-class]').forEach(el=>{if(el.dataset.class===source)el.focus()})});

// Hold Control while dragging a populated small-period cell to copy its courses.
let copyDrag=null, copyCanceled=false, ignoreCopyClickUntil=0;
function clearCopyTarget(){document.querySelectorAll('.copy-source,.copy-target,.copy-tab').forEach(x=>x.classList.remove('copy-source','copy-target','copy-tab'))}
function stopCopyDrag(){
 if(!copyDrag)return;
 if(copyDrag.tabTimer)clearTimeout(copyDrag.tabTimer);
 if(copyDrag.scrollFrame)cancelAnimationFrame(copyDrag.scrollFrame);
 clearCopyTarget();document.body.classList.remove('copy-dragging');copyDrag=null;
}
function copyHit(x,y){return document.elementFromPoint(x,y)}
function updateCopyTarget(){
 if(!copyDrag||!copyDrag.moved)return;
 let hit=copyHit(copyDrag.x,copyDrag.y),cell=hit?.closest(copyDrag.view==='class'?'[data-slot]':'[data-teacher-slot]'),tab=copyDrag.view==='class'?hit?.closest('[data-class]'):null;
 document.querySelectorAll('.copy-target,.copy-tab').forEach(x=>x.classList.remove('copy-target','copy-tab'));
 if(cell)cell.classList.add('copy-target');
 if(tab)tab.classList.add('copy-tab');
 let targetClass=tab?.dataset.class;
 if(copyDrag.hoverClass!==targetClass){
  if(copyDrag.tabTimer)clearTimeout(copyDrag.tabTimer);
  copyDrag.tabTimer=null;copyDrag.hoverClass=targetClass;
  if(targetClass&&targetClass!==currentClass){copyDrag.tabTimer=setTimeout(()=>{
   if(!copyDrag||page!=='class'||copyDrag.hoverClass!==targetClass)return;
   currentClass=targetClass;render();updateCopyTarget();
  },650)}
 }
}
function scrollCopyDrag(){
 if(!copyDrag||!copyDrag.moved)return;
 const edge=55;let dy=copyDrag.y<edge?-14:copyDrag.y>window.innerHeight-edge?14:0;
 let moved=false;if(dy){window.scrollBy(0,dy);moved=true}
 const tabs=copyDrag.view==='class'?document.querySelector('.tabs'):null;
 if(tabs){const r=tabs.getBoundingClientRect();if(copyDrag.y>=r.top&&copyDrag.y<=r.bottom){let dx=copyDrag.x<r.left+45?-12:copyDrag.x>r.right-45?12:0;if(dx){tabs.scrollLeft+=dx;moved=true}}}
 if(moved)updateCopyTarget();
 copyDrag.scrollFrame=requestAnimationFrame(scrollCopyDrag);
}
document.addEventListener('pointerdown',e=>{
 if(copyDrag){stopCopyDrag();copyCanceled=false}
 if(!e.ctrlKey){if(!copyDrag){ignoreCopyClickUntil=0;copyCanceled=false}return}
 if((e.button!==0 && e.button!==2) || modalState || copyDrag)return;
 const b=e.target.closest('[data-slot],[data-teacher-slot]');if(!b)return;
 const view=b.hasAttribute('data-slot')?'class':'teacher';
 if(view!==page)return;
 const [d,p]=(view==='class'?b.dataset.slot:b.dataset.teacherSlot).split(',').map(Number);
 const items=(view==='class'?lessonsFor(currentClass,d,p):state.lessons.filter(x=>x.teacherId===currentTeacher&&x.day===d&&x.period===p)).map(x=>({...x}));
 e.preventDefault();ignoreCopyClickUntil=Date.now()+700;
 if(!items.length){copyCanceled=true;return}
 copyDrag={view,owner:view==='class'?currentClass:currentTeacher,day:d,period:p,items,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,hoverClass:null,tabTimer:null,scrollFrame:null};
 b.classList.add('copy-source');
},true);
document.addEventListener('pointermove',e=>{
 if(!copyDrag)return;
 copyDrag.x=e.clientX;copyDrag.y=e.clientY;
 if(!copyDrag.moved&&Math.hypot(copyDrag.x-copyDrag.startX,copyDrag.y-copyDrag.startY)>=5){copyDrag.moved=true;document.body.classList.add('copy-dragging');copyDrag.scrollFrame=requestAnimationFrame(scrollCopyDrag)}
 updateCopyTarget();if(copyDrag.moved)e.preventDefault();
},true);
document.addEventListener('pointerup',e=>{
 if(!copyDrag){if(copyCanceled){copyCanceled=false;ignoreCopyClickUntil=Date.now()+350;e.preventDefault()}return}
 const drag=copyDrag,hit=copyHit(e.clientX,e.clientY),target=hit?.closest(drag.view==='class'?'[data-slot]':'[data-teacher-slot]');
 let added=0,attempted=false;
 if(drag.moved&&target&&page===drag.view&&(drag.view==='class'||currentTeacher===drag.owner)){
  const [day,period]=(drag.view==='class'?target.dataset.slot:target.dataset.teacherSlot).split(',').map(Number);
  const classId=drag.view==='class'?currentClass:null;
  if(!(day===drag.day&&period===drag.period&&(drag.view==='teacher'||classId===drag.owner))){
   attempted=true;
   for(const item of drag.items){
    const destClass=classId||item.classId;
    const duplicate=state.lessons.some(x=>x.classId===destClass&&x.day===day&&x.period===period&&(item.teacherId?x.teacherId===item.teacherId:!x.teacherId&&subjectOf(x)===subjectOf(item)));
    if(duplicate)continue;
    state.lessons.push({...item,id:id(),classId:destClass,day,period});added++;
   }
  }
 }
 stopCopyDrag();ignoreCopyClickUntil=Date.now()+350;
 if(added){save();render();document.getElementById('saved').textContent=`已复制 ${added} 条课程`}
 else if(attempted)document.getElementById('saved').textContent='目标已有相同课程';
 e.preventDefault();
},true);
document.addEventListener('pointercancel',()=>{stopCopyDrag();copyCanceled=false},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&copyDrag){stopCopyDrag();copyCanceled=true}},true);
window.addEventListener('blur',stopCopyDrag);
document.addEventListener('contextmenu',e=>{if((copyDrag||e.ctrlKey)&&e.target.closest('[data-slot],[data-teacher-slot]'))e.preventDefault()},true);
document.addEventListener('click',e=>{if(Date.now()<ignoreCopyClickUntil&&e.target.closest('[data-slot],[data-teacher-slot],[data-class]')){e.preventDefault();e.stopImmediatePropagation();ignoreCopyClickUntil=0}},true);
document.addEventListener('click',async e=>{let b=e.target.closest('button');if(!b)return;
 if(b.dataset.page){page=b.dataset.page;closeModal();render();return}
 if(b.dataset.class){currentClass=b.dataset.class;render();return}
 if(b.dataset.slot){let [d,p]=b.dataset.slot.split(',').map(Number);modalLesson(d,p);return}
 if(b.dataset.teacherSlot){let [d,p]=b.dataset.teacherSlot.split(',').map(Number);teacherSlot(d,p);return}
 if(b.dataset.removeTeacherLesson){state.lessons=state.lessons.filter(x=>x.id!==b.dataset.removeTeacherLesson);save();render();renderTeacherSlot();return}
 if(b.dataset.suggest){modalState.selected=b.dataset.suggest;document.getElementById('teacher-search').value=teacherBy(modalState.selected).name;document.getElementById('suggestions').style.display='none';return}
 if(b.dataset.activity){let subject=b.dataset.activity;if(!['自习|通关','周测','体活'].includes(subject))return;let {d,p}=modalState;if(lessonsFor(currentClass,d,p).some(x=>unstaffed(x)&&subjectOf(x)===subject)){alert('本节已安排'+subject+'。');return}state.lessons.push({id:id(),classId:currentClass,teacherId:null,subject,day:d,period:p,note:''});save();render();renderLessonModal();return}
 if(b.dataset.assignLesson){modalState.assignId=b.dataset.assignLesson;renderLessonModal();document.getElementById('teacher-search').focus();return}
 if(b.dataset.removeLesson){state.lessons=state.lessons.filter(x=>x.id!==b.dataset.removeLesson);save();render();renderLessonModal();return}
 if(b.dataset.editTeacher){let t=teacherBy(b.dataset.editTeacher),n=prompt('老师姓名',t.name);if(n===null)return;n=n.trim();let sub=prompt('学科',t.subject);if(sub===null)return;sub=sub.trim();if(!n||!sub||/[|｜\n\r]/.test(n+sub)||state.teachers.some(x=>x.id!==t.id&&x.name===n)){alert('请输入不重复的老师姓名和学科，不能包含竖线或换行。');return}t.name=n;t.subject=sub;save();render();renderTeachers();return}
 if(b.dataset.deleteTeacher){let t=teacherBy(b.dataset.deleteTeacher);if(confirm(`删除 ${t.name}？该老师的所有排课也会删除。`)){state.teachers=state.teachers.filter(x=>x.id!==t.id);state.lessons=state.lessons.filter(x=>x.teacherId!==t.id);save();render();renderTeachers()}return}
 switch(b.dataset.act){
 case 'close':closeModal();render();break;
 case 'add-class': {let n=prompt('输入班级或 1v1 名称');if(n===null)break;n=n.trim();if(!n||/[|｜\n\r]/.test(n)||state.classes.some(c=>c.name===n)){alert('请输入不重复的名称，不能包含竖线或换行。');break}let c={id:id(),name:n};state.classes.push(c);currentClass=c.id;save();render();break}
 case 'rename-class': {let c=classBy(currentClass),n=prompt('修改名称',c.name);if(n===null)break;n=n.trim();if(!n||/[|｜\n\r]/.test(n)||state.classes.some(x=>x.id!==c.id&&x.name===n)){alert('请输入不重复的名称，不能包含竖线或换行。');break}c.name=n;save();render();break}
 case 'delete-class':if(confirm(`删除 ${classBy(currentClass).name}？这个班级的所有课程也会删除。`)){state.classes=state.classes.filter(x=>x.id!==currentClass);state.lessons=state.lessons.filter(x=>x.classId!==currentClass);currentClass=state.classes[0]?.id||'';save();render()}break;
 case 'manage-teachers':renderTeachers();break;
 case 'teacher-file':document.getElementById('teacher-file').click();break;
 case 'teacher-paste': {let raw=document.getElementById('teacher-paste').value.trim();if(!raw){alert('请先输入老师姓名和学科。');break}addTeachers(raw.split(/\r?\n/).map(x=>x.split(/[\t,，;；]+/).slice(0,2)));break}
 case 'save-teacher-lesson': {let n=document.getElementById('class-input').value.trim();if(!n||/[|｜\n\r]/.test(n)){alert('请输入班级或 1v1 名称，不能包含竖线或换行。');break}let c=state.classes.find(x=>x.name===n);if(!c){c={id:id(),name:n};state.classes.push(c)}let {d,p}=modalState;if(lessonsFor(c.id,d,p).some(x=>x.teacherId===currentTeacher)){alert('该老师已在这个时段安排该班级。');break}state.lessons.push({id:id(),classId:c.id,teacherId:currentTeacher,day:d,period:p,note:''});save();render();teacherSlot(d,p);break}
 case 'save-lesson': {let t=teacherBy(modalState.selected), note=document.getElementById('lesson-note').value.trim();if(!t){alert('请从候选列表中选择老师。');break}if(/[\n\r|｜]/.test(note)){alert('备注不能包含竖线或换行。');break}let {d,p}=modalState;if(lessonsFor(currentClass,d,p).some(x=>x.teacherId===t.id)){alert('这位老师已经安排在这个格子里。');break}if(modalState.assignId){let prior=state.lessons.find(x=>x.id===modalState.assignId);if(prior){prior.courseLabel=prior.subject || prior.courseLabel;prior.teacherId=t.id;delete prior.subject;if(note)prior.note=note}}else state.lessons.push({id:id(),classId:currentClass,teacherId:t.id,day:d,period:p,note});save();render();modalLesson(d,p);break}
 case 'export-class':case 'export-teacher':try{await IO.exportExcel(state,b.dataset.act==='export-class'?'class':'teacher')}catch(err){alert('导出失败：'+err.message)}break;
 case 'import':document.getElementById('import-file').click();break;
 case 'references':showReferences();break;
 }
});
document.addEventListener('change',e=>{if(e.target.id==='teacher-select'){currentTeacher=e.target.value;render()}});
document.getElementById('teacher-file').addEventListener('change',async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{addTeachers(await fileToRows(f))}catch(err){alert('无法读取文件：'+err.message)}});
function showReferences(){
 let refs=state.references||[];
 if(!refs.length){alert('还没有导入原表待核对内容。');return}
 modalState={kind:'references'};
 showModal(`<h2>原表待核对内容</h2><p class="muted">此处保留旧表原文。晨读、无对应节次或需要核对的信息不会自动排入课表。</p><div class="field"><label for="reference-search">搜索</label><input id="reference-search" placeholder="输入班级、老师或原文"></div><div id="reference-list" class="reference-list"></div><div class="modal-actions"><button class="btn" data-act="close">完成</button></div>`);
 const draw=()=>{let q=document.getElementById('reference-search').value.trim().toLowerCase(),all=[];for(const ref of refs)for(const row of ref.rows.slice(1)){let line=row.map(x=>String(x??'')).filter(Boolean).join(' · ');if(line&&(!q||line.toLowerCase().includes(q)))all.push(`<div class="reference-row"><small>${esc(ref.source||'导入文件')} · ${esc(ref.name)}</small><div>${esc(line)}</div></div>`)}document.getElementById('reference-list').innerHTML=`<p class="muted">共 ${all.length} 条，显示前 200 条</p>`+all.slice(0,200).join('')};
 document.getElementById('reference-search').addEventListener('input',draw);draw();
}
function mergeUniversal(data,source){
 state.references ||= [];for(const ref of data.references||[]) state.references.push({...ref,source});
 const classMap=new Map(),teacherMap=new Map();
 for(const c of data.classes){let target=state.classes.find(x=>x.name===c.name);if(!target){target={id:id(),name:c.name};state.classes.push(target)}classMap.set(c.id,target.id)}
 for(const t of data.teachers){let target=state.teachers.find(x=>x.name===t.name);if(!target){target={id:id(),name:t.name,subject:t.subject};state.teachers.push(target)}else if(target.subject==='待确认'&&t.subject!=='待确认')target.subject=t.subject;teacherMap.set(t.id,target.id)}
 let added=0;
 for(const l of data.lessons){let classId=classMap.get(l.classId),teacherId=l.teacherId?teacherMap.get(l.teacherId):null;
  const old=state.lessons.find(x=>x.classId===classId&&x.teacherId===teacherId&&x.day===l.day&&x.period===l.period&&(teacherId||x.subject===l.subject));
  if(old){if(l.note&&!String(old.note||'').includes(l.note))old.note=[old.note,l.note].filter(Boolean).join('；');continue}
  state.lessons.push({...l,id:id(),classId,teacherId});added++;
 }return added;
}
document.getElementById('import-file').addEventListener('change',async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{let imported=await IO.importExcel(f);if(imported.__universal){if(!confirm(`确定导入“${f.name}”？通用课表会合并到当前数据，无法确定的信息会标记为待确认。建议先导出备份。`))return;let count=mergeUniversal(imported,f.name);save();render();alert(`导入完成，新增 ${count} 条小节课程。请核对老师、班级名称和待确认内容。`)}else{if(!confirm(`确定导入“${f.name}”？当前课表和老师资料将被替换，请先导出备份。`))return;state=imported;save();render();alert('导入完成。')}currentClass=state.classes[0]?.id||'';currentTeacher=state.teachers[0]?.id||'';render()}catch(err){alert('导入失败：'+err.message)}});
render();
window.TimetableCloud?.init({getState:()=>structuredClone(state),replaceState:value=>{localStorage.setItem(KEY,JSON.stringify(value));state=value;currentClass=state.classes[0]?.id||'';currentTeacher=state.teachers[0]?.id||'';closeModal();render()}});
window.TimetableEditLog?.init(()=>state);
})();
