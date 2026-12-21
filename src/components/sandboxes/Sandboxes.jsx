/**
 * Free-play sandboxes from the original prototype.
 * They are NOT step-recorded visualizations: they apply one operation at a time
 * and show the result. They are attached to "Reading" and "Planned" lessons
 * where they are relevant (see SANDBOXES at the bottom), labelled as sandboxes.
 */
import React, { useState } from 'react';
// ── shared helpers ────────────────────────────────────────────
const Btn = ({ children, bg='#2563eb', color='#fff', onClick, disabled=false, small=false }) => (
  <button onClick={onClick} disabled={disabled} style={{
    background:disabled?'#e5e7eb':bg, color:disabled?'#9ca3af':color,
    border:'none', borderRadius:8, padding:small?'7px 13px':'10px 16px',
    fontSize:small?12:13, fontWeight:600, cursor:disabled?'not-allowed':'pointer',
    whiteSpace:'nowrap', transition:'opacity 0.15s',
  }}>{children}</button>
);

const Msg = ({ msg, color='#2563eb', light='#eff6ff' }) => (
  <div style={{
    padding:'9px 14px', background:light,
    borderLeft:`3px solid ${color}`, borderRadius:8,
    fontSize:13, color:'#374151', minHeight:38, lineHeight:1.6,
  }}>{msg}</div>
);

const Input = ({ value, onChange, placeholder, width=100, onEnter, color='#2563eb' }) => (
  <input
    value={value} onChange={e=>onChange(e.target.value)}
    onKeyDown={e=>e.key==='Enter'&&onEnter&&onEnter()}
    placeholder={placeholder}
    style={{
      width, padding:'9px 12px', borderRadius:8,
      border:'1.5px solid #e5e7eb', fontSize:13, outline:'none',
      fontFamily:'Inter,sans-serif',
    }}
    onFocus={e=>e.target.style.borderColor=color}
    onBlur={e=>e.target.style.borderColor='#e5e7eb'}
  />
);

const Empty = ({ label }) => (
  <div style={{textAlign:'center',color:'#9ca3af',padding:'28px 0'}}>
    <div style={{fontSize:32,marginBottom:6}}>📭</div>
    <div style={{fontSize:13}}>{label}</div>
  </div>
);

