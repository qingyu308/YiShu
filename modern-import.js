/* Adapt the current printable workbook layout to the earlier importer layout. */
(function () {
  'use strict';
  const days=['星期一','星期二','星期三','星期四','星期五','星期六','星期日'];
  const periods=[['第一节','8:00-8:40'],['第二节','8:50-9:30'],['第三节','9:40-10:20'],['第四节','10:30-11:10'],['第五节','13:00-13:40'],['第六节','13:50-14:30'],['第七节','14:40-15:20'],['第八节','15:30-16:10'],['第九节','16:30-17:10'],['第十节','17:20-18:00'],['晚自习一','19:00-19:40'],['晚自习二','19:50-20:30']];
  const modernClassRows=[3,4,6,7,9,11], sevenClassRows=[3,4,6,7,9,11,12], oldClassRows=[4,5,7,8,10,12];
  const modernGroups=[['第一大节','8:00-9:30'],['第二大节','9:40-11:10'],['第三大节','13:00-14:30'],['第四大节','14:40-16:10'],['第五大节','16:30-18:00'],['晚自习','19:00-20:30']];
  const sevenGroups=[...modernGroups.slice(0,5),['第六大节','晚自习一 19:00-19:40'],['第七大节','晚自习二 19:50-20:30']];
  const oldGroups=['第一大节','第二大节','第三大节','第四大节','第五大节','第六大节'];
  const newTeacherPeriods=[['第一节','8:00-8:45'],['第二节','8:45-9:30'],['第三节','9:40-10:25'],['第四节','10:25-11:10'],['第五节','13:00-13:45'],['第六节','13:45-14:30'],['第七节','14:40-15:25'],['第八节','15:25-16:10'],['第九节','16:20-17:05'],['第十节','17:05-17:50'],['晚自习一','18:50-20:20'],['晚自习二','20:30-22:00']];
  const newClassRows=[4,5,9,10,11,13,14];
  const newClassLabels=['第一大节\n8:00-9:30','第二大节\n9:40-11:10','第三大节\n13:00-14:30','第四大节\n14:40-16:10','第五大节\n16:20-17:50','晚自习一\n18:50-20:20','晚自习二\n20:30-22:00'];

  const modernTeacherRows=[3,4,5,6,8,9,10,11,13,14,16,17], currentTeacherRows=[3,4,5,6,10,11,12,13,15,16,18,19], oldTeacherRows=[4,5,6,7,9,10,11,12,14,15,17,18];
  const addr=(r,c)=>XLSX.utils.encode_cell({r:r-1,c:c-1});
  function cellValue(ws,a) {
    const cell=ws[a];
    if(!cell) return '';
    if(cell.f) throw new Error(a+' 包含公式，请改为直接填写文字。');
    return String(cell.v==null?'':cell.v).replace(/\r\n?/g,'\n');
  }
  function assertValue(ws,address,expected,description) {
    if(cellValue(ws,address)!==expected)throw new Error(description+'已改变，请恢复原来的课表结构（'+address+'）。');
  }
  function validateCells(ws,type,seven=false) {
    for(const a of Object.keys(ws)) {
      if(a[0]==='!')continue;
      const cell=ws[a];if(!cell)continue;
      if(cell.f)throw new Error(a+' 包含公式，请改为直接填写文字。');
      if(cell.v==null||String(cell.v).trim()==='')continue;
      const p=XLSX.utils.decode_cell(a),r=p.r+1,c=p.c+1;
      let allowed;
      if(type==='class') allowed=(r===1&&c===1)||(r===2&&c<=8)||((seven?sevenClassRows:modernClassRows).includes(r)&&c<=8)||([5,8,10].includes(r)&&c<=2)||(r===(seven?13:12)&&c<=8);
      else allowed=(r===1&&c===1)||(r===2&&c<=8)||(modernTeacherRows.includes(r)&&c<=8)||([7,12,15].includes(r)&&c===1)||(r===18&&c<=3)||(r>=19&&c<=3);
      if(!allowed)throw new Error(a+' 位于课表范围外，无法导入；请将课程填写在原有时间格内。');
    }
  }
  function validateHeaders(ws,type,seven=false,teacherNew=false) {
    assertValue(ws,'A2','时间','时间表头');
    for(let d=0;d<7;d++)assertValue(ws,addr(2,d+2),days[d],'星期标题');
    if(type==='class') {
      for(let g=0;g<(seven?7:6);g++) assertValue(ws,'A'+(seven?sevenClassRows:modernClassRows)[g],(seven?sevenGroups:modernGroups)[g].join('\n'),'大节与时间');
      for(const [r,a,b] of [[5,'午休','午　休'],[8,'眼保健操','眼 保 健 操'],[10,'晚饭','晚　饭']]){assertValue(ws,'A'+r,a,'休息行');assertValue(ws,'B'+r,b,'休息行');}
    } else {
      for(let p=0;p<12;p++)assertValue(ws,'A'+modernTeacherRows[p],(teacherNew?newTeacherPeriods:periods)[p].join('\n'),'小节与时间');
      const breaks=teacherNew?[[7,'11:10-12:55\n午休'],[12,'16:10-16:20\n课间休息'],[15,'17:50-18:50\n晚餐晚休']]:[[7,'午        休'],[12,'眼 保 健 操'],[15,'晚        饭']];
      for(const [r,t] of breaks) assertValue(ws,'A'+r,t,'休息行');
    }
  }
  function mappedTeacherValues(ws,sourceRows=modernTeacherRows){
    const expansion=new Map();
    for(const merge of ws['!merges']||[]) {
      const r1=merge.s.r+1,r2=merge.e.r+1,c1=merge.s.c+1,c2=merge.e.c+1;
      const intersects=sourceRows.some(r=>r>=r1&&r<=r2)&&c2>=2&&c1<=8;
      if(!intersects)continue;
      const p=sourceRows.indexOf(r1);
      if(c1!==c2||c1<2||c1>8||p<0||p%2!==0||sourceRows[p+1]!==r2||r2!==r1+1) throw new Error('教师课表的课程合并单元格已改变，请恢复原表结构。');
      const start=addr(r1,c1),end=addr(r2,c2);
      if(cellValue(ws,end).trim())throw new Error(end+' 位于合并格内，请恢复原表结构。');
      expansion.set(end,cellValue(ws,start));
    }
    return expansion;
  }
  function rejectClassMerges(ws,seven=false){
    for(const m of ws['!merges']||[]){
      const r1=m.s.r+1,r2=m.e.r+1,c1=m.s.c+1,c2=m.e.c+1;
      if((seven?sevenClassRows:modernClassRows).some(r=>r>=r1&&r<=r2)&&c2>=2&&c1<=8)throw new Error('班级课表的课程格不能合并，请恢复原表结构。');
    }
  }
  function toLegacyClass(ws,seven=false){
    rejectClassMerges(ws,seven);
    const rows=Array.from({length:12},()=>[]);
    rows[0]=[cellValue(ws,'A1')];rows[1]=[''];rows[2]=['大节 / 时间',...days];
    for(let g=0;g<6;g++){
      const r=oldClassRows[g];rows[r-1]=[oldGroups[g]+'\n'+periods[g*2].join(' ')+'\n'+periods[g*2+1].join(' ')];
      for(let d=0;d<7;d++){
        const a=addr(modernClassRows[g],d+2),raw=cellValue(ws,a).trim();
        if(seven&&g===5){
          const b=addr(sevenClassRows[6],d+2),rawSecond=cellValue(ws,b).trim();
          if(raw.includes('\n')||rawSecond.includes('\n'))throw new Error(a+'、'+b+'：晚自习每节请填写一行课程，多门课程用 | 分隔。');
          const first=raw==='-'?'—':raw||'—', second=rawSecond==='-'?'—':rawSecond||'—';
          rows[r-1].push(first==='—'&&second==='—'?'':first+'\n'+second);continue;
        }
        if(!raw){rows[r-1].push('');continue;}
        const lines=raw.split('\n');
        if(lines.length>2)throw new Error(a+'：同一大节最多填写两行，分别对应两个小节。');
        let first=lines[0].trim()||'—', second=lines.length===1?first:lines[1].trim()||'—';
        if(first==='-' )first='—';if(second==='-')second='—';
        rows[r-1].push(first==='—'&&second==='—'?'':first+'\n'+second);
      }
    }
    for(const [r,t] of [[6,'午休'],[9,'眼保健操'],[11,'晚饭']])rows[r-1]=[t,t];
    return XLSX.utils.aoa_to_sheet(rows);
  }
  function fromCurrentClass(ws){
    assertValue(ws,'A2','时间','时间表头');
    for(let d=0;d<6;d++)assertValue(ws,addr(2,d+2),days[d],'星期标题');
    assertValue(ws,'A3','晨读\n7:35-7:55','晨读时间');
    for(let i=0;i<newClassRows.length;i++)assertValue(ws,'A'+newClassRows[i],newClassLabels[i],'课程时间');
    for(const [r,a,b] of [[6,'11:10-11:40',null],[7,'11:40-12:20','午餐午休'],[8,'12:20-12:55','午睡'],[12,'17:50-18:50','晚餐晚休']]){
      assertValue(ws,'A'+r,a,'休息时间');if(b)assertValue(ws,'B'+r,b,'休息内容');
    }
    if(cellValue(ws,'G10').replace(/\s/g,'')!=='休息')throw new Error('周六下午的休息标识已改变，请恢复原表结构（G10）。');
    for(const a of Object.keys(ws)){
      if(a[0]==='!')continue;const cell=ws[a];if(!cell)continue;if(cell.f)throw new Error(a+' 包含公式，请改为直接填写文字。');
      if(cell.v==null||String(cell.v).trim()==='')continue;
      const p=XLSX.utils.decode_cell(a),r=p.r+1,c=p.c+1;
      const allowed=(r===1&&c===1)||(r===2&&c<=7)||([3,6].includes(r)&&c<=7)||(newClassRows.includes(r)&&c<=7)||([7,8,12].includes(r)&&c<=2)||(r===15&&c===1);
      if(!allowed)throw new Error(a+' 位于课表范围外，请恢复原来的课表结构。');
      if(c===7&&[11,13,14].includes(r))throw new Error(a+' 位于周六下午休息区，请恢复原来的课表结构。');
    }
    for(const m of ws['!merges']||[]){
      const r1=m.s.r+1,r2=m.e.r+1,c1=m.s.c+1,c2=m.e.c+1;
      if([3,4,5,6,9,10,11,13,14].some(r=>r>=r1&&r<=r2)&&c2>=2&&c1<=7){
        if(!(r1===10&&r2===14&&c1===7&&c2===7))throw new Error('课程或手写格不能合并，请恢复原表结构。');
      }
    }
    const rows=Array.from({length:12},()=>[]);rows[0]=[cellValue(ws,'A1')];rows[1]=[''];rows[2]=['大节 / 时间',...days];
    for(let g=0;g<6;g++){
      const r=oldClassRows[g];rows[r-1]=[oldGroups[g]+'\n'+periods[g*2].join(' ')+'\n'+periods[g*2+1].join(' ')];
      for(let d=0;d<7;d++){
        if(d===6||(d===5&&g>=3)){rows[r-1].push('');continue;}
        const raw=cellValue(ws,addr(newClassRows[g],d+2)).trim();
        if(g===5){
          const rawSecond=cellValue(ws,addr(newClassRows[6],d+2)).trim();
          if(raw.includes('\n')||rawSecond.includes('\n'))throw new Error('晚自习每节请填写一行课程，多门课程用 | 分隔。');
          const first=raw==='-'?'—':raw||'—',second=rawSecond==='-'?'—':rawSecond||'—';
          rows[r-1].push(first==='—'&&second==='—'?'':first+'\n'+second);continue;
        }
        if(!raw){rows[r-1].push('');continue;}
        const lines=raw.split('\n');if(lines.length>2)throw new Error('同一大节最多填写两行，分别对应两个小节。');
        let first=lines[0].trim()||'—',second=lines.length===1?first:lines[1].trim()||'—';
        if(first==='-')first='—';if(second==='-')second='—';
        rows[r-1].push(first==='—'&&second==='—'?'':first+'\n'+second);
      }
    }
    for(const [r,t] of [[6,'午休'],[9,'眼保健操'],[11,'晚饭']])rows[r-1]=[t,t];
    const skipSlots=[];for(let p=0;p<12;p++){skipSlots.push({day:6,period:p});if(p>=6)skipSlots.push({day:5,period:p});}
    const printNotes={morning:Array.from({length:6},(_,d)=>cellValue(ws,addr(3,d+2))),work:Array.from({length:6},(_,d)=>cellValue(ws,addr(6,d+2)))};
    return {sheet:XLSX.utils.aoa_to_sheet(rows),modernTeacher:false,modernClass:true,skipSlots,printNotes};
  }
  function toLegacyTeacher(ws,sourceRows=modernTeacherRows){
    const expansion=mappedTeacherValues(ws,sourceRows),rows=Array.from({length:18},()=>[]);
    rows[0]=[cellValue(ws,'A1')];rows[1]=[''];rows[2]=['时间',...days];
    for(let p=0;p<12;p++){
      const row=oldTeacherRows[p];rows[row-1]=[periods[p].join('\n')];
      for(let d=0;d<7;d++){
        const a=addr(sourceRows[p],d+2);rows[row-1].push(expansion.has(a)?expansion.get(a):cellValue(ws,a));
      }
    }
    for(const [r,t] of [[8,'午休'],[13,'眼保健操'],[16,'晚饭']])rows[r-1]=[t,t];
    return XLSX.utils.aoa_to_sheet(rows);
  }
  function fromCurrentTeacher(ws){
    assertValue(ws,'A2','时间','时间表头');
    for(let d=0;d<7;d++)assertValue(ws,addr(2,d+2),days[d],'星期标题');
    for(let p=0;p<12;p++)assertValue(ws,'A'+currentTeacherRows[p],newTeacherPeriods[p].join('\n'),'小节与时间');
    for(const [r,a,b] of [[7,'11:10-11:40',null],[8,'11:40-12:20','午餐午休'],[9,'12:20-12:55','午睡'],[14,'16:10-16:20\n课间休息',null],[17,'17:50-18:50','晚餐晚休']]){
      assertValue(ws,'A'+r,a,'休息时间');if(b)assertValue(ws,'B'+r,b,'休息内容');
    }
    for(const a of Object.keys(ws)){
      if(a[0]==='!')continue;const cell=ws[a];if(!cell)continue;if(cell.f)throw new Error(a+' 包含公式，请改为直接填写文字。');
      if(cell.v==null||String(cell.v).trim()==='')continue;
      const pos=XLSX.utils.decode_cell(a),r=pos.r+1,c=pos.c+1;
      const allowed=(r===1&&c===1)||(r===2&&c<=8)||(currentTeacherRows.includes(r)&&c<=8)||(r===7&&c<=8)||([8,9,17].includes(r)&&c<=2)||(r===14&&c===1)||(r===20&&c<=3)||(r>=21&&c<=3);
      if(!allowed)throw new Error(a+' 位于课表范围外，请恢复原来的课表结构。');
    }
    for(const m of ws['!merges']||[]){
      const r1=m.s.r+1,r2=m.e.r+1,c1=m.s.c+1,c2=m.e.c+1;
      if(r1<=7&&r2>=7&&c2>=2&&c1<=8)throw new Error('11:10–11:40 的手写格不能合并，请恢复原表结构。');
    }
    return {sheet:toLegacyTeacher(ws,currentTeacherRows),modernTeacher:true,modernClass:false,teacherPrintNotes:{work:Array.from({length:7},(_,d)=>cellValue(ws,addr(7,d+2)))}};
  }
  function normalizeModernSheet(ws,type){
    if(!ws||!['class','teacher'].includes(type))throw new Error('工作表类型无效。');
    const modern=cellValue(ws,'A2')==='时间';
    if(!modern)return {sheet:ws,modernTeacher:false,modernClass:false};
    if(type==='class'&&cellValue(ws,'A3').startsWith('晨读'))return fromCurrentClass(ws);
    if(type==='teacher'&&cellValue(ws,'A7')==='11:10-11:40')return fromCurrentTeacher(ws);
    // Earlier class sheets have either one combined evening row or two independent evening rows.
    const seven=type==='class' && (cellValue(ws,'A11').startsWith('第六大节')||cellValue(ws,'A12').startsWith('第七大节'));
    const teacherNew=type==='teacher'&&cellValue(ws,'A3').includes('8:00-8:45');
    validateCells(ws,type,seven);validateHeaders(ws,type,seven,teacherNew);
    return {sheet:type==='class'?toLegacyClass(ws,seven):toLegacyTeacher(ws),modernTeacher:type==='teacher',modernClass:type==='class'};
  }
  window.normalizeModernSheet=normalizeModernSheet;
})();
