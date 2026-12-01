/* Printable class timetable, with a printable layout. */
(function () {
  'use strict';
  const DAYS=['星期一','星期二','星期三','星期四','星期五','星期六'];
  const oneLine=s=>String(s||'').replace(/[\r\n]+/g,' ').trim();
  function subject(lesson,teachers) {
    return oneLine(lesson.courseLabel || teachers.get(lesson.teacherId)?.subject || lesson.subject || '待确认');
  }
  function slotText(lessons,teachers) {
    const labels=lessons.map(x=>{const v=subject(x,teachers);return v==='自习|通关'?v:v.replace(/\|/g,'｜')});
    return [...new Set(labels)].join('|');
  }
  function paired(slots,teachers,d,p){
    const a=slotText(slots.get(d+':'+p)||[],teachers),b=slotText(slots.get(d+':'+(p+1))||[],teachers);
    return !a&&!b?'':a&&a===b?a:(a||'—')+'\n'+(b||'—');
  }
  function lessonsRow(label,slots,teachers,p){
    const row=[label];for(let d=0;d<6;d++) row.push(d===5&&p>=6?'':p<10?paired(slots,teachers,d,p):slotText(slots.get(d+':'+p)||[],teachers));return row;
  }
  function buildClassSheet(title,slots,teachers,printNotes) {
    const notes=printNotes||{};
    const noteRow=(key)=>Array.from({length:6},(_,i)=>String((notes[key]||[])[i]||''));
    const rows=[
      [title],['时间',...DAYS],['晨读\n7:35-7:55',...noteRow('morning')],
      lessonsRow('第一大节\n8:00-9:30',slots,teachers,0),
      lessonsRow('第二大节\n9:40-11:10',slots,teachers,2),
      ['11:10-11:40',...noteRow('work')],
      ['11:40-12:20','午餐午休'],['12:20-12:55','午睡'],
      lessonsRow('第三大节\n13:00-14:30',slots,teachers,4),
      lessonsRow('第四大节\n14:40-16:10',slots,teachers,6),
      lessonsRow('第五大节\n16:20-17:50',slots,teachers,8),
      ['17:50-18:50','晚餐晚休'],
      lessonsRow('晚自习一\n18:50-20:20',slots,teachers,10),
      lessonsRow('晚自习二\n20:30-22:00',slots,teachers,11)
    ];
    rows[9][6]='休\n\n息';
    const seen=new Set(), legends=[];
    for(const lessons of slots.values()) for(const lesson of lessons){
      const t=teachers.get(lesson.teacherId);if(!t||seen.has(t.id))continue;
      seen.add(t.id);legends.push(oneLine(t.subject)+'：'+oneLine(t.name));
    }
    rows.push([legends.length?legends.join('　'):'任课老师：待确认']);
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws['!cols']=[{width:20},...DAYS.map(()=>({width:16}))];
    const lessonRows=[4,5,9,10,11,13,14];
    ws['!rows']=rows.map((row,i)=>({hpt:i===0?32:i===1?36:lessonRows.includes(i+1)?Math.max(36,Math.min(90,18*Math.max(...row.slice(1).map(v=>String(v||'').split('\n').length)))):[3,6,7,8,12].includes(i+1)?26:Math.max(36,Math.ceil(String(row[0]||'').length/42)*18)}));
    ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:6}},{s:{r:14,c:0},e:{r:14,c:6}},{s:{r:6,c:1},e:{r:6,c:6}},{s:{r:7,c:1},e:{r:7,c:6}},{s:{r:11,c:1},e:{r:11,c:5}},{s:{r:9,c:6},e:{r:13,c:6}}];
    const side={style:'thin',color:{rgb:'000000'}},border={left:side,right:side,top:side,bottom:side},alignment={horizontal:'center',vertical:'center',wrapText:true};
    const style=(address,size,bold=false)=>{if(!ws[address])ws[address]={t:'s',v:''};ws[address].s={font:{name:'宋体',sz:size,bold,color:{rgb:'000000'}},alignment,border};};
    for(let c=0;c<7;c++) style(String.fromCharCode(65+c)+'1',18,true);
    for(let c=0;c<7;c++) style(String.fromCharCode(65+c)+'2',12,true);
    for(const r of [3,4,5,6,7,8,9,10,11,12,13,14]) for(let c=0;c<7;c++) style(String.fromCharCode(65+c)+r,c===0?10:12);
    for(let c=0;c<7;c++) style(String.fromCharCode(65+c)+'15',12);
    ws['!margins']={left:0.7,right:0.7,top:0.75,bottom:0.75,header:0.3,footer:0.3};
    return ws;
  }
  window.buildClassSheet=buildClassSheet;
})();