// ── Array Simulation ──────────────────────────────────────────
function ArraySim({ color, light }) {
  const [arr,  setArr]  = useState([15,8,42,23,5,37,19]);
  const [val,  setVal]  = useState('');
  const [pos,  setPos]  = useState('');
  const [msg,  setMsg]  = useState('Insert, delete, search, or update elements below.');
  const [hl,   setHl]   = useState({ idx:null, type:'normal' });

  const flash = (m, idx=null, type='found') => {
    setMsg(m); setHl({idx,type});
    setTimeout(()=>setHl({idx:null,type:'normal'}),1100);
  };

  const insert = () => {
    const v=parseInt(val), p=parseInt(pos);
    if(isNaN(v)||isNaN(p)||p<0||p>arr.length) return setMsg(`⚠️ Enter valid value and position (0–${arr.length}).`);
    const n=[...arr]; n.splice(p,0,v); setArr(n);
    flash(`✅ Inserted ${v} at index ${p}. Elements after shifted right. O(n)`,p,'insert');
    setVal(''); setPos('');
  };
  const del = () => {
    const p=parseInt(pos);
    if(isNaN(p)||p<0||p>=arr.length) return setMsg(`⚠️ Position must be 0–${arr.length-1}.`);
    const v=arr[p]; const n=[...arr]; n.splice(p,1); setArr(n);
    flash(`🗑️ Deleted ${v} from index ${p}. Elements shifted left. O(n)`);
  };
  const search = () => {
    const v=parseInt(val); if(isNaN(v)) return setMsg('⚠️ Enter a number.');
    const i=arr.indexOf(v);
    i===-1 ? flash(`❌ ${v} not found. Checked all ${arr.length} elements.`,null,'notfound')
            : flash(`✅ Found ${v} at index ${i}!`,i,'found');
  };
  const update = () => {
    const v=parseInt(val), p=parseInt(pos);
    if(isNaN(v)||isNaN(p)||p<0||p>=arr.length) return setMsg(`⚠️ Enter valid value and index (0–${arr.length-1}).`);
    const old=arr[p]; const n=[...arr]; n[p]=v; setArr(n);
    flash(`✅ Updated index ${p}: ${old} → ${v}. Direct access O(1)`,p,'update');
    setVal(''); setPos('');
  };

  const cellBg = (i) => {
    if(hl.idx!==i) return {bg:'#dbeafe',border:'#93c5fd',text:'#1e40af'};
    if(hl.type==='found')   return {bg:'#f0fdf4',border:'#16a34a',text:'#16a34a'};
    if(hl.type==='insert')  return {bg:'#f5f3ff',border:'#7c3aed',text:'#7c3aed'};
    if(hl.type==='update')  return {bg:'#fffbeb',border:'#d97706',text:'#d97706'};
    return {bg:'#dbeafe',border:'#93c5fd',text:'#1e40af'};
  };
  const max=arr.length?Math.max(...arr):1;

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:10}}>
        <Input value={val} onChange={setVal} placeholder="Value" width={90} color={color}/>
        <Input value={pos} onChange={setPos} placeholder="Index" width={80} color={color}/>
        <Btn bg="#16a34a" onClick={insert}>Insert</Btn>
        <Btn bg="#dc2626" onClick={del}>Delete</Btn>
        <Btn bg="#d97706" onClick={search}>Search</Btn>
        <Btn bg="#7c3aed" onClick={update}>Update</Btn>
        <Btn bg="#6b7280" onClick={()=>{setArr([15,8,42,23,5,37,19]);setMsg('Array reset.');setHl({idx:null});}}>Reset</Btn>
      </div>
      <Msg msg={msg} color={color} light={light}/>
      <div style={{overflowX:'auto',marginTop:18}}>
        <div style={{display:'flex',alignItems:'flex-end',gap:5,minWidth:'max-content'}}>
          {arr.map((v,i)=>{
            const c=cellBg(i);
            return (
              <div key={i} style={{textAlign:'center'}}>
                <div style={{width:52,height:`${Math.max(28,(v/max)*110)}px`,background:c.bg,border:`2px solid ${c.border}`,borderRadius:'5px 5px 0 0',display:'flex',alignItems:'flex-start',justifyContent:'center',paddingTop:4,transition:'all 0.3s'}}>
                  <span style={{fontSize:12,fontWeight:700,color:c.text}}>{v}</span>
                </div>
                <div style={{width:52,padding:'4px 0',background:hl.idx===i?c.bg:'#eff6ff',border:`2px solid ${c.border}`,borderTop:'none',fontSize:11,fontWeight:700,color:c.text,transition:'all 0.3s'}}>[{i}]</div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{marginTop:12,fontSize:12,color:'#6b7280',display:'flex',gap:14}}>
        <span>Length: <b>{arr.length}</b></span>
        <span>Min: <b>{arr.length?Math.min(...arr):'-'}</b></span>
        <span>Max: <b>{arr.length?Math.max(...arr):'-'}</b></span>
      </div>
    </div>
  );
}

// ── Stack Simulation ──────────────────────────────────────────
function StackSim({ color, light }) {
  const [stack, setStack] = useState([4,16,17]);
  const [input, setInput] = useState('');
  const [msg,   setMsg]   = useState('Push values, then Pop or Peek.');
  const [hl,    setHl]    = useState(null);

  const flash = (m,i=null) => { setMsg(m); setHl(i); setTimeout(()=>setHl(null),900); };
  const push = () => {
    if(!input.trim()) return setMsg('⚠️ Enter a value.');
    const v=isNaN(input)?input:parseInt(input);
    setStack(p=>[...p,v]);
    flash(`✅ Pushed "${v}" — now the Top. LIFO: last in, first out.`, stack.length);
    setInput('');
  };
  const pop = () => {
    if(!stack.length) return setMsg('⚠️ Stack Underflow! Cannot pop from empty stack.');
    const v=stack[stack.length-1]; setStack(stack.slice(0,-1));
    flash(`🗑️ Popped "${v}". Size now ${stack.length-1}.`);
  };
  const peek = () => {
    if(!stack.length) return setMsg('⚠️ Stack is empty.');
    setHl(stack.length-1);
    setMsg(`👁️ Peek: Top = "${stack[stack.length-1]}". Stack unchanged.`);
    setTimeout(()=>setHl(null),1200);
  };

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:8,marginBottom:10}}>
        <Input value={input} onChange={setInput} placeholder="Value" onEnter={push} color={color}/>
        <Btn bg={color} onClick={push}>Push</Btn>
      </div>
      <div style={{display:'flex',gap:8,marginBottom:14}}>
        <Btn bg="#16a34a" onClick={pop} disabled={!stack.length}>Pop</Btn>
        <Btn bg="#d97706" onClick={peek} disabled={!stack.length}>Peek</Btn>
        <Btn bg="#6b7280" onClick={()=>{setStack([]);setMsg('Stack cleared.');}}>Reset</Btn>
      </div>
      <Msg msg={msg} color={color} light={light}/>
      <div style={{display:'flex',flexDirection:'column',alignItems:'center',marginTop:18,minHeight:160}}>
        {!stack.length ? <Empty label="Stack is empty — push values!"/> : (
          <>
            <div style={{fontSize:11,fontWeight:700,color:'#d97706',marginBottom:8}}>↑ TOP</div>
            <div style={{width:'100%',maxWidth:280}}>
              {[...stack].reverse().map((v,i)=>{
                const ri=stack.length-1-i;
                const isTop=i===0, isPeek=hl===ri;
                return (
                  <div key={ri} style={{
                    border:`2px solid ${isPeek?'#d97706':isTop?color:'#e5e7eb'}`,
                    background:isPeek?'#fffbeb':isTop?light:'#fff',
                    borderRadius:9,padding:'12px 16px',marginBottom:5,
                    display:'flex',justifyContent:'space-between',alignItems:'center',
                    transition:'all 0.25s',
                  }}>
                    <span style={{fontSize:17,fontWeight:700,color:isPeek?'#d97706':isTop?color:'#374151'}}>{v}</span>
                    <div style={{display:'flex',gap:6,alignItems:'center'}}>
                      <span style={{fontSize:10,color:'#9ca3af'}}>index {ri}</span>
                      {isTop&&<span style={{fontSize:10,fontWeight:700,background:isPeek?'#d97706':color,color:'#fff',padding:'2px 8px',borderRadius:100}}>{isPeek?'PEEK':'TOP'}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{fontSize:11,fontWeight:700,color:'#6b7280',marginTop:6}}>↓ BOTTOM</div>
          </>
        )}
      </div>
      <div style={{marginTop:12,fontSize:12,color:'#6b7280',display:'flex',gap:14}}>
        <span>Size: <b>{stack.length}</b></span>
        <span>Top: <b>{stack.length?stack[stack.length-1]:'None'}</b></span>
      </div>
    </div>
  );
}

// ── Linked List Simulation ────────────────────────────────────
function LinkedListSim({ color, light }) {
  const [list, setList] = useState([10,25,37,48]);
  const [val,  setVal]  = useState('');
  const [msg,  setMsg]  = useState('Insert or delete nodes — watch the pointer chain update.');
  const [hl,   setHl]   = useState(null);

  const flash=(m,i=null)=>{setMsg(m);setHl(i);setTimeout(()=>setHl(null),1000);};
  const v=()=>isNaN(val.trim())?val.trim():parseInt(val);
  const iHead=()=>{if(!val.trim())return setMsg('⚠️ Enter value.');setList(p=>[v(),...p]);flash(`✅ Inserted ${v()} at head — O(1).`,0);setVal('');};
  const iTail=()=>{if(!val.trim())return setMsg('⚠️ Enter value.');setList(p=>[...p,v()]);flash(`✅ Inserted ${v()} at tail — O(n).`,list.length);setVal('');};
  const dHead=()=>{if(!list.length)return setMsg('⚠️ List empty.');const old=list[0];setList(list.slice(1));flash(`🗑️ Deleted head "${old}" — O(1).`);};
  const dTail=()=>{if(!list.length)return setMsg('⚠️ List empty.');const old=list[list.length-1];setList(list.slice(0,-1));flash(`🗑️ Deleted tail "${old}" — O(n).`);};
  const srch=()=>{
    if(!val.trim())return setMsg('⚠️ Enter value.');
    const i=list.findIndex(x=>String(x)===String(v()));
    i===-1?flash(`❌ "${v()}" not found. Traversed ${list.length} nodes.`):flash(`✅ Found "${v()}" at node ${i}. Traversed ${i+1} node(s).`,i);
  };

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:7,flexWrap:'wrap',marginBottom:10}}>
        <Input value={val} onChange={setVal} placeholder="Value" color={color}/>
        <Btn bg={color} onClick={iHead}>Insert Head</Btn>
        <Btn bg="#5b21b6" onClick={iTail}>Insert Tail</Btn>
        <Btn bg="#dc2626" onClick={dHead} disabled={!list.length}>Delete Head</Btn>
        <Btn bg="#b91c1c" onClick={dTail} disabled={!list.length}>Delete Tail</Btn>
        <Btn bg="#d97706" onClick={srch}>Search</Btn>
        <Btn bg="#6b7280" onClick={()=>{setList([]);setMsg('List cleared.');}}>Clear</Btn>
      </div>
      <Msg msg={msg} color={color} light={light}/>
      <div style={{overflowX:'auto',marginTop:18,minHeight:80}}>
        {!list.length?<Empty label="Empty linked list"/>:(
          <div style={{display:'flex',alignItems:'center',gap:0,minWidth:'max-content',padding:'8px 0'}}>
            <span style={{fontSize:10,fontWeight:700,color,marginRight:6}}>HEAD→</span>
            {list.map((v,i)=>(
              <React.Fragment key={i}>
                <div style={{display:'flex',border:`2px solid ${hl===i?color:'#e5e7eb'}`,borderRadius:9,overflow:'hidden',transition:'all 0.3s',transform:hl===i?'scale(1.05)':'scale(1)'}}>
                  <div style={{padding:'9px 14px',borderRight:'1px solid #e5e7eb',background:hl===i?light:'#fff',textAlign:'center'}}>
                    <div style={{fontSize:9,color:'#9ca3af',fontWeight:600}}>DATA</div>
                    <div style={{fontSize:15,fontWeight:700,color:hl===i?color:'#111827'}}>{v}</div>
                    <div style={{fontSize:9,color:'#9ca3af'}}>[{i}]</div>
                  </div>
                  <div style={{padding:'9px 10px',background:'#f9fafb',textAlign:'center'}}>
                    <div style={{fontSize:9,color:'#9ca3af',fontWeight:600}}>NEXT</div>
                    <div style={{fontSize:13,fontWeight:700,color:i<list.length-1?color:'#dc2626'}}>{i<list.length-1?'→':'∅'}</div>
                  </div>
                </div>
                {i<list.length-1&&<span style={{fontSize:18,color,padding:'0 2px'}}>→</span>}
              </React.Fragment>
            ))}
            <span style={{fontSize:12,fontWeight:700,color:'#dc2626',marginLeft:6,padding:'7px 10px',border:'2px dashed #fca5a5',borderRadius:7}}>NULL</span>
          </div>
        )}
      </div>
      <div style={{marginTop:10,fontSize:12,color:'#6b7280',display:'flex',gap:14}}>
        <span>Length: <b>{list.length}</b></span>
        <span>Head: <b>{list.length?list[0]:'None'}</b></span>
        <span>Tail: <b>{list.length?list[list.length-1]:'None'}</b></span>
      </div>
    </div>
  );
}

