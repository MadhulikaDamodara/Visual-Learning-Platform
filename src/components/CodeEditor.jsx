import React, { useState } from 'react';
import { useCodeRunner } from '../hooks/useCodeRunner';

const LANGS = [
  { id:'cpp',    label:'C++',    icon:'⚡' },
  { id:'java',   label:'Java',   icon:'☕' },
  { id:'python', label:'Python', icon:'🐍' },
];

export default function CodeEditor({ codes }) {
  const [lang, setLang]       = useState('cpp');
  const [code, setCode]       = useState(codes?.cpp || '// No code available');
  const [stdin, setStdin]     = useState('');
  const [showIn, setShowIn]   = useState(false);
  const { output, error, running, run } = useCodeRunner();

  const switchLang = (l) => { setLang(l); setCode(codes?.[l] || `// No ${l} code yet`); };

  const handleTab = (e) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const s = e.target.selectionStart, end = e.target.selectionEnd;
    const next = code.substring(0,s) + '    ' + code.substring(end);
    setCode(next);
    setTimeout(() => { e.target.selectionStart = e.target.selectionEnd = s + 4; }, 0);
  };

  return (
    <div style={{borderRadius:14,overflow:'hidden',border:'1px solid #374151',marginBottom:20}}>
      {/* Toolbar */}
      <div style={{
        background:'#1e1e2e',padding:'10px 14px',
        display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',
      }}>
        {/* Language switcher */}
        <div style={{display:'flex',gap:4}}>
          {LANGS.map(l => (
            <button key={l.id} onClick={() => switchLang(l.id)} style={{
              padding:'5px 12px', borderRadius:6, border:'none',
              background: lang===l.id ? '#2563eb' : '#2d2d3f',
              color: lang===l.id ? '#fff' : '#9ca3af',
              fontSize:12, fontWeight:600, cursor:'pointer', transition:'all 0.15s',
            }}>
              {l.icon} {l.label}
            </button>
          ))}
        </div>
        {/* Actions */}
        <div style={{display:'flex',gap:6,alignItems:'center'}}>
          <button onClick={()=>setCode(codes?.[lang]||'')} style={{
            padding:'5px 10px',borderRadius:6,border:'1px solid #374151',
            background:'transparent',color:'#9ca3af',fontSize:11,cursor:'pointer',
          }}>↺ Reset</button>
          <button onClick={()=>setShowIn(s=>!s)} style={{
            padding:'5px 10px',borderRadius:6,border:`1px solid ${showIn?'#4b5563':'#374151'}`,
            background: showIn?'#374151':'transparent',color:'#9ca3af',fontSize:11,cursor:'pointer',
          }}>📥 Input</button>
          <button onClick={()=>run(code,lang,stdin)} disabled={running} style={{
            padding:'6px 16px',borderRadius:6,border:'none',
            background: running?'#374151':'#16a34a',
            color:'#fff',fontSize:12,fontWeight:700,cursor:running?'not-allowed':'pointer',
            display:'flex',alignItems:'center',gap:6,
          }}>
            {running
              ? <><span style={{width:10,height:10,border:'2px solid #fff',borderTopColor:'transparent',borderRadius:'50%',display:'inline-block',animation:'spin 0.7s linear infinite'}}/>Running...</>
              : '▶ Run'}
          </button>
        </div>
      </div>

      {/* Code area */}
      <div style={{position:'relative',background:'#1a1a2e'}}>
        {/* Line numbers */}
        <div style={{
          position:'absolute',top:0,left:0,bottom:0,width:40,
          background:'#12122a',padding:'14px 0',
          display:'flex',flexDirection:'column',
          fontSize:12,color:'#4b5563',fontFamily:'JetBrains Mono,monospace',
          lineHeight:'1.7',userSelect:'none',overflow:'hidden',
          textAlign:'right',paddingRight:8,
        }}>
          {code.split('\n').map((_,i) => <span key={i}>{i+1}</span>)}
        </div>
        <textarea
          value={code}
          onChange={e=>setCode(e.target.value)}
          onKeyDown={handleTab}
          spellCheck={false}
          style={{
            width:'100%',minHeight:320,padding:'14px 14px 14px 52px',
            background:'transparent',color:'#e2e8f0',
            border:'none',outline:'none',resize:'vertical',
            fontFamily:'JetBrains Mono,monospace',fontSize:13,lineHeight:1.7,
            tabSize:4,
          }}
        />
      </div>

      {/* Stdin */}
      {showIn && (
        <div style={{background:'#0f172a',padding:'10px 14px',borderTop:'1px solid #374151'}}>
          <div style={{fontSize:11,fontWeight:700,color:'#6b7280',marginBottom:6,textTransform:'uppercase',letterSpacing:0.5}}>
            Custom Input (stdin)
          </div>
          <textarea
            value={stdin}
            onChange={e=>setStdin(e.target.value)}
            placeholder="Enter custom input here..."
            rows={3}
            style={{
              width:'100%',background:'#1e293b',color:'#cbd5e1',
              border:'1px solid #334155',borderRadius:6,padding:'8px 10px',
              fontFamily:'JetBrains Mono,monospace',fontSize:12,outline:'none',resize:'vertical',
            }}
          />
        </div>
      )}

      {/* Output */}
      {(output||error||running) && (
        <div style={{background:'#0a0a1a',borderTop:'1px solid #374151'}}>
          <div style={{
            padding:'8px 14px',background:'#111827',
            fontSize:11,fontWeight:700,
            color:error?'#f87171':'#4ade80',
            display:'flex',justifyContent:'space-between',
          }}>
            <span>{error?'❌  Error':'✅  Output'}</span>
            <span style={{color:'#4b5563'}}>{lang.toUpperCase()}</span>
          </div>
          <pre style={{
            padding:'12px 16px',margin:0,
            fontFamily:'JetBrains Mono,monospace',fontSize:13,lineHeight:1.7,
            color:error?'#f87171':'#86efac',
            whiteSpace:'pre-wrap',wordBreak:'break-word',
            maxHeight:240,overflow:'auto',
          }}>
            {running ? '⏳ Executing…' : (error||output)}
          </pre>
        </div>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
