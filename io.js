/* Excel interchange. Requires SheetJS (XLSX) loaded before use. */
(function () {
  'use strict';
  const META = '_课表软件数据', MAGIC = 'TIMETABLE_APP_EXPORT_V2';
  const DAYS = ['星期一','星期二','星期三','星期四','星期五','星期六','星期日'];
  const PERIODS = [
    ['第一节','8:00-8:40'],['第二节','8:50-9:30'],['第三节','9:40-10:20'],['第四节','10:30-11:10'],
    ['第五节','13:00-13:40'],['第六节','13:50-14:30'],['第七节','14:40-15:20'],['第八节','15:30-16:10'],
    ['第九节','16:30-17:10'],['第十节','17:20-18:00'],['晚自习一','19:00-19:40'],['晚自习二','19:50-20:30']
  ];
  const ROWS = [4,5,6,7,9,10,11,12,14,15,17,18]; // one-based Excel rows
  function checkState(s) {
    if (!s || !Array.isArray(s.classes) || !Array.isArray(s.teachers) || !Array.isArray(s.lessons)) throw new Error('文件中的课表数据格式不正确。');
    function items(a, label, fields) {
      const ids = new Set();
      for (const x of a) {
        if (!x || typeof x.id !== 'string' || !x.id || ids.has(x.id)) throw new Error(label+'编号无效或重复。');
        ids.add(x.id);
        for (const k of fields) if (typeof x[k] !== 'string' || !x[k].trim()) throw new Error(label+'缺少'+(k === 'name' ? '名称' : '学科')+'。');
      }
      return ids;
    }
    const cs=items(s.classes,'班级',['name']), ts=items(s.teachers,'教师',['name','subject']), ids=new Set();
    for (const x of s.lessons) {
      if (!x || typeof x.id !== 'string' || !x.id || ids.has(x.id) || !cs.has(x.classId) || (x.teacherId ? !ts.has(x.teacherId) : !(typeof x.subject === 'string' && x.subject.trim())) || !Number.isInteger(x.day) || x.day<0 || x.day>6 || !Number.isInteger(x.period) || x.period<0 || x.period>11 || (x.note != null && typeof x.note !== 'string')) throw new Error('课程数据不完整或关联的班级、老师不存在。');
      ids.add(x.id);
    }
    return s;
  }
  function safeName(raw, used) {
    let b=String(raw || '课表').replace(/[\\/?*\[\]:]/g,' ').replace(/^'+|'+$/g,'').trim().slice(0,31).replace(/[\uD800-\uDBFF]$/,'') || '课表';
    let n=b, i=2;
    while (used.has(n.toLowerCase())) { const t=' ('+(i++)+')'; n=b.slice(0,31-t.length).replace(/[\uD800-\uDBFF]$/,'')+t; }
    used.add(n.toLowerCase()); return n;
  }
  function oneLine(s) { return String(s || '').replace(/[\r\n]+/g,' '); }
  function esc(s) { return oneLine(s).replace(/\\/g,'\\\\').replace(/\|/g,'\\|'); }
  function split(s) {
    const a=[]; let v='', escaped=false;
    for (const c of s) { if (escaped) { v+=c; escaped=false; } else if(c==='\\') escaped=true; else if(c==='|') { a.push(v.trim()); v=''; } else v+=c; }
    if (escaped) v+='\\'; a.push(v.trim()); return a;
  }
  function formatClass(lessons, teachers) {
    return lessons.map(x=>oneLine(x.courseLabel || teachers.get(x.teacherId)?.subject || x.subject || '待确认').replace(/\|/g,'｜')).join(' | ');
  }
  function formatTeacher(lessons, classes) {
    return lessons.map(x=>esc(classes.get(x.classId).name)+(x.note ? '｜'+esc(x.note) : '')).join('\n');
  }
  const BIG_ROWS=[4,5,7,8,10,12];
  const BIG_NAMES=['第一大节','第二大节','第三大节','第四大节','第五大节','第六大节'];
  function bigLabel(group) {
    const a=PERIODS[group*2], b=PERIODS[group*2+1];
    return BIG_NAMES[group]+'\n'+a[0]+' '+a[1]+'\n'+b[0]+' '+b[1];
  }
  function classSheet(title,detail,slots,teachers) {
    const rows=[[title],[detail],['大节 / 时间'].concat(DAYS)];
    for(let group=0;group<6;group++) {
      const row=[bigLabel(group)];
      for(let day=0;day<7;day++) {
        const a=formatClass(slots.get(day+':'+(group*2))||[],teachers);
        const b=formatClass(slots.get(day+':'+(group*2+1))||[],teachers);
        row.push(a||b?(a||'—')+'\n'+(b||'—'):'');
      }
      rows.push(row);
      if(group===1) rows.push(['午休','午休']);
      if(group===3) rows.push(['眼保健操','眼保健操']);
      if(group===4) rows.push(['晚饭','晚饭']);
    }
    const counts=new Map();
    for(const lessons of slots.values()) for(const lesson of lessons) counts.set(lesson.teacherId,(counts.get(lesson.teacherId)||0)+1);
    const records=[...teachers.values()].filter(t=>counts.has(t.id));
    rows.push([]); rows.push(['老师（自动统计）']); rows.push(['序号','老师','学科','课时']);
    for(let i=0;i<Math.max(7,records.length);i++) {const t=records[i];rows.push(t?[i+1,t.name,t.subject,counts.get(t.id)]:[i+1]);}
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws['!cols']=[{wch:25}].concat(DAYS.map(()=>({wch:24})));
    ws['!rows']=rows.map((row,i)=>({hpt:i===0?30:i===1?24:i===2?26:BIG_ROWS.includes(i+1)?65:[6,9,11].includes(i+1)?24:i===13?26:22}));
    ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:7}},{s:{r:1,c:0},e:{r:1,c:7}}];
    for(const r of [6,9,11]) ws['!merges'].push({s:{r:r-1,c:1},e:{r:r-1,c:7}});
    const edge={style:'thin',color:{rgb:'CCD9E4'}}, border={top:edge,bottom:edge,left:edge,right:edge};
    const font={name:'Microsoft YaHei',sz:10,color:{rgb:'263F50'}}, align={horizontal:'center',vertical:'center',wrapText:true};
    const normal={font,alignment:align,border,fill:{fgColor:{rgb:'FFFFFF'}}};
    const label={font:{...font,bold:true},alignment:align,border,fill:{fgColor:{rgb:'EDF4F8'}}};
    const header={font:{...font,bold:true,color:{rgb:'FFFFFF'}},alignment:align,border,fill:{fgColor:{rgb:'315D76'}}};
    function style(addr,v){if(!ws[addr])ws[addr]={t:'s',v:''};ws[addr].s=v;}
    style('A1',{font:{name:'Microsoft YaHei',sz:16,bold:true,color:{rgb:'FFFFFF'}},alignment:align,fill:{fgColor:{rgb:'244C63'}}});
    style('A2',{font:{...font,color:{rgb:'526D7D'}},alignment:align,fill:{fgColor:{rgb:'EDF4F8'}}});
    for(let c=0;c<8;c++) style(String.fromCharCode(65+c)+'3',header);
    for(const r of BIG_ROWS) for(let c=0;c<8;c++) style(String.fromCharCode(65+c)+r,c===0?label:normal);
    for(const r of [6,9,11]) {style('A'+r,label);style('B'+r,{...label,fill:{fgColor:{rgb:'E3EEF2'}}});}
    style('A14',{font:{...font,sz:11,bold:true,color:{rgb:'315D76'}},alignment:{vertical:'center'}});
    for(let c=0;c<4;c++) style(String.fromCharCode(65+c)+'15',header);
    for(let r=16;r<=15+Math.max(7,records.length);r++) for(let c=0;c<4;c++) style(String.fromCharCode(65+c)+r,normal);
    ws['!margins']={left:0.25,right:0.25,top:0.35,bottom:0.35,header:0.15,footer:0.15};
    ws['!pageSetup']={orientation:'landscape',fitToWidth:1,fitToHeight:1};
    return ws;
  }
  function sheetFor(title, detail, slots, type, classes, teachers, printNotes) {
    if(type==='class') return window.buildClassSheet(title,slots,teachers,printNotes);
    if(type==='teacher') return window.buildTeacherSheet(title,detail,slots,classes,printNotes);
    const rows=[[title],[detail],['时间'].concat(DAYS)];
    const breaks={3:'午休',7:'眼保健操',9:'晚饭'};
    for(let p=0;p<12;p++) {
      const row=[PERIODS[p][0]+'\n'+PERIODS[p][1]];
      for(let d=0;d<7;d++) { const v=slots.get(d+':'+p)||[]; row.push(type==='class'?formatClass(v,teachers):formatTeacher(v,classes)); }
      rows.push(row); if(breaks[p]) rows.push([breaks[p],breaks[p]]);
    }
    // This section is a generated summary. The timetable grid remains authoritative.
    const totals=new Map();
    for(const lessons of slots.values()) for(const lesson of lessons) {
      const key=type==='class'?lesson.teacherId:lesson.classId;
      totals.set(key,(totals.get(key)||0)+1);
    }
    const records=[...(type==='class'?teachers:classes).values()].filter(item=>totals.has(item.id));
    rows.push([]);
    rows.push([type==='class'?'老师（自动统计）':'所带班级（自动统计）']);
    rows.push(type==='class'?['序号','老师','学科','课时']:['序号','班级','课时']);
    for(let i=0;i<Math.max(7,records.length);i++) {
      const item=records[i];
      rows.push(item ? (type==='class'?[i+1,item.name,item.subject,totals.get(item.id)]:[i+1,item.name,totals.get(item.id)]) : [i+1]);
    }
    const off=type==='class'?1:0;
    const bigNames=['第一大节','第二大节','第三大节','第四大节','第五大节','第六大节'];
    if(off) {
      for(const row of rows) row.unshift(null);
      rows[0][0]=rows[0][1]; rows[0][1]=null;
      rows[1][0]=rows[1][1]; rows[1][1]=null;
      rows[2][0]='大节';
      for(let p=0;p<12;p+=2) rows[ROWS[p]-1][0]=bigNames[p/2];
    }
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws['!cols']=(off?[{wch:14}]:[]).concat([{wch:20}],DAYS.map(()=>({wch:25})));
    ws['!rows']=rows.map((row,i)=>({hpt:i===0?30:i===1?24:i===2?26:i<18?Math.min(150,Math.max(38,18*Math.max(...row.map(v=>String(v||'').split('\n').length)))):i===19?26:22}));
    ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:7+off}},{s:{r:1,c:0},e:{r:1,c:7+off}}];
    for(let r=3;r<18;r++) if(rows[r].length===2+off) ws['!merges'].push({s:{r,c:1+off},e:{r,c:7+off}});
    if(off) for(let p=0;p<12;p+=2) ws['!merges'].push({s:{r:ROWS[p]-1,c:0},e:{r:ROWS[p+1]-1,c:0}});
    const line={style:'thin',color:{rgb:'CCD9E4'}};
    const border={top:line,bottom:line,left:line,right:line};
    const style=(addr,opts)=>{
      if(!ws[addr]) ws[addr]={t:'s',v:''};
      ws[addr].s=opts;
    };
    const font={name:'Microsoft YaHei',sz:10,color:{rgb:'263F50'}};
    const centered={horizontal:'center',vertical:'center',wrapText:true};
    const normal={font,alignment:centered,border,fill:{fgColor:{rgb:'FFFFFF'}}};
    const label={font:{...font,bold:true},alignment:centered,border,fill:{fgColor:{rgb:'EDF4F8'}}};
    const header={font:{...font,bold:true,color:{rgb:'FFFFFF'}},alignment:centered,border,fill:{fgColor:{rgb:'315D76'}}};
    style('A1',{font:{name:'Microsoft YaHei',sz:16,bold:true,color:{rgb:'FFFFFF'}},alignment:centered,fill:{fgColor:{rgb:'244C63'}}});
    style('A2',{font:{...font,sz:10,color:{rgb:'526D7D'}},alignment:centered,fill:{fgColor:{rgb:'EDF4F8'}}});
    for(let c=0;c<8+off;c++) style(String.fromCharCode(65+c)+'3',header);
    for(const r of ROWS) for(let c=off;c<8+off;c++) style(String.fromCharCode(65+c)+r,c===off?label:normal);
    if(off) for(let p=0;p<12;p+=2) style('A'+ROWS[p],label);
    for(const r of [8,13,16]) { style(String.fromCharCode(65+off)+r,label); style(String.fromCharCode(66+off)+r,{...label,fill:{fgColor:{rgb:'E3EEF2'}}}); }
    style(String.fromCharCode(65+off)+'20',{font:{...font,sz:11,bold:true,color:{rgb:'315D76'}},alignment:{vertical:'center'}});
    const summaryCols=type==='class'?4:3;
    for(let c=0;c<summaryCols;c++) style(String.fromCharCode(65+off+c)+'21',header);
    for(let r=22;r<=21+Math.max(7,records.length);r++) for(let c=0;c<summaryCols;c++) style(String.fromCharCode(65+off+c)+r,normal);
    ws['!margins']={left:0.25,right:0.25,top:0.35,bottom:0.35,header:0.15,footer:0.15};
    ws['!pageSetup']={orientation:'landscape',fitToWidth:1,fitToHeight:1};
    return ws;
  }
  async function exportExcel(state,type) {
    if(typeof XLSX==='undefined') throw new Error('Excel 功能加载失败，请重新打开软件。');
    if(type!=='class' && type!=='teacher') throw new Error('请选择要导出的课表类型。');
    checkState(state);
    const book=XLSX.utils.book_new(), used=new Set([META.toLowerCase()]), mapping=[];
    const classes=new Map(state.classes.map(x=>[x.id,x])), teachers=new Map(state.teachers.map(x=>[x.id,x]));
    const items=type==='class'?state.classes:state.teachers;
    for(const item of items) {
      const slots=new Map();
      for(const x of state.lessons) {
        if((type==='class'?x.classId:x.teacherId)!==item.id) continue;
        const k=x.day+':'+x.period; if(!slots.has(k)) slots.set(k,[]); slots.get(k).push(x);
      }
      const name=safeName(item.name,used); mapping.push({id:item.id,sheet:name});
      const count=Array.from(slots.values()).reduce((n,a)=>n+a.length,0);
      XLSX.utils.book_append_sheet(book,sheetFor(item.name+(type==='class'?' 课程表':' 老师课表'),(type==='teacher'?'学科：'+item.subject+'　':'')+'共 '+count+' 节',slots,type,classes,teachers,type==='class'?state.printNotes?.[item.id]:state.teacherPrintNotes?.[item.id]),name);
    }
    if(!items.length) XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['暂无课表']]),safeName('课表',used));
    const json=JSON.stringify({version:2,type,state,mapping}), chunks=[];
    for(let i=0;i<json.length;) {
      let end=Math.min(i+30000,json.length);
      if(end<json.length && /[\uD800-\uDBFF]/.test(json[end-1])) end--;
      chunks.push([json.slice(i,end)]); i=end;
    }
    if(chunks.length>1048574) throw new Error('数据量过大，无法导出 Excel。');
    XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([[MAGIC],[String(chunks.length)]].concat(chunks)),META);
    book.Workbook=book.Workbook||{}; book.Workbook.Sheets=book.SheetNames.map(name=>({name,Hidden:name===META?2:0}));
    const raw=XLSX.write(book,{type:'array',bookType:'xlsx',compression:true});
    const zip=await JSZip.loadAsync(raw);
    for(let i=0;i<book.SheetNames.length;i++) {
      if(book.SheetNames[i]===META) continue;
      const name='xl/worksheets/sheet'+(i+1)+'.xml', file=zip.file(name); if(!file)throw new Error('生成打印版式失败。');
      let xml=await file.async('string');
      xml=xml.replace(/<sheetPr\b[^>]*\/>/,'').replace(/<sheetPr\b[^>]*>[\s\S]*?<\/sheetPr>/,'');
      xml=xml.replace(/(<worksheet\b[^>]*>)/,'$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
      xml=xml.replace(/<printOptions\b[^>]*\/>/g,'').replace(/<pageSetup\b[^>]*\/>/g,'');
      xml=xml.replace(/<pageMargins\b[^>]*\/>/g,'');
      const print='<printOptions horizontalCentered="1"/><pageMargins left="0.35" right="0.35" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1"/>';
      if(xml.includes('<ignoredErrors')) xml=xml.replace('<ignoredErrors',print+'<ignoredErrors'); else xml=xml.replace('</worksheet>',print+'</worksheet>');
      zip.file(name,xml);
    }
    const out=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
    const url=URL.createObjectURL(out),a=document.createElement('a');a.href=url;a.download=type==='class'?'班级课程表.xlsx':'老师课程表.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function value(ws, addr) { const c=ws[addr]; if(!c) return ''; if(c.f) throw new Error(addr+' 包含公式，请改为直接填写文字。'); return String(c.v==null?'':c.v).replace(/\r\n?/g,'\n'); }
  function uniqueMatch(list, predicate, location, label) {
    const found=list.filter(predicate);
    if(found.length!==1) throw new Error(location+'：'+label+(found.length?'对应多项，无法确定，请在软件内编辑该课程。':'未找到，请检查名称，或先在软件中添加。'));
    return found[0];
  }
  function newId() { return 'import-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12); }
  function importUniversal(book) {
    const ws=book.Sheets['课程数据'];
    const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:false});
    if(!rows.length) throw new Error('课程数据为空。');
    const head=rows[0].map(x=>String(x).trim());
    const required=['班级/1v1','星期','小节','学科','老师','备注'];
    for(const h of required) if(!head.includes(h)) throw new Error('课程数据缺少表头“'+h+'”。');
    const idx=Object.fromEntries(required.map(h=>[h,head.indexOf(h)]));
    const str=x=>String(x??'').replace(/[\r\n]+/g,' ').trim();
    const s={classes:[],teachers:[],lessons:[],references:[],__universal:true};
    for(const sheet of ['原表老师对照','原表待核对']) if(book.Sheets[sheet]) s.references.push({name:sheet,rows:XLSX.utils.sheet_to_json(book.Sheets[sheet],{header:1,defval:'',raw:false})});
    const classes=new Map(),teachers=new Map();
    for(let i=1;i<rows.length;i++){
      const r=rows[i];if(!r.some(x=>str(x)))continue;
      const name=str(r[idx['班级/1v1']]), dayText=str(r[idx['星期']]), periodText=str(r[idx['小节']]), subject=str(r[idx['学科']]), teacher=str(r[idx['老师']]), note=[str(r[idx['备注']]),...['来源工作表','来源单元格','原时间'].map(k=>head.includes(k)?str(r[head.indexOf(k)]):'')].filter(Boolean).join(' · ');
      const dayNames=['一','二','三','四','五','六','日'];
      let day=/^[1-7]$/.test(dayText)?Number(dayText)-1:dayNames.indexOf(dayText.replace(/^星期|^周/,'').replace('天','日'));
      let period=/^(?:[1-9]|1[0-2])$/.test(periodText)?Number(periodText)-1:PERIODS.findIndex(p=>p[0]===periodText);
      if(!name||day<0||period<0||(!subject&&!teacher))throw new Error('课程数据第 '+(i+1)+' 行缺少班级、有效星期、小节或学科/老师。');
      let c=classes.get(name);if(!c){c={id:newId(),name};classes.set(name,c);s.classes.push(c)}
      let t=null;if(teacher){t=teachers.get(teacher);if(!t){t={id:newId(),name:teacher,subject:subject||'待确认'};teachers.set(teacher,t);s.teachers.push(t)} else if(subject && t.subject==='待确认')t.subject=subject;else if(subject && t.subject!==subject)throw new Error('课程数据第 '+(i+1)+' 行：老师“'+teacher+'”对应多个学科，请先核对。');}
      const parts=subject.split(/[|｜]/).map(x=>x.trim()).filter(Boolean);
      const subjects=!t && parts.length>1 && parts.every(x=>['语文','数学','英语','物理','化学','生物','政治','历史','地理'].includes(x))?parts:[subject];
      for(const part of subjects) s.lessons.push({id:newId(),classId:c.id,teacherId:t?t.id:null,subject:t?undefined:part,day,period,note:subjects.length>1?[note,'原文：'+subject].filter(Boolean).join(' · '):note});
    }
    if(!s.lessons.length)throw new Error('课程数据没有可导入的课程。');
    return s;
  }
  async function importExcel(file) {
    if(typeof XLSX==='undefined') throw new Error('Excel 功能加载失败，请重新打开软件。');
    if(!file || typeof file.arrayBuffer!=='function') throw new Error('请选择要导入的 Excel 文件。');
    let book;
    try { book=XLSX.read(await file.arrayBuffer(),{type:'array',sheetStubs:true}); } catch(_) { throw new Error('无法读取 Excel 文件，请检查文件是否损坏。'); }
    const meta=book.Sheets && book.Sheets[META];
    if(!meta || !meta.A1 || meta.A1.v!==MAGIC) {if(book.Sheets && book.Sheets['课程数据']) return importUniversal(book); const converted=window.originalWorkbookToUniversal(book); if(converted)return importUniversal(converted); throw new Error('未识别出课表，请导入本软件的课表、通用格式，或原有班级/教师课程表。');}
    const count=Number(meta.A2 && meta.A2.v), chunks=[];
    if(!Number.isInteger(count)||count<1||count>1048574) throw new Error('课表文件中的数据不完整。');
    for(let i=0;i<count;i++) { const c=meta['A'+(i+3)]; if(!c||typeof c.v!=='string') throw new Error('课表文件中的数据不完整。'); chunks.push(c.v); }
    let pack; try {pack=JSON.parse(chunks.join(''));} catch(_) {throw new Error('课表文件中的数据已损坏，无法恢复。');}
    if(!pack || pack.version!==2 || !['class','teacher'].includes(pack.type) || !Array.isArray(pack.mapping)) throw new Error('课表文件格式不受支持。');
    const s=checkState(pack.state), type=pack.type, owners=type==='class'?s.classes:s.teachers;
    if(pack.mapping.length!==owners.length || pack.mapping.some(x=>!x||typeof x.id!=='string'||typeof x.sheet!=='string'||!owners.some(y=>y.id===x.id)) || new Set(pack.mapping.map(x=>x.id)).size!==owners.length || new Set(pack.mapping.map(x=>x.sheet.toLowerCase())).size!==owners.length) throw new Error('课表文件的工作表索引不完整。');
    const classes=new Map(s.classes.map(x=>[x.id,x])), teachers=new Map(s.teachers.map(x=>[x.id,x]));
    if (owners.length && book.SheetNames.some(n=>n!==META&&!pack.mapping.some(m=>m.sheet===n))) throw new Error('文件中存在未识别的工作表；请在软件中新增班级或老师后重新导出。');
    const original=s.lessons, updated=type==='teacher'?s.lessons.filter(x=>!x.teacherId):[];
    for(const map of pack.mapping) {
      let ws=book.Sheets[map.sheet]; if(!ws) throw new Error('找不到工作表“'+map.sheet+'”。请恢复原来的工作表名称。');
      const normalized=window.normalizeModernSheet(ws,type); ws=normalized.sheet; const modernTeacher=normalized.modernTeacher, modernClass=normalized.modernClass;
      const skipSlots=new Set((normalized.skipSlots||[]).map(x=>x.day+':'+x.period));
      if(type==='class' && normalized.printNotes) {
        const notes=normalized.printNotes, vals=[...(notes.morning||[]),...(notes.work||[])];
        if(vals.some(x=>String(x||'').trim())) { if(!s.printNotes)s.printNotes={};s.printNotes[map.id]=notes; }
        else if(s.printNotes) delete s.printNotes[map.id];
      }
      if(type==='teacher' && normalized.teacherPrintNotes) {
        const notes=normalized.teacherPrintNotes;
        if((notes.work||[]).some(x=>String(x||'').trim())) { if(!s.teacherPrintNotes)s.teacherPrintNotes={};s.teacherPrintNotes[map.id]=notes; }
        else if(s.teacherPrintNotes) delete s.teacherPrintNotes[map.id];
      }
      const at=map.sheet+' 工作表';
      const big=type==='class' && value(ws,'A3')==='大节 / 时间';
      const off=type==='class' && value(ws,'A3')==='大节'?1:0;
      if(!big && ((off && value(ws,'B3')!=='时间') || (!off && value(ws,'A3')!=='时间'))) throw new Error(at+'的表头已改变，请恢复原表结构。');
      const summaryCount=new Set(original.filter(x=>(type==='class'?x.classId:x.teacherId)===map.id).map(x=>type==='class'?x.teacherId:x.classId)).size;
      const summaryStart=big?14:20, summaryEnd=(big?15:21)+Math.max(7,summaryCount);
      for(const addr of Object.keys(ws)) {
        if(addr[0]==='!') continue;
        const cell=ws[addr]; if(!cell || (cell.v==null && !cell.f)) continue;
        const pos=XLSX.utils.decode_cell(addr), r=pos.r+1, c=pos.c+1;
        const allowed=big ? ((r<=2 && c===1)||(r===3&&c<=8)||(BIG_ROWS.includes(r)&&c<=8)||([6,9,11].includes(r)&&c<=2)||(r>=summaryStart&&r<=summaryEnd&&c<=4)) : ((r<=2 && c===1)||(r===3 && c<=8+off)||(ROWS.includes(r) && c<=8+off)||([8,13,16].includes(r) && c>=1+off && c<=2+off)||(r>=summaryStart && r<=summaryEnd && c>=1+off && c<=4+off));
        if(!allowed) throw new Error(at+' '+addr+' 位于课表范围外，无法导入。请将课程填写在原有时间格内。');
      }
      for(let d=0;d<7;d++) if(value(ws,String.fromCharCode(66+off+d)+'3')!==DAYS[d]) throw new Error(at+'的星期标题已改变，请恢复原表结构。');
      if(big) {
        for(let g=0;g<6;g++) if(value(ws,'A'+BIG_ROWS[g])!==bigLabel(g)) throw new Error(at+'的大节与时间已改变，请恢复原表结构。');
        for(const [r,label] of [[6,'午休'],[9,'眼保健操'],[11,'晚饭']]) if(value(ws,'A'+r)!==label||value(ws,'B'+r)!==label) throw new Error(at+'的休息行已改变，请恢复原表结构。');
      } else {
        for(let p=0;p<12;p++) if(value(ws,String.fromCharCode(65+off)+ROWS[p])!==PERIODS[p][0]+'\n'+PERIODS[p][1]) throw new Error(at+'的时间行已改变，请恢复原表结构。');
        for(const [r,label] of [[8,'午休'],[13,'眼保健操'],[16,'晚饭']]) if(value(ws,String.fromCharCode(65+off)+r)!==label || value(ws,String.fromCharCode(66+off)+r)!==label) throw new Error(at+'的休息行已改变，请恢复原表结构。');
        if(off) for(let p=0;p<12;p+=2) if(value(ws,'A'+ROWS[p])!==BIG_NAMES[p/2] || value(ws,'A'+ROWS[p+1])!=='') throw new Error(at+'的大节标识已改变，请恢复原表结构。');
      }
      for(let p=0;p<12;p++) for(let d=0;d<7;d++) {
        const old=original.filter(x=>(type==='class'?x.classId:x.teacherId)===map.id&&x.day===d&&x.period===p);
        if(skipSlots.has(d+':'+p)){updated.push(...old);continue;}
        const addr=String.fromCharCode(66+off+d)+(big?BIG_ROWS[Math.floor(p/2)]:ROWS[p]), location=at+' '+addr;
        let text=value(ws,addr).trim();
        if(big && text) {
          const lines=text.split('\n');
          if(lines.length!==2 || lines.some(x=>!x.trim())) throw new Error(location+'：请用两行分别填写两个小节，空的小节填“—”；整节都空可清空格子。');
          text=lines[p%2].trim(); if(text==='—'||text==='-') text='';
        }
        const modernLabels=type==='class'&&modernClass?old.map(x=>{let v=oneLine(x.courseLabel || teachers.get(x.teacherId)?.subject || x.subject || '待确认');return v==='自习|通关'?v:v.replace(/\|/g,'｜')}):[];
        const was=type==='class'?(modernClass?modernLabels.join('|'):formatClass(old,teachers)):(modernTeacher?old.map(x=>oneLine(classes.get(x.classId).name)).join('\n'):formatTeacher(old,classes));
        const condensed=type==='class'&&modernClass?[...new Set(modernLabels.map(x=>x.trim()))].join('|'):null;
        if(text===was.trim() || (condensed!==null&&text===condensed.trim())) { updated.push(...old); continue; }
        if(!text) continue;
        let entries=[];
        if(type==='class') {
          if(text.includes('\n')) throw new Error(location+'：请只填写一行学科，多个学科用 | 分隔。');
          const subjects=split(modernClass?text.replace(/自习\|通关/g,'自习｜通关'):text).map(x=>modernClass&&x==='自习｜通关'?'自习|通关':x);
          if(subjects.some(x=>!x)) throw new Error(location+'：学科名称不能为空。');
          if(new Set(subjects.map(subject=>subject.replace(/\|/g,'｜'))).size!==subjects.length) throw new Error(location+'：同一学科重复填写，请每门学科只写一次。');
          const remaining=old.slice();
          entries=subjects.flatMap(subject=>{
            const existing=remaining.filter(x=>String(x.courseLabel || teachers.get(x.teacherId)?.subject || x.subject || '待确认').replace(/\|/g,'｜')===subject.replace(/\|/g,'｜'));
            if(existing.length) {
              for(const previous of existing) remaining.splice(remaining.indexOf(previous),1);
              return existing.map(previous=>({id:previous.id,teacherId:previous.teacherId,subject:previous.subject,courseLabel:previous.courseLabel,classId:map.id,note:previous.note||''}));
            }
            if(subject==='自习'||subject==='自习|通关'||subject==='周测'||subject==='体活') return [{teacherId:null,subject,classId:map.id,note:''}];
            const t=uniqueMatch(s.teachers,t=>t.subject===subject,location,'学科“'+subject+'”对应的老师');
            return [{teacherId:t.id,classId:map.id,note:''}];
          });
        } else {
          entries=text.split('\n').map(line=>{
            const pos=modernTeacher?-1:line.indexOf('｜'), name=(pos<0?line:line.slice(0,pos)).trim(), note=pos<0?'':line.slice(pos+1).trim();
            let matches=s.classes.filter(c=>(modernTeacher?oneLine(c.name):esc(c.name))===name);
            if(modernTeacher && !matches.length && name){let c={id:newId(),name};s.classes.push(c);classes.set(c.id,c);matches=[c]}
            if(matches.length!==1)throw new Error(location+'：班级“'+name+'”'+(matches.length?'对应多项，无法确定。':'未找到，请检查名称。'));
            return {teacherId:map.id,classId:matches[0].id,note:split(note).join('|')};
          });
        }
        if(new Set(entries.map(e=>(e.teacherId||('pending:'+e.subject))+'\u0000'+e.classId)).size!==entries.length) throw new Error(location+'：同一位老师不能在同一个班级、同一时段重复安排。');
        const remaining=old.slice();
        for(const e of entries) {
          let i=e.id?remaining.findIndex(x=>x.id===e.id):remaining.findIndex(x=>x.teacherId===e.teacherId&&x.classId===e.classId&&oneLine(x.note||'')===e.note);
          if(i<0) i=remaining.findIndex(x=>x.teacherId===e.teacherId&&x.classId===e.classId);
          const prior=i<0?null:remaining.splice(i,1)[0];
          if(modernTeacher && prior) e.note=prior.note||'';
          updated.push(Object.assign({},prior||{id:newId()},e,{day:d,period:p}));
        }
      }
    }
    s.lessons=updated; return checkState(s);
  }
  window.IO={exportExcel,importExcel};
})();
