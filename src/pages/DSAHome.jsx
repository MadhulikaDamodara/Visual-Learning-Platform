import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CURRICULUM, LEVELS } from '../data/index';
import { useProgress } from '../hooks/useProgress';

const LEVEL_ORDER = ['beginner','intermediate','advanced','competitive'];

export default function DSAHome() {
  const [activeLevel, setActiveLevel] = useState('all');
  const [search,      setSearch]      = useState('');
  const { countDone, clearAll }       = useProgress();

  const filtered = CURRICULUM.filter(t => {
    const matchLevel = activeLevel === 'all' || t.level === activeLevel;
    const matchSearch = !search || t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.subtopics.some(s => s.title.toLowerCase().includes(search.toLowerCase()));
    return matchLevel && matchSearch;
  });

  const totalTopics = CURRICULUM.length;
  const totalSubs   = CURRICULUM.reduce((s,t) => s + t.subtopics.length, 0);

  return (
    <div style={{minHeight:'100vh',background:'#f5f6fa'}}>
      {/* Header */}
      <div style={{background:'#fff',borderBottom:'1px solid #e5e7eb',padding:'36px 5%'}}>
        <div style={{maxWidth:960,margin:'0 auto'}}>
          <Link to="/" style={{fontSize:12,color:'#6b7280',display:'inline-block',marginBottom:10}}>← Home</Link>
          <h1 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:34,fontWeight:800,marginBottom:8,letterSpacing:'-0.5px'}}>
            🧮 DSA A to Z
          </h1>
          <p style={{fontSize:15,color:'#6b7280',maxWidth:580,marginBottom:22,lineHeight:1.6}}>
            {totalTopics} topics · {totalSubs} subtopics — every concept with interactive simulation, live code execution in C++/Java/Python, complexity analysis, and quizzes.
          </p>

          {/* Search */}
          <div style={{position:'relative',maxWidth:440,marginBottom:6}}>
            <span style={{position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',fontSize:15,color:'#9ca3af'}}>🔍</span>
            <input
              value={search}
              onChange={e=>setSearch(e.target.value)}
              placeholder="Search topics (e.g. 'BFS', 'quicksort', 'knapsack')..."
              style={{
                width:'100%',padding:'11px 16px 11px 36px',
                borderRadius:10,border:'1.5px solid #e5e7eb',
                fontSize:14,outline:'none',fontFamily:'Inter,sans-serif',
              }}
              onFocus={e=>e.target.style.borderColor='#2563eb'}
              onBlur={e=>e.target.style.borderColor='#e5e7eb'}
            />
            {search && <button onClick={()=>setSearch('')} style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',color:'#9ca3af',cursor:'pointer',fontSize:16}}>×</button>}
          </div>
        </div>
      </div>

      <div style={{maxWidth:960,margin:'0 auto',padding:'24px 5%'}}>
        {/* Level filters */}
        <div style={{display:'flex',gap:8,marginBottom:24,flexWrap:'wrap',alignItems:'center'}}>
          <button onClick={()=>setActiveLevel('all')} style={{
            padding:'8px 18px',borderRadius:100,border:'1.5px solid',fontSize:13,fontWeight:600,cursor:'pointer',transition:'all 0.15s',
            borderColor:activeLevel==='all'?'#2563eb':'#e5e7eb',
            background:activeLevel==='all'?'#2563eb':'#fff',
            color:activeLevel==='all'?'#fff':'#6b7280',
          }}>All Levels</button>
          {LEVEL_ORDER.map(lv=>{
            const l=LEVELS[lv];
            return (
              <button key={lv} onClick={()=>setActiveLevel(lv)} style={{
                padding:'8px 18px',borderRadius:100,border:'1.5px solid',fontSize:13,fontWeight:600,cursor:'pointer',transition:'all 0.15s',
                borderColor:activeLevel===lv?l.color:'#e5e7eb',
                background:activeLevel===lv?l.color:'#fff',
                color:activeLevel===lv?'#fff':'#6b7280',
              }}>{l.icon} {l.label}</button>
            );
          })}
          <span style={{marginLeft:'auto',fontSize:12,color:'#9ca3af'}}>{filtered.length} topics</span>
          <button onClick={()=>{if(window.confirm('Clear all progress?'))clearAll();}} style={{fontSize:11,color:'#9ca3af',background:'none',border:'none',cursor:'pointer',textDecoration:'underline'}}>
            Reset progress
          </button>
        </div>

        {/* Grouped by level */}
        {LEVEL_ORDER.map(level => {
          const lv = LEVELS[level];
          if (activeLevel !== 'all' && activeLevel !== level) return null;
          const topics = filtered.filter(t => t.level === level);
          if (!topics.length) return null;

          return (
            <div key={level} style={{marginBottom:36}}>
              {/* Level heading */}
              <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16,paddingBottom:10,borderBottom:`2px solid ${lv.color}22`}}>
                <span style={{fontSize:18}}>{lv.icon}</span>
                <h2 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:20,fontWeight:700,color:lv.color}}>{lv.label}</h2>
                <span style={{fontSize:12,color:'#9ca3af'}}>{topics.length} topics · {topics.reduce((s,t)=>s+t.subtopics.length,0)} subtopics</span>
              </div>

              {/* Topic cards */}
              <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:14}}>
                {topics.map(topic=>{
                  const done  = countDone(topic.id, topic.subtopics);
                  const total = topic.subtopics.length;
                  const pct   = total > 0 ? Math.round((done/total)*100) : 0;

                  return (
                    <Link key={topic.id} to={`/dsa/${topic.id}/${topic.subtopics[0]?.id}`} style={{textDecoration:'none'}}>
                      <div style={{
                        background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',
                        padding:'18px 20px',cursor:'pointer',position:'relative',overflow:'hidden',
                        transition:'all 0.2s',
                      }}
                        onMouseEnter={e=>{e.currentTarget.style.transform='translateY(-2px)';e.currentTarget.style.boxShadow='0 8px 24px rgba(0,0,0,0.08)';e.currentTarget.style.borderColor=topic.color+'66';}}
                        onMouseLeave={e=>{e.currentTarget.style.transform='';e.currentTarget.style.boxShadow='';e.currentTarget.style.borderColor='#e5e7eb';}}
                      >
                        {/* Top color bar */}
                        <div style={{position:'absolute',top:0,left:0,right:0,height:3,background:topic.color}}/>

                        <div style={{display:'flex',gap:12,alignItems:'flex-start'}}>
                          <div style={{width:44,height:44,borderRadius:11,background:topic.light,border:`1px solid ${topic.border}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,flexShrink:0}}>
                            {topic.icon}
                          </div>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{fontWeight:700,fontSize:15,color:'#111827',marginBottom:4}}>{topic.title}</div>
                            <div style={{fontSize:12,color:'#6b7280',lineHeight:1.5,marginBottom:10}}>{topic.description}</div>

                            {/* Subtopic chips */}
                            <div style={{display:'flex',gap:4,flexWrap:'wrap',marginBottom:10}}>
                              {topic.subtopics.slice(0,4).map(s=>(
                                <span key={s.id} style={{fontSize:10,fontWeight:600,background:'#f3f4f6',color:'#6b7280',padding:'2px 7px',borderRadius:100}}>{s.title}</span>
                              ))}
                              {topic.subtopics.length>4 && <span style={{fontSize:10,color:'#9ca3af',padding:'2px 4px'}}>+{topic.subtopics.length-4} more</span>}
                            </div>

                            {/* Progress bar */}
                            <div style={{display:'flex',alignItems:'center',gap:8}}>
                              <div style={{flex:1,height:4,background:'#f3f4f6',borderRadius:2}}>
                                <div style={{height:'100%',background:pct===100?'#16a34a':topic.color,width:`${pct}%`,borderRadius:2,transition:'width 0.4s'}}/>
                              </div>
                              <span style={{fontSize:10,fontWeight:700,color:pct===100?'#16a34a':pct>0?topic.color:'#9ca3af',whiteSpace:'nowrap'}}>
                                {pct===100?'✓ Done':`${done}/${total}`}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div style={{textAlign:'center',padding:'60px 0',color:'#9ca3af'}}>
            <div style={{fontSize:48,marginBottom:12}}>🔍</div>
            <div style={{fontSize:16,marginBottom:6}}>No topics found for "{search}"</div>
            <button onClick={()=>setSearch('')} style={{color:'#2563eb',background:'none',border:'none',cursor:'pointer',fontSize:14,textDecoration:'underline'}}>Clear search</button>
          </div>
        )}
      </div>
    </div>
  );
}
