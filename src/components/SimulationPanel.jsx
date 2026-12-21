import React, { useState, useRef, useEffect } from 'react';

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

// ── Queue Simulation ──────────────────────────────────────────
function QueueSim({ color, light }) {
  const [q,     setQ]    = useState([5,12,8]);
  const [input, setInput] = useState('');
  const [msg,   setMsg]  = useState('Enqueue at Rear, Dequeue from Front.');
  const [hl,    setHl]   = useState(null);

  const flash=(m,h=null)=>{setMsg(m);setHl(h);setTimeout(()=>setHl(null),900);};
  const enqueue=()=>{
    if(!input.trim()) return setMsg('⚠️ Enter a value.');
    const v=isNaN(input)?input:parseInt(input);
    setQ(p=>[...p,v]); flash(`✅ Enqueued "${v}" at Rear. FIFO.`,'rear');
    setInput('');
  };
  const dequeue=()=>{
    if(!q.length) return setMsg('⚠️ Queue Underflow!');
    const v=q[0]; setQ(q.slice(1)); flash(`🗑️ Dequeued "${v}" from Front.`);
  };
  const peek=()=>{
    if(!q.length) return setMsg('⚠️ Queue empty.'); setHl('front');
    setMsg(`👁️ Front = "${q[0]}". Queue unchanged.`); setTimeout(()=>setHl(null),1200);
  };

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:8,marginBottom:10}}>
        <Input value={input} onChange={setInput} placeholder="Value" onEnter={enqueue} color={color}/>
        <Btn bg={color} onClick={enqueue}>Enqueue</Btn>
      </div>
      <div style={{display:'flex',gap:8,marginBottom:14}}>
        <Btn bg="#dc2626" onClick={dequeue} disabled={!q.length}>Dequeue</Btn>
        <Btn bg="#d97706" onClick={peek} disabled={!q.length}>Peek</Btn>
        <Btn bg="#6b7280" onClick={()=>{setQ([]);setMsg('Queue cleared.');}}>Reset</Btn>
      </div>
      <Msg msg={msg} color={color} light={light}/>
      <div style={{overflowX:'auto',marginTop:18}}>
        {!q.length ? <Empty label="Queue empty — enqueue values!"/> : (
          <div style={{display:'flex',alignItems:'center',gap:4,minWidth:'max-content',padding:'12px 0'}}>
            <span style={{fontSize:10,fontWeight:700,color:'#dc2626',marginRight:4}}>← DEQUEUE</span>
            {q.map((v,i)=>{
              const isFront=i===0, isRear=i===q.length-1;
              const isH=(hl==='front'&&isFront)||(hl==='rear'&&isRear);
              return (
                <React.Fragment key={i}>
                  <div style={{
                    minWidth:60,padding:'12px 10px',borderRadius:10,textAlign:'center',
                    border:`2px solid ${isH?'#d97706':isFront?'#dc2626':isRear?color:'#e5e7eb'}`,
                    background:isH?'#fffbeb':isFront?'#fef2f2':isRear?light:'#fff',
                    transition:'all 0.25s',
                  }}>
                    <div style={{fontSize:16,fontWeight:700,color:isFront?'#dc2626':isRear?color:'#374151'}}>{v}</div>
                    <div style={{fontSize:9,fontWeight:700,color:isFront?'#dc2626':isRear?color:'#9ca3af',marginTop:2}}>
                      {isFront&&isRear?'F/R':isFront?'FRONT':isRear?'REAR':`[${i}]`}
                    </div>
                  </div>
                  {i<q.length-1&&<span style={{color:'#9ca3af',fontSize:16}}>→</span>}
                </React.Fragment>
              );
            })}
            <span style={{fontSize:10,fontWeight:700,color,marginLeft:4}}>ENQUEUE →</span>
          </div>
        )}
      </div>
      <div style={{marginTop:10,fontSize:12,color:'#6b7280',display:'flex',gap:14}}>
        <span>Size: <b>{q.length}</b></span>
        <span>Front: <b>{q.length?q[0]:'None'}</b></span>
        <span>Rear: <b>{q.length?q[q.length-1]:'None'}</b></span>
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

