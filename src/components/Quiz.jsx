import React, { useState } from 'react';

export default function Quiz({ questions }) {
  const [idx,      setIdx]      = useState(0);
  const [selected, setSelected] = useState(null);
  const [score,    setScore]    = useState(0);
  const [done,     setDone]     = useState(false);

  if (!questions?.length) return (
    <div style={{padding:24,background:'#f9fafb',borderRadius:12,fontSize:14,color:'#6b7280',textAlign:'center'}}>
      No quiz questions available for this topic yet.
    </div>
  );

  const q = questions[idx];

  const answer = (i) => {
    if (selected !== null) return;
    setSelected(i);
    if (i === q.ans) setScore(s => s+1);
  };

  const next = () => {
    if (idx+1 >= questions.length) { setDone(true); return; }
    setIdx(i=>i+1); setSelected(null);
  };

  const restart = () => { setIdx(0); setSelected(null); setScore(0); setDone(false); };

  if (done) {
    const pct = Math.round((score/questions.length)*100);
    return (
      <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:32,textAlign:'center'}}>
        <div style={{fontSize:56,marginBottom:12}}>{pct===100?'🏆':pct>=60?'👍':'📚'}</div>
        <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:32,fontWeight:700,color:'#111827',marginBottom:4}}>
          {score}/{questions.length}
        </div>
        <div style={{fontSize:14,color:'#6b7280',marginBottom:8}}>
          {pct}% correct
        </div>
        <div style={{
          display:'inline-block',padding:'8px 20px',borderRadius:100,
          background: pct===100?'#f0fdf4':pct>=60?'#eff6ff':'#fef2f2',
          color: pct===100?'#16a34a':pct>=60?'#2563eb':'#dc2626',
          fontSize:14,fontWeight:600,marginBottom:24,
        }}>
          {pct===100?'Perfect! You mastered this topic.':pct>=60?'Good work! Review the incorrect ones.':'Keep studying — re-read the concept section.'}
        </div>
        <br/>
        <button onClick={restart} style={{
          background:'#2563eb',color:'#fff',border:'none',
          borderRadius:10,padding:'11px 28px',fontSize:14,fontWeight:600,cursor:'pointer',
        }}>Try Again</button>
      </div>
    );
  }

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:'22px 24px'}}>
      {/* Progress */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
        <span style={{fontSize:12,color:'#6b7280',fontWeight:600}}>Question {idx+1} of {questions.length}</span>
        <div style={{display:'flex',gap:4}}>
          {questions.map((_,i)=>(
            <div key={i} style={{
              width:28,height:4,borderRadius:2,
              background: i<idx?'#16a34a':i===idx?'#2563eb':'#e5e7eb',
              transition:'background 0.3s',
            }}/>
          ))}
        </div>
        <span style={{fontSize:12,color:'#6b7280'}}>Score: {score}</span>
      </div>

      {/* Question */}
      <div style={{fontSize:15,fontWeight:600,color:'#111827',marginBottom:18,lineHeight:1.5}}>{q.q}</div>

      {/* Options */}
      <div style={{display:'flex',flexDirection:'column',gap:8,marginBottom:14}}>
        {q.opts.map((opt,i)=>{
          let bg='#f9fafb', border='#e5e7eb', color='#374151', fw=400;
          if (selected!==null) {
            if (i===q.ans)          { bg='#f0fdf4'; border='#16a34a'; color='#166534'; fw=600; }
            else if (i===selected)  { bg='#fef2f2'; border='#dc2626'; color='#991b1b'; fw=600; }
          }
          return (
            <button key={i} onClick={()=>answer(i)} style={{
              padding:'12px 16px',borderRadius:10,
              border:`2px solid ${border}`,background:bg,
              color,fontSize:14,fontWeight:fw,textAlign:'left',
              cursor:selected!==null?'default':'pointer',
              transition:'all 0.18s',
            }}
              onMouseEnter={e=>{ if(selected===null) e.currentTarget.style.borderColor='#2563eb'; }}
              onMouseLeave={e=>{ if(selected===null) e.currentTarget.style.borderColor='#e5e7eb'; }}
            >
              <span style={{
                display:'inline-flex',width:22,height:22,alignItems:'center',justifyContent:'center',
                borderRadius:'50%',
                background: selected!==null&&i===q.ans?'#16a34a':selected===i&&i!==q.ans?'#dc2626':'#e5e7eb',
                color: selected!==null&&(i===q.ans||i===selected)?'#fff':'#6b7280',
                fontSize:11,fontWeight:700,marginRight:10,flexShrink:0,
              }}>{String.fromCharCode(65+i)}</span>
              {opt}
            </button>
          );
        })}
      </div>

      {/* Explanation */}
      {selected!==null && (
        <div style={{
          background:'#f0f9ff',border:'1px solid #bfdbfe',borderRadius:10,
          padding:'12px 16px',marginBottom:16,fontSize:13,color:'#1e40af',lineHeight:1.6,
        }}>
          <strong>💡 Explanation:</strong> {q.exp}
        </div>
      )}

      {selected!==null && (
        <button onClick={next} style={{
          background:'#2563eb',color:'#fff',border:'none',
          borderRadius:10,padding:'10px 22px',fontSize:14,fontWeight:600,cursor:'pointer',
        }}>
          {idx+1>=questions.length?'See Results →':'Next →'}
        </button>
      )}
    </div>
  );
}
