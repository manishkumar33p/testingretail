export function parseCSV(text) {
  const rows=[]; let row=[], value='', quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i], next=text[i+1];
    if(ch==='"' && quoted && next==='"'){value+='"';i++;}
    else if(ch==='"'){quoted=!quoted;}
    else if(ch===',' && !quoted){row.push(value.trim());value='';}
    else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&next==='\n')i++;row.push(value.trim());if(row.some(v=>v!==''))rows.push(row);row=[];value='';}
    else value+=ch;
  }
  row.push(value.trim());if(row.some(v=>v!==''))rows.push(row);
  if(!rows.length)return [];
  const headers=rows.shift().map(h=>h.replace(/^\uFEFF/,'').trim().toLowerCase().replace(/[\s/_-]+/g,''));
  return rows.map(values=>Object.fromEntries(headers.map((h,i)=>[h,values[i]??''])));
}
export function downloadCSV(filename, rows, columns) {
  const quote=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  const csv=[columns.map(c=>quote(c.label)).join(','),...rows.map(r=>columns.map(c=>quote(r[c.key])).join(','))].join('\r\n');
  const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
export function readCSVFile(file,onRows,onError){
  const reader=new FileReader();reader.onload=()=>{try{const rows=parseCSV(String(reader.result||''));if(!rows.length)throw new Error('CSV file is empty or has no data rows.');onRows(rows);}catch(e){onError(e.message);}};reader.onerror=()=>onError('Could not read the selected file.');reader.readAsText(file,'UTF-8');
}