// ── Sorting Simulation ────────────────────────────────────────
function SortingSim({ color, light }) {
  const [arr,   setArr]   = useState(()=>Array.from({length:14},()=>Math.floor(Math.random()*85)+10));
  const [colors,setColors]= useState({});
  const [algo,  setAlgo]  = useState('bubble');
  const [step,  setStep]  = useState('Choose algorithm and press ▶ Sort.');
  const [running,setRunning]=useState(false);
  const [speed, setSpeed] = useState(200);
  const stopRef = useRef(false);

  const newArr=()=>{stopRef.current=true;setRunning(false);setColors({});setArr(Array.from({length:14},()=>Math.floor(Math.random()*85)+10));setStep('New array ready.');};
  const delay=ms=>new Promise(r=>setTimeout(r,ms));

  async function sort(){
    stopRef.current=false; setRunning(true); setColors({});
    const a=[...arr];
    const upd=async(na,cm,msg)=>{if(stopRef.current)return;setArr([...na]);setColors(cm);setStep(msg);await delay(speed);};
    if(algo==='bubble'){for(let i=0;i<a.length-1;i++){for(let j=0;j<a.length-i-1;j++){if(stopRef.current)return setRunning(false);await upd(a,{[j]:'c',[j+1]:'c'},`Comparing [${j}]=${a[j]} & [${j+1}]=${a[j+1]}`);if(a[j]>a[j+1]){[a[j],a[j+1]]=[a[j+1],a[j]];await upd(a,{[j]:'s',[j+1]:'s'},`Swapped! ${a[j+1]}>${a[j]}`);}}}
    }else if(algo==='selection'){for(let i=0;i<a.length-1;i++){let m=i;for(let j=i+1;j<a.length;j++){if(stopRef.current)return setRunning(false);await upd(a,{[m]:'p',[j]:'c'},`Finding min in unsorted. Current min=${a[m]}@[${m}]`);if(a[j]<a[m])m=j;}[a[i],a[m]]=[a[m],a[i]];await upd(a,{[i]:'sorted'},`Placed min ${a[i]} at index ${i}.`);}
    }else if(algo==='insertion'){for(let i=1;i<a.length;i++){let key=a[i],j=i-1;await upd(a,{[i]:'p'},`Inserting ${key} into sorted part.`);while(j>=0&&a[j]>key){if(stopRef.current)return setRunning(false);a[j+1]=a[j];await upd(a,{[j]:'c',[j+1]:'s'},`Shifting ${a[j+1]} right.`);j--;}a[j+1]=key;await upd(a,{[j+1]:'sorted'},`${key} placed at index ${j+1}.`);}
    }else if(algo==='merge'){
      const ms=async(a,l,r)=>{if(l>=r||stopRef.current)return;const m=(l+r)>>1;await ms(a,l,m);await ms(a,m+1,r);const L=a.slice(l,m+1),R=a.slice(m+1,r+1);let i=0,j=0,k=l;while(i<L.length&&j<R.length){if(stopRef.current)return;await upd(a,{[l+i]:'c',[m+1+j]:'c'},`Merging: ${L[i]} vs ${R[j]}`);a[k++]=L[i]<=R[j]?L[i++]:R[j++];await upd(a,{},'Placed element.');}while(i<L.length){a[k++]=L[i++];await upd(a,{},'Copying left.');}while(j<R.length){a[k++]=R[j++];await upd(a,{},'Copying right.');}};
      await ms(a,0,a.length-1);
    }else{
      const qs=async(a,l,r)=>{if(l>=r||stopRef.current)return;const p=a[r];await upd(a,{[r]:'p'},`Pivot=${p}`);let i=l-1;for(let j=l;j<r;j++){if(stopRef.current)return;await upd(a,{[j]:'c',[r]:'p'},`${a[j]} vs pivot ${p}`);if(a[j]<=p){i++;[a[i],a[j]]=[a[j],a[i]];await upd(a,{[i]:'s',[j]:'s',[r]:'p'},'Swapped.');}}[a[i+1],a[r]]=[a[r],a[i+1]];await upd(a,{[i+1]:'sorted'},`Pivot ${p} final at ${i+1}.`);await qs(a,l,i);await qs(a,i+2,r);};
      await qs(a,0,a.length-1);
    }
    if(!stopRef.current){setColors(Object.fromEntries(a.map((_,i)=>[i,'sorted'])));setStep('✅ Fully sorted!');}
    setRunning(false);
  }

  const bc=(i)=>{const t=colors[i];if(t==='sorted')return'#16a34a';if(t==='c')return'#d97706';if(t==='s')return'#dc2626';if(t==='p')return'#7c3aed';return color;};
  const max=Math.max(...arr);

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12,alignItems:'center'}}>
        <select value={algo} onChange={e=>{setAlgo(e.target.value);stopRef.current=true;setRunning(false);setColors({});}} style={{padding:'8px 12px',borderRadius:8,border:'1.5px solid #e5e7eb',fontSize:13,outline:'none',cursor:'pointer'}}>
          <option value="bubble">Bubble Sort — O(n²)</option>
          <option value="selection">Selection Sort — O(n²)</option>
          <option value="insertion">Insertion Sort — O(n²)</option>
          <option value="merge">Merge Sort — O(n log n)</option>
          <option value="quick">Quick Sort — O(n log n)</option>
        </select>
        <Btn bg={running?'#dc2626':color} onClick={running?()=>{stopRef.current=true;setRunning(false);}:sort}>{running?'⏹ Stop':'▶ Sort'}</Btn>
        <Btn bg="#6b7280" onClick={newArr}>⚡ New</Btn>
        <div style={{display:'flex',alignItems:'center',gap:6,fontSize:12,color:'#6b7280'}}>
          Speed: <input type="range" min="50" max="600" value={600-speed+50} onChange={e=>setSpeed(600-parseInt(e.target.value)+50)} style={{width:70}}/>
        </div>
      </div>
      <div style={{display:'flex',gap:8,fontSize:11,marginBottom:12,flexWrap:'wrap'}}>
        {[['#bfdbfe','#93c5fd','Unsorted'],['#fde68a','#d97706','Comparing'],['#fca5a5','#dc2626','Swapping'],['#ddd6fe','#7c3aed','Pivot'],['#bbf7d0','#16a34a','Sorted']].map(([bg,b,l])=>(
          <span key={l} style={{display:'flex',alignItems:'center',gap:3}}><span style={{width:10,height:10,background:bg,border:`2px solid ${b}`,borderRadius:2,display:'inline-block'}}/>{l}</span>
        ))}
      </div>
      <div style={{display:'flex',alignItems:'flex-end',gap:3,height:150,justifyContent:'center',marginBottom:10}}>
        {arr.map((v,i)=>(
          <div key={i} style={{flex:1,maxWidth:36,height:`${(v/max)*140}px`,background:bc(i)+'33',border:`2px solid ${bc(i)}`,borderRadius:'4px 4px 0 0',display:'flex',alignItems:'flex-start',justifyContent:'center',paddingTop:2,transition:'all 0.12s'}}>
            <span style={{fontSize:9,fontWeight:700,color:bc(i)}}>{v}</span>
          </div>
        ))}
      </div>
      <Msg msg={step} color={color} light={light}/>
    </div>
  );
}