// ── Hashing Simulation ────────────────────────────────────────
function HashingSim({ color, light }) {
  const SIZE=7;
  const hfn=(k)=>((k%SIZE)+SIZE)%SIZE;
  const [table,setTable]=useState(Array.from({length:SIZE},()=>[]));
  const [input,setInput]=useState('');
  const [msg,  setMsg]  =useState('Insert values and see how hash(key)=key%7 maps them to buckets.');
  const [hl,   setHl]   =useState(null);

  const flash=(m,i)=>{setMsg(m);setHl(i);setTimeout(()=>setHl(null),1200);};
  const ins=()=>{
    const v=parseInt(input); if(isNaN(v))return setMsg('⚠️ Enter a number.');
    const idx=hfn(v); const nt=table.map(b=>[...b]);
    if(nt[idx].includes(v))return setMsg(`⚠️ ${v} already in bucket ${idx}.`);
    nt[idx]=[...nt[idx],v]; setTable(nt);
    const col=nt[idx].length>1;
    flash(`✅ hash(${v})=${v}%${SIZE}=${idx}. ${col?`⚡ Collision! Chain length=${nt[idx].length}`:`Inserted at bucket ${idx}.`}`,idx);
    setInput('');
  };
  const srch=()=>{const v=parseInt(input);if(isNaN(v))return setMsg('⚠️ Enter number.');const idx=hfn(v);const found=table[idx].includes(v);flash(found?`✅ Found ${v} in bucket ${idx}. O(1) avg.`:`❌ ${v} not in bucket ${idx}.`,idx);setInput('');};
  const del=()=>{const v=parseInt(input);if(isNaN(v))return setMsg('⚠️ Enter number.');const idx=hfn(v);if(!table[idx].includes(v))return setMsg(`❌ ${v} not found.`);const nt=table.map(b=>[...b]);nt[idx]=nt[idx].filter(x=>x!==v);setTable(nt);flash(`🗑️ Deleted ${v} from bucket ${idx}.`,idx);setInput('');};

  const total=table.reduce((s,b)=>s+b.length,0);
  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:7,flexWrap:'wrap',marginBottom:10}}>
        <Input value={input} onChange={setInput} placeholder="Number" onEnter={ins} color={color}/>
        <Btn bg={color} onClick={ins}>Insert</Btn>
        <Btn bg="#d97706" onClick={srch}>Search</Btn>
        <Btn bg="#dc2626" onClick={del}>Delete</Btn>
        <Btn bg="#6b7280" onClick={()=>{setTable(Array.from({length:SIZE},()=>[]));setMsg('Table cleared.');}}>Clear</Btn>
      </div>
      <div style={{background:'#f0f9ff',border:'1px solid #bfdbfe',borderRadius:8,padding:'7px 12px',fontSize:12,color:'#1e40af',marginBottom:12,fontFamily:'JetBrains Mono,monospace'}}>
        Hash function: h(key) = key % {SIZE}
      </div>
      <Msg msg={msg} color={color} light={light}/>
      <div style={{display:'flex',flexDirection:'column',gap:7,marginTop:14}}>
        {table.map((bucket,i)=>(
          <div key={i} style={{display:'flex',alignItems:'center',gap:8,transition:'all 0.3s'}}>
            <div style={{width:36,height:36,borderRadius:8,background:hl===i?color:light,color:hl===i?'#fff':color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,fontWeight:700,border:`2px solid ${hl===i?color:'#e5e7eb'}`,flexShrink:0,transition:'all 0.3s'}}>{i}</div>
            <div style={{minWidth:48,height:36,borderRadius:8,border:`2px solid ${hl===i?color:'#e5e7eb'}`,background:hl===i?light:'#f9fafb',display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,color:'#9ca3af',fontStyle:bucket.length?'normal':'italic'}}>{bucket.length===0?'empty':''}</div>
            {bucket.map((v,j)=>(
              <React.Fragment key={j}>
                <span style={{color,fontSize:16}}>→</span>
                <div style={{minWidth:48,height:36,borderRadius:8,border:`2px solid ${j>0?'#f59e0b':color}`,background:j>0?'#fffbeb':light,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',transition:'all 0.3s'}}>
                  <span style={{fontSize:13,fontWeight:700,color:j>0?'#d97706':color}}>{v}</span>
                  {j>0&&<span style={{fontSize:8,color:'#d97706',fontWeight:700}}>COL</span>}
                </div>
              </React.Fragment>
            ))}
            {bucket.length>1&&<><span style={{color:'#9ca3af',fontSize:14}}>→</span><span style={{fontSize:11,fontWeight:700,color:'#dc2626'}}>NULL</span></>}
          </div>
        ))}
      </div>
      <div style={{marginTop:12,fontSize:12,color:'#6b7280',display:'flex',gap:14}}>
        <span>Items: <b>{total}</b></span>
        <span>Buckets: <b>{SIZE}</b></span>
        <span>Load Factor: <b>{(total/SIZE).toFixed(2)}</b></span>
        <span>Collisions: <b style={{color:table.filter(b=>b.length>1).length>0?'#dc2626':'#16a34a'}}>{table.filter(b=>b.length>1).length}</b></span>
      </div>
    </div>
  );
}


export const SANDBOXES = {
  'arrays/introduction': ArraySim,
  'arrays/traversal': ArraySim,
  'arrays/insertion': ArraySim,
  'arrays/deletion': ArraySim,
  'arrays/searching': ArraySim,
  'stack/applications': StackSim,
  'stack/infix-postfix-prefix': StackSim,
  'linked-lists/insertion': LinkedListSim,
  'linked-lists/deletion': LinkedListSim,
  'hashing/hash-tables': HashingSim,
  'hashing/collision-handling': HashingSim,
  'hashing/hash-maps': HashingSim,
  'hashing/hash-sets': HashingSim,
};
