/* Teacher timetable layout based on the supplied teacher workbook. */
(function () {
  'use strict';
  const DAYS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
  const PERIODS = [
    ['第一节','8:00-8:45'], ['第二节','8:45-9:30'],
    ['第三节','9:40-10:25'], ['第四节','10:25-11:10'],
    ['第五节','13:00-13:45'], ['第六节','13:45-14:30'],
    ['第七节','14:40-15:25'], ['第八节','15:25-16:10'],
    ['第九节','16:20-17:05'], ['第十节','17:05-17:50'],
    ['晚自习一','18:50-20:20'], ['晚自习二','20:30-22:00']
  ];
  const ROWS = [3,4,5,6,10,11,12,13,15,16,18,19];
  function buildTeacherSheet(title, detail, slots, classes, teacherPrintNotes) {
    if (!slots || !classes) throw new Error('缺少教师课表数据。');
    const displayedTitle = String(title || '').replace(/\s*老师课表$/, '课程表');
    const records = [];
    const totals = new Map();
    for (let p = 0; p < PERIODS.length; p++) {
      const record = [PERIODS[p][0] + '\n' + PERIODS[p][1]];
      for (let d = 0; d < DAYS.length; d++) {
        const lessons = slots.get(d + ':' + p) || [];
        const names = [];
        for (const lesson of lessons) {
          const c = classes.get(lesson.classId);
          if (!c) continue;
          names.push(String(c.name));
          totals.set(c.id, (totals.get(c.id) || 0) + (p < 10 ? 0.5 : 1));
        }
        record.push(names.join('\n'));
      }
      records.push(record);
    }
    const rows = [[displayedTitle], ['时间'].concat(DAYS)];
    for (let p = 0; p < PERIODS.length; p++) {
      rows.push(records[p]);
      if (p === 3) {
        const work = Array.isArray(teacherPrintNotes?.work) ? teacherPrintNotes.work : [];
        rows.push(['11:10-11:40', ...DAYS.map((_, d) => String(work[d] ?? ''))]);
        rows.push(['11:40-12:20', '午餐午休']);
        rows.push(['12:20-12:55', '午睡']);
      }
      if (p === 7) rows.push(['16:10-16:20\n课间休息']);
      if (p === 9) rows.push(['17:50-18:50', '晚餐晚休']);
    }
    rows.push(['老师']);
    rows.push(['序号', '所带班级', '课时']);
    const entries = [...classes.values()].filter(c => totals.has(c.id));
    for (let i = 0; i < Math.max(7, entries.length); i++) {
      const c = entries[i];
      rows.push(c ? [i + 1, c.name, totals.get(c.id)] : [i + 1]);
    }
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{width:20}].concat(DAYS.map(() => ({width:16})));
    ws['!rows'] = rows.map((_, index) => {
      const row = index + 1;
      return {hpt:row === 1 ? 32 : row === 2 ? 28 : ROWS.includes(row) ? 36 : [7,8,9,14,17].includes(row) ? 30 : 24};
    });
    ws['!merges'] = [
      {s:{r:0,c:0},e:{r:0,c:7}},
      {s:{r:7,c:1},e:{r:7,c:7}},
      {s:{r:8,c:1},e:{r:8,c:7}},
      {s:{r:13,c:0},e:{r:13,c:7}},
      {s:{r:16,c:1},e:{r:16,c:7}},
      {s:{r:19,c:0},e:{r:19,c:2}}
    ];
    // Matching adjacent small lessons share one visible cell. The underlying
    // lesson records remain in the workbook metadata for lossless reimport.
    for (let p = 0; p < 10; p += 2) {
      for (let d = 0; d < DAYS.length; d++) {
        const top = records[p][d + 1], bottom = records[p + 1][d + 1];
        if (top && top === bottom) {
          const col = d + 1, a = ROWS[p] - 1, b = ROWS[p + 1] - 1;
          ws['!merges'].push({s:{r:a,c:col},e:{r:b,c:col}});
          delete ws[XLSX.utils.encode_cell({r:b,c:col})];
        }
      }
    }
    const edge = {style:'thin', color:{rgb:'000000'}};
    const border = {top:edge, bottom:edge, left:edge, right:edge};
    const font = {name:'宋体', sz:12, color:{rgb:'000000'}};
    const center = {horizontal:'center', vertical:'center', wrapText:true};
    const normal = {font, alignment:center, border};
    const heading = {font:{...font,bold:true}, alignment:center, border, fill:{fgColor:{rgb:'C6E0B4'}}};
    const timeHeading = {font:{...font,bold:true}, alignment:center, border};
    const titleStyle = {font:{name:'宋体',sz:14,bold:true,color:{rgb:'000000'}}, alignment:center};
    const section = {font, alignment:center};
    function style(r,c,styleValue) {
      const a = XLSX.utils.encode_cell({r:r-1,c:c-1});
      if (!ws[a]) ws[a] = {t:'s',v:''};
      ws[a].s = styleValue;
    }
    style(1,1,titleStyle);
    for (let c = 1; c <= 8; c++) style(2,c,c === 1 ? timeHeading : heading);
    for (const r of ROWS) for (let c = 1; c <= 8; c++) style(r,c,normal);
    // All merged rest cells need borders for both Excel and print output.
    for (const r of [7,8,9,14,17]) for (let c = 1; c <= 8; c++) style(r,c,normal);
    style(20,1,section);
    for (let r = 21; r <= 21 + Math.max(7, entries.length); r++) {
      for (let c = 1; c <= 3; c++) style(r,c,normal);
    }
    ws['!margins'] = {left:0.25,right:0.25,top:0.35,bottom:0.35,header:0.15,footer:0.15};
    return ws;
  }
  window.buildTeacherSheet = buildTeacherSheet;
})();