// ── Searching Simulation ──────────────────────────────────────
function SearchingSim({ color, light }) {
  const [algo,   setAlgo]   = useState('linear');
  const [arr,    setArr]    = useState([5,12,18,23,34,42,56,67,78,90]);
  const [target, setTarget] = useState('');
  const [cell,   setCell]   = useState({});
  const [ptrs,   setPtrs]   = useState({});
  const [msg,    setMsg]    = useState('Enter a target value and press Search.');
  const [running,setRunning]= useState(false);
  const delay=ms=>new Promise(r=>setTimeout(r,ms));

  const reset=(type=algo)=>{setAlgo(type);setArr(type==='binary'?[5,12,18,23,34,42,56,67,78,90]:Array.from({length:10},()=>Math.floor(Math.random()*90)+5));setCell({});setPtrs({});setMsg('Enter target and press Search.');};

  async function runSearch(){
    const t=parseInt(target); if(isNaN(t))return setMsg('⚠️ Enter a number.');
    setRunning(true);setCell({});setPtrs({});let steps=0;
    if(algo==='linear'){
      for(let i=0;i<arr.length;i++){steps++;setCell(p=>({...p,[i]:'active'}));setMsg(`Step ${steps}: Checking [${i}]=${arr[i]}`);await delay(350);if(arr[i]===t){setCell(p=>({...p,[i]:'found'}));setMsg(`✅ Found ${t} at index ${i} in ${steps} steps!`);setRunning(false);return;}setCell(p=>({...p,[i]:'elim'}));}
      setMsg(`❌ ${t} not found after ${steps} steps.`);
    }else{
      let lo=0,hi=arr.length-1;
      while(lo<=hi){steps++;const mid=(lo+hi)>>1;setPtrs({lo,hi,mid});setCell(Object.fromEntries(arr.map((_,i)=>[i,i<lo||i>hi?'elim':i===mid?'mid':'active'])));setMsg(`Step ${steps}: lo=${lo} hi=${hi} mid=${mid} → arr[${mid}]=${arr[mid]}`);await delay(600);
        if(arr[mid]===t){setCell(p=>({...p,[mid]:'found'}));setMsg(`✅ Found ${t} at [${mid}] in ${steps} steps! (vs ${arr.length} for linear)`);setRunning(false);return;}
        else if(arr[mid]<t){setMsg(`${arr[mid]}<${t} → search right`);lo=mid+1;}else{setMsg(`${arr[mid]}>${t} → search left`);hi=mid-1;}await delay(300);}
      setMsg(`❌ ${t} not found in ${steps} steps.`);
    }
    setRunning(false);
  }

  const cs=(i)=>{const s=cell[i];if(s==='found')return{bg:'#f0fdf4',border:'#16a34a',c:'#16a34a'};if(s==='mid')return{bg:'#f5f3ff',border:'#7c3aed',c:'#7c3aed'};if(s==='active')return{bg:'#fffbeb',border:'#d97706',c:'#d97706'};if(s==='elim')return{bg:'#f9fafb',border:'#e5e7eb',c:'#d1d5db'};return{bg:'#eff6ff',border:'#93c5fd',c:'#1e40af'};};

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}}>
        <select value={algo} onChange={e=>reset(e.target.value)} style={{padding:'8px 12px',borderRadius:8,border:'1.5px solid #e5e7eb',fontSize:13,outline:'none'}}>
          <option value="linear">Linear Search — O(n)</option>
          <option value="binary">Binary Search — O(log n)</option>
        </select>
        <Input value={target} onChange={setTarget} placeholder="Target" width={110} onEnter={!running?runSearch:null} color={color}/>
        <Btn bg={color} onClick={runSearch} disabled={running}>{running?'🔍…':'▶ Search'}</Btn>
        <Btn bg="#6b7280" onClick={()=>reset(algo)}>↺ Reset</Btn>
      </div>
      <div style={{display:'flex',gap:5,flexWrap:'wrap',marginBottom:12}}>
        {arr.map((v,i)=>{const c=cs(i);return(
          <div key={i} style={{width:52,minHeight:58,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',borderRadius:9,border:`2px solid ${c.border}`,background:c.bg,position:'relative',transition:'all 0.25s'}}>
            {ptrs.lo===i&&<span style={{position:'absolute',top:-18,fontSize:9,fontWeight:700,color:'#2563eb'}}>lo</span>}
            {ptrs.hi===i&&<span style={{position:'absolute',top:ptrs.lo===i?-28:-18,fontSize:9,fontWeight:700,color:'#dc2626'}}>hi</span>}
            {ptrs.mid===i&&<span style={{position:'absolute',top:(ptrs.lo===i||ptrs.hi===i)?-36:-18,fontSize:9,fontWeight:700,color:'#7c3aed'}}>mid</span>}
            <span style={{fontSize:15,fontWeight:700,color:c.c}}>{v}</span>
            <span style={{fontSize:9,color:'#9ca3af'}}>[{i}]</span>
          </div>
        );})}
      </div>
      <Msg msg={msg} color={color} light={light}/>
    </div>
  );
}

