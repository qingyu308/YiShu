/* Convert original class/teacher schedule sheets into the common import format. */
(function () {
  'use strict';
  const DAY_MARK=['一','二','三','四','五','六','日'];
  const PERIOD=['第一节','第二节','第三节','第四节','第五节','第六节','第七节','第八节','第九节','第十节','晚自习一','晚自习二'];
  const ORDER=['一','二','三','四','五','六','七','八','九','十'];
  const enc=(r,c)=>XLSX.utils.encode_cell({r,c});
  function raw(ws,r,c){ const a=enc(r,c),v=ws[a]; return v && v.v != null ? String(v.v) : ''; }
  function merged(ws,r,c){
    for(const m of ws['!merges']||[]) if(r>=m.s.r&&r<=m.e.r&&c>=m.s.c&&c<=m.e.c) return {text:raw(ws,m.s.r,m.s.c),address:enc(m.s.r,m.s.c),range:XLSX.utils.encode_range(m)};
    return {text:raw(ws,r,c),address:enc(r,c),range:''};
  }
  const cleaned=s=>String(s??'').replace(/\r\n?/g,'\n').trim();
  function findHeader(ws){
    const byRow=new Map();
    for(const [addr,cell] of Object.entries(ws)){
      if(addr[0]==='!'||!cell||cell.v==null) continue;
      const m=String(cell.v).replace(/\s/g,'').match(/^(?:星期|周)([一二三四五六日天])$/);
      if(!m)continue;const p=XLSX.utils.decode_cell(addr),n=m[1]==='天'?'日':m[1],day=DAY_MARK.indexOf(n);
      if(!byRow.has(p.r))byRow.set(p.r,[]);byRow.get(p.r).push({day,col:p.c});
    }
    for(const [row,days] of [...byRow].sort((a,b)=>a[0]-b[0])){
      if(new Set(days.map(x=>x.day)).size>=5 && days.some(x=>x.day===0))return {row,days:days.sort((a,b)=>a.day-b.day),timeCol:Math.min(...days.map(x=>x.col))-1};
    }
    return null;
  }
  function section(text){
    const s=cleaned(text).replace(/[ \t]/g,'');
    const m=s.match(/^第([一二三四五六七八九十]+)节/);
    if(m){const n=ORDER.indexOf(m[1]);if(n>=0)return {kind:'normal',n};}
    if(/^晚(?:自习|课|通关)/.test(s))return {kind:'evening'};
    return null;
  }
  function entries(ws,head){
    const end=ws['!ref']?XLSX.utils.decode_range(ws['!ref']).e.r:head.row;
    const labels=[];for(let r=head.row+1;r<=end;r++){
      const text=cleaned(raw(ws,r,head.timeCol)); if(text)labels.push({row:r,text,section:section(text)});
    }
    return labels;
  }
  function teacherName(sheet,title){
    const t=cleaned(title).replace(/\s/g,'').replace(/课程表.*$/,'');
    if(!t || /老师姓名|教师姓名|示例|式例/.test(t)) return cleaned(sheet);
    return sheet===t || sheet.endsWith(t) ? t : cleaned(sheet);
  }
  function originalWorkbookToUniversal(book){
    if(!book||!book.Sheets||!Array.isArray(book.SheetNames))return null;
    const parsed=[];
    for(const name of book.SheetNames){
      const ws=book.Sheets[name];if(!ws)continue;const head=findHeader(ws);if(!head)continue;
      const labels=entries(ws,head),numbers=new Set(labels.filter(x=>x.section?.kind==='normal').map(x=>x.section.n));
      if(!numbers.has(0)||!numbers.has(1)||!numbers.has(2))continue;
      const type=numbers.size>=8?'teacher':'class';
      parsed.push({name,ws,head,labels,type});
    }
    if(!parsed.length)return null;
    // Mixed structures are possible: each sheet is detected independently.
    const data=[['班级/1v1','星期','小节','学科','老师','备注','来源工作表','来源单元格','原时间']];
    const review=[['原工作表','原单元格','原文']],legend=[['原工作表','原教师对照']];
    for(const name of book.SheetNames){
      const ws=book.Sheets[name];if(!ws)continue;
      // Keep each original nonempty physical cell; this includes source headings, legends and unmatched times.
      for(const [addr,cell] of Object.entries(ws)) if(addr[0]!=='!'&&cell&&cell.v!=null&&String(cell.v).trim()) review.push([name,addr,String(cell.v)]);
    }
    for(const part of parsed){
      const {name,ws,head,labels,type}=part;
      if(/^(?:示例|式例|样例|模板)/.test(name))continue;
      let title='';for(const [addr,cell] of Object.entries(ws)){
        if(addr[0]==='!'||!cell||cell.v==null)continue; const p=XLSX.utils.decode_cell(addr),v=String(cell.v);
        if(p.r<head.row&&/课程表/.test(v)){title=v;break;}
      }
      const teacher=type==='teacher'?teacherName(name,title):'';
      const inSchedule=labels.filter(x=>x.section), last=inSchedule.at(-1)?.row??head.row;
      if(type==='class') for(const v of labels.filter(x=>x.row>last && /[:：]/.test(x.text) && x.text.length>8))legend.push([name,v.text]);
      let evening=0;
      for(let li=0;li<labels.length;li++){
        const entry=labels[li],sec=entry.section;if(!sec)continue;
        const next=labels[li+1]?.row??(ws['!ref']?XLSX.utils.decode_range(ws['!ref']).e.r+1:entry.row+1);
        let periods=[];
        if(type==='teacher'){
          if(sec.kind==='normal'&&sec.n<10)periods=[sec.n];
          else if(sec.kind==='evening'&&evening<2)periods=[10+evening++];
        }else{
          if(sec.kind==='normal'&&sec.n<5) periods=[2*sec.n,2*sec.n+1];
          else if(sec.kind==='evening'&&evening<2)periods=[10+evening++];
        }
        if(!periods.length)continue;
        for(const day of head.days){
          const first=merged(ws,entry.row,day.col);let second=first;
          if(type==='class'&&periods.length===2&&entry.row+1<next){
            const candidate=merged(ws,entry.row+1,day.col);
            second=candidate;
          }
          periods.forEach((p,index)=>{
            const value=index===0?first:second,rawText=cleaned(value.text);if(!rawText)return;
            data.push([type==='class'?name:rawText,'星期'+DAY_MARK[day.day],PERIOD[p],type==='class'?rawText:'',teacher,
              type==='class'?'来源班级原表':'来源教师原表',name,value.address,entry.text]);
          });
        }
      }
    }
    if(data.length===1)return null;
    const out=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(out,XLSX.utils.aoa_to_sheet(data),'课程数据');
    XLSX.utils.book_append_sheet(out,XLSX.utils.aoa_to_sheet(review),'原表待核对');
    if(legend.length>1)XLSX.utils.book_append_sheet(out,XLSX.utils.aoa_to_sheet(legend),'原表老师对照');
    return out;
  }
  window.originalWorkbookToUniversal=originalWorkbookToUniversal;
})();
