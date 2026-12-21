import React from 'react';

const badge = (v) => {
  if (!v) return {};
  if (v.includes('O(1)'))        return { color:'#15803d', bg:'#f0fdf4', border:'#bbf7d0' };
  if (v.includes('O(log'))       return { color:'#0e7490', bg:'#ecfeff', border:'#a5f3fc' };
  if (v.includes('O(n log'))     return { color:'#b45309', bg:'#fffbeb', border:'#fde68a' };
  if (v.includes('O(n)'))        return { color:'#b45309', bg:'#fffbeb', border:'#fde68a' };
  if (/O\(n[²2]/.test(v)||v.includes('O(2'))
                                  return { color:'#b91c1c', bg:'#fef2f2', border:'#fecaca' };
  return { color:'#4b5563', bg:'#f9fafb', border:'#e5e7eb' };
};

export default function ComplexityTable({ rows }) {
  if (!rows?.length) return null;
  return (
    <div style={{overflowX:'auto',borderRadius:12,border:'1px solid #e5e7eb',marginBottom:20}}>
      <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
        <thead>
          <tr style={{background:'#f9fafb'}}>
            {['Operation','Best Case','Average','Worst Case','Space'].map(h=>(
              <th key={h} style={{
                padding:'11px 14px',textAlign:'left',
                fontWeight:700,color:'#374151',
                borderBottom:'2px solid #e5e7eb',whiteSpace:'nowrap',
              }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r,i)=>(
            <tr key={i} style={{borderBottom:i<rows.length-1?'1px solid #f3f4f6':'none'}}>
              <td style={{padding:'10px 14px',fontWeight:600,color:'#1f2937',whiteSpace:'nowrap'}}>{r.op}</td>
              {[r.best,r.avg,r.worst,r.space].map((v,j)=>{
                const s = badge(v);
                return (
                  <td key={j} style={{padding:'10px 14px'}}>
                    <span style={{
                      background:s.bg,color:s.color,border:`1px solid ${s.border}`,
                      padding:'3px 10px',borderRadius:100,
                      fontSize:12,fontWeight:700,
                      fontFamily:'JetBrains Mono,monospace',
                      whiteSpace:'nowrap',
                    }}>{v}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{padding:'8px 14px',background:'#f9fafb',fontSize:11,color:'#4b5563',borderTop:'1px solid #f3f4f6',display:'flex',gap:14,flexWrap:'wrap'}}>
        {[['#f0fdf4','#16a34a','O(1) — Excellent'],['#ecfeff','#0891b2','O(log n) — Great'],['#fffbeb','#d97706','O(n) — Acceptable'],['#fef2f2','#dc2626','O(n²)+ — Avoid for large n']].map(([bg,c,l])=>(
          <span key={l} style={{display:'flex',alignItems:'center',gap:4}}>
            <span style={{width:10,height:10,background:bg,border:`1.5px solid ${c}`,borderRadius:2,display:'inline-block'}}/>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}