// ── BST Simulation ────────────────────────────────────────────
class N{constructor(v){this.val=v;this.left=null;this.right=null;}}
const tIns=(r,v)=>{if(!r)return new N(v);if(v<r.val)r.left=tIns(r.left,v);else if(v>r.val)r.right=tIns(r.right,v);return r;};
const tDel=(r,v)=>{if(!r)return null;if(v<r.val){r.left=tDel(r.left,v);}else if(v>r.val){r.right=tDel(r.right,v);}else{if(!r.left)return r.right;if(!r.right)return r.left;let m=r.right;while(m.left)m=m.left;r.val=m.val;r.right=tDel(r.right,m.val);}return r;};
const tSrch=(r,v)=>{const p=[];let c=r;while(c){p.push(c.val);if(c.val===v)return{found:true,path:p};else if(v<c.val)c=c.left;else c=c.right;}return{found:false,path:p};};
const clone=(n)=>{if(!n)return null;const c=new N(n.val);c.left=clone(n.left);c.right=clone(n.right);return c;};
const inord=(r,res=[])=>{if(r){inord(r.left,res);res.push(r.val);inord(r.right,res);}return res;};
const preord=(r,res=[])=>{if(r){res.push(r.val);preord(r.left,res);preord(r.right,res);}return res;};
const postord=(r,res=[])=>{if(r){postord(r.left,res);postord(r.right,res);res.push(r.val);}return res;};

function TreeSim({ color, light }) {
  const [root, setRoot] = useState(()=>{let r=null;[50,30,70,20,40,60,80].forEach(v=>r=tIns(r,v));return r;});
  const [input,setInput]= useState('');
  const [msg,  setMsg]  = useState('Insert, delete, search, or run traversals.');
  const [hl,   setHl]   = useState({found:null,path:[]});
  const canvasRef = useRef(null);

  useEffect(()=>{
    const cv=canvasRef.current; if(!cv)return;
    const W=cv.width=cv.offsetWidth||680,H=280; cv.height=H;
    const ctx=cv.getContext('2d'); ctx.clearRect(0,0,W,H);
    const draw=(node,x,y,gap)=>{
      if(!node)return;const r=19;
      if(node.left){ctx.beginPath();ctx.moveTo(x,y+r);ctx.lineTo(x-gap,y+70-r);ctx.strokeStyle='#bfdbfe';ctx.lineWidth=2;ctx.stroke();draw(node.left,x-gap,y+70,gap/1.7);}
      if(node.right){ctx.beginPath();ctx.moveTo(x,y+r);ctx.lineTo(x+gap,y+70-r);ctx.strokeStyle='#bfdbfe';ctx.lineWidth=2;ctx.stroke();draw(node.right,x+gap,y+70,gap/1.7);}
      const isF=hl.found===node.val,inP=hl.path.includes(node.val);
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fillStyle=isF?'#16a34a':inP?'#d97706':color;
      ctx.fill();ctx.strokeStyle=isF?'#15803d':inP?'#b45309':'#1d4ed8';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#fff';ctx.font='bold 12px Inter,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(node.val,x,y);
    };
    if(root)draw(root,W/2,26,W/4.5);
  });

  const v=()=>parseInt(input);
  const doI=()=>{if(isNaN(v()))return setMsg('⚠️ Enter number.');setRoot(clone(tIns(clone(root),v())));setHl({found:v(),path:[]});setMsg(`✅ Inserted ${v()}.`);setInput('');setTimeout(()=>setHl({found:null,path:[]}),1000);};
  const doD=()=>{if(isNaN(v()))return setMsg('⚠️ Enter number.');setRoot(clone(tDel(clone(root),v())));setMsg(`🗑️ Deleted ${v()}.`);setHl({found:null,path:[]});setInput('');};
  const doS=()=>{if(isNaN(v()))return setMsg('⚠️ Enter number.');const{found,path}=tSrch(root,v());setHl({found:found?v():null,path});setMsg(found?`✅ Found ${v()}! Path: ${path.join('→')}`:`❌ ${v()} not found. Checked: ${path.join('→')}`);setInput('');};
  const doT=(t)=>{const r=t==='in'?inord(root,[]):t==='pre'?preord(root,[]):postord(root,[]);setMsg(`${t==='in'?'Inorder':t==='pre'?'Preorder':'Postorder'}: [${r.join(', ')}]`);setHl({found:null,path:r});};

  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:7,flexWrap:'wrap',marginBottom:10}}>
        <Input value={input} onChange={setInput} placeholder="Value" onEnter={doI} color={color}/>
        <Btn bg={color} onClick={doI}>Insert</Btn>
        <Btn bg="#dc2626" onClick={doD}>Delete</Btn>
        <Btn bg="#d97706" onClick={doS}>Search</Btn>
        <Btn bg="#2563eb" onClick={()=>doT('in')} small>Inorder</Btn>
        <Btn bg="#7c3aed" onClick={()=>doT('pre')} small>Preorder</Btn>
        <Btn bg="#0891b2" onClick={()=>doT('post')} small>Postorder</Btn>
        <Btn bg="#6b7280" onClick={()=>{let r=null;[50,30,70,20,40,60,80].forEach(v=>r=tIns(r,v));setRoot(r);setMsg('Reset.');setHl({found:null,path:[]});}}>Reset</Btn>
      </div>
      <Msg msg={msg} color={color} light={light}/>
      <canvas ref={canvasRef} style={{width:'100%',background:'#fafafa',border:'1px solid #f3f4f6',borderRadius:10,marginTop:14}}/>
      <div style={{marginTop:8,fontSize:11,color:'#6b7280',display:'flex',gap:12}}>
        {[[color,'Node'],[' #d97706','Path'],['#16a34a','Found']].map(([c,l],i)=>(
          <span key={i} style={{display:'flex',alignItems:'center',gap:4}}><span style={{width:10,height:10,background:i===0?color:c,borderRadius:'50%',display:'inline-block'}}/>{l}</span>
        ))}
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

// ── Generic placeholder for topics without a dedicated sim ────
function GenericSim({ topicId, subtopicId, color, light }) {
  const ops = {
    'stack/balanced-parentheses': ['Check "{[()]}"','Check "([)]"','Check "(())"','Check "{["'],
    'sorting/bubble-sort':['Step through [64,34,25,12,22]','Visualize passes','Count swaps','Detect sorted'],
    'sorting/merge-sort':['Split [38,27,43,3]','Merge halves','See recursion tree','Count comparisons'],
    'graphs/bfs':['BFS from node 0','Find shortest path','Level order output','Count components'],
    'dp/knapsack':['Weights:[2,3,4] Values:[3,4,5] Cap:5','Fill DP table','Trace back items','Compare greedy vs DP'],
  };
  const key=`${topicId}/${subtopicId}`;
  const opList=ops[key]||['Operation 1','Operation 2','Operation 3','Operation 4'];
  const [msg,setMsg]=useState('Click an operation to explore the concept.');
  return (
    <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:22}}>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:14}}>
        {opList.map((op,i)=>(
          <button key={i} onClick={()=>setMsg(`${op} — Run the code on the right to see this in action! The code editor above executes live using Piston API.`)} style={{padding:'8px 16px',borderRadius:9,border:`1.5px solid ${color}44`,background:light,color,fontSize:13,fontWeight:600,cursor:'pointer'}}>
            {op}
          </button>
        ))}
      </div>
      <Msg msg={msg} color={color} light={light}/>
      <div style={{marginTop:18,padding:24,background:light,borderRadius:12,border:`1px solid ${color}22`,textAlign:'center'}}>
        <div style={{fontSize:36,marginBottom:8}}>💻</div>
        <div style={{fontWeight:700,color,marginBottom:4,fontSize:14}}>Run the code live above!</div>
        <div style={{fontSize:13,color:'#6b7280'}}>Select a language, modify the code, add custom input, and press ▶ Run to execute instantly.</div>
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────
export default function SimulationPanel({ topicId, subtopicId, color, light }) {
  const map = {
    'arrays': ArraySim,
    'stack':  StackSim,
    'queue':  QueueSim,
    'linked-lists': LinkedListSim,
    'sorting': SortingSim,
    'searching-algos': SearchingSim,
    'trees': TreeSim,
    'hashing': HashingSim,
  };
  const Sim = map[topicId];
  if (Sim) return <Sim color={color} light={light}/>;
  return <GenericSim topicId={topicId} subtopicId={subtopicId} color={color} light={light}/>;
}
