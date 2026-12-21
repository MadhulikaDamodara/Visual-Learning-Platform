import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { CURRICULUM, LEVELS } from '../data/index';
import CONTENT from '../data/content';
import CodeEditor from '../components/CodeEditor';
import ComplexityTable from '../components/ComplexityTable';
import Quiz from '../components/Quiz';
import SimulationPanel from '../components/SimulationPanel';
import { useProgress } from '../hooks/useProgress';

// Section wrapper with anchor
const Section = ({ id, title, icon, children }) => (
  <div id={id} style={{marginBottom:36,scrollMarginTop:72}}>
    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:14,paddingBottom:10,borderBottom:'2px solid #f3f4f6'}}>
      <span style={{fontSize:20}}>{icon}</span>
      <h2 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:20,fontWeight:700,color:'#111827'}}>{title}</h2>
    </div>
    {children}
  </div>
);

// Table of Contents
const TOC = ({ color }) => {
  const sections = [
    {id:'concept',    label:'📖 Concept'},
    {id:'simulation', label:'🎬 Simulation'},
    {id:'complexity', label:'⏱️ Complexity'},
    {id:'code',       label:'💻 Code & Run'},
    {id:'realworld',  label:'🌍 Real World'},
    {id:'quiz',       label:'🧠 Quiz'},
  ];
  return (
    <div style={{background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',padding:'14px 16px',marginBottom:16,position:'sticky',top:72}}>
      <div style={{fontSize:11,fontWeight:700,color:'#9ca3af',textTransform:'uppercase',letterSpacing:1,marginBottom:10}}>On this page</div>
      {sections.map(s=>(
        <a key={s.id} href={`#${s.id}`} style={{display:'block',padding:'5px 8px',fontSize:12,color:'#6b7280',textDecoration:'none',borderRadius:6,transition:'all 0.15s',marginBottom:2}}
          onMouseEnter={e=>{e.currentTarget.style.background=color+'18';e.currentTarget.style.color=color;}}
          onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='#6b7280';}}
        >{s.label}</a>
      ))}
    </div>
  );
};

// Render markdown-like explanation text
const ExplainBlock = ({ text }) => {
  if (!text) return <p style={{color:'#6b7280',fontSize:14}}>Explanation coming soon.</p>;
  const lines = text.split('\n');
  return (
    <div style={{fontSize:14,color:'#374151',lineHeight:1.8}}>
      {lines.map((line,i) => {
        if (line.startsWith('## '))  return <h3 key={i} style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:18,fontWeight:700,color:'#111827',margin:'16px 0 8px'}}>{line.slice(3)}</h3>;
        if (line.startsWith('### ')) return <h4 key={i} style={{fontSize:15,fontWeight:700,color:'#374151',margin:'12px 0 6px'}}>{line.slice(4)}</h4>;
        if (line.startsWith('**') && line.endsWith('**')) return <strong key={i} style={{display:'block',fontWeight:700,marginBottom:4}}>{line.slice(2,-2)}</strong>;
        if (line.startsWith('- '))  return <li key={i} style={{marginLeft:20,marginBottom:3}}>{line.slice(2)}</li>;
        if (line.startsWith('```') || line === '```') return null;
        if (line.trim() === '') return <br key={i}/>;
        // Inline bold
        const parts = line.split(/\*\*(.*?)\*\*/);
        return (
          <p key={i} style={{marginBottom:6}}>
            {parts.map((p,j) => j%2===1 ? <strong key={j}>{p}</strong> : p)}
          </p>
        );
      })}
    </div>
  );
};

export default function SubtopicPage() {
  const { topicId, subtopicId } = useParams();
  const navigate = useNavigate();
  const { mark, isDone } = useProgress();
  const [marked, setMarked] = useState(false);

  const topic = CURRICULUM.find(t => t.id === topicId);
  const subtopic = topic?.subtopics.find(s => s.id === subtopicId);
  const level = topic ? LEVELS[topic.level] : null;

  // Get content from content DB
  const contentKey = `${topicId}/${subtopicId}`;
  const content = CONTENT[contentKey] || {};

  useEffect(() => {
    setMarked(isDone(topicId, subtopicId));
    window.scrollTo(0,0);
  }, [topicId, subtopicId]);

  if (!topic || !subtopic) return (
    <div style={{padding:60,textAlign:'center'}}>
      <div style={{fontSize:48,marginBottom:12}}>🔍</div>
      <h2 style={{marginBottom:8}}>Topic not found</h2>
      <Link to="/dsa" style={{color:'#2563eb'}}>← Back to DSA</Link>
    </div>
  );

  // Navigation between subtopics
  const allSubs = topic.subtopics;
  const curIdx  = allSubs.findIndex(s => s.id === subtopicId);
  const prev    = allSubs[curIdx - 1];
  const next    = allSubs[curIdx + 1];

  const handleMark = () => {
    mark(topicId, subtopicId);
    setMarked(true);
  };

  return (
    <div style={{minHeight:'100vh',background:'#f5f6fa'}}>
      {/* Header */}
      <div style={{background:'#fff',borderBottom:'1px solid #e5e7eb',padding:'20px 28px'}}>
        <div style={{maxWidth:1080,margin:'0 auto'}}>
          {/* Breadcrumb */}
          <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:10,fontSize:12,color:'#9ca3af'}}>
            <Link to="/dsa" style={{color:'#6b7280',textDecoration:'none'}}>DSA</Link>
            <span>›</span>
            <Link to={`/dsa`} style={{color:'#6b7280',textDecoration:'none'}}>{topic.title}</Link>
            <span>›</span>
            <span style={{color:topic.color,fontWeight:600}}>{subtopic.title}</span>
          </div>
          <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
            <div style={{display:'flex',alignItems:'center',gap:14}}>
              <div style={{width:50,height:50,borderRadius:12,background:topic.light,border:`1px solid ${topic.border}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:24,flexShrink:0}}>{subtopic.icon}</div>
              <div>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:3}}>
                  <span style={{fontSize:11,fontWeight:700,color:level.color,background:level.light,padding:'2px 8px',borderRadius:100}}>{level.icon} {level.label}</span>
                  <span style={{fontSize:11,color:'#9ca3af'}}>•</span>
                  <span style={{fontSize:11,fontWeight:600,color:topic.color,background:topic.light,padding:'2px 8px',borderRadius:100}}>{topic.title}</span>
                </div>
                <h1 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:26,fontWeight:700,color:'#111827',lineHeight:1.1}}>{subtopic.title}</h1>
              </div>
            </div>
            <button onClick={handleMark} style={{
              padding:'9px 18px',borderRadius:10,border:`2px solid ${marked?'#16a34a':'#e5e7eb'}`,
              background:marked?'#f0fdf4':'#fff',color:marked?'#16a34a':'#6b7280',
              fontSize:13,fontWeight:600,cursor:'pointer',transition:'all 0.2s',
              display:'flex',alignItems:'center',gap:6,whiteSpace:'nowrap',
            }}>
              {marked?'✅ Completed':'☐ Mark complete'}
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{maxWidth:1080,margin:'0 auto',padding:'24px 28px',display:'grid',gridTemplateColumns:'1fr 200px',gap:28,alignItems:'start'}}>
        {/* Main */}
        <div>
          {/* Concept */}
          <Section id="concept" title="Concept" icon="📖">
            <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:'22px 24px',marginBottom:14}}>
              <ExplainBlock text={content.explanation}/>
            </div>
            {content.keyPoints?.length > 0 && (
              <div style={{background:topic.light,border:`1px solid ${topic.border}`,borderRadius:12,padding:'14px 18px'}}>
                <div style={{fontWeight:700,fontSize:13,color:topic.color,marginBottom:8}}>🔑 Key Points</div>
                <ul style={{paddingLeft:18}}>
                  {content.keyPoints.map((pt,i)=>(
                    <li key={i} style={{fontSize:13,color:'#374151',lineHeight:1.9}}>{pt}</li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          {/* Simulation */}
          <Section id="simulation" title="Interactive Simulation" icon="🎬">
            <SimulationPanel topicId={topicId} subtopicId={subtopicId} color={topic.color} light={topic.light}/>
          </Section>

          {/* Complexity */}
          <Section id="complexity" title="Time & Space Complexity" icon="⏱️">
            {content.complexity?.length > 0
              ? <ComplexityTable rows={content.complexity}/>
              : <div style={{padding:20,background:'#f9fafb',borderRadius:12,fontSize:13,color:'#6b7280',textAlign:'center'}}>Complexity table coming soon.</div>
            }
          </Section>

          {/* Code */}
          <Section id="code" title="Code + Live Execution" icon="💻">
            <div style={{background:'#f0f9ff',border:'1px solid #bfdbfe',borderRadius:10,padding:'10px 14px',fontSize:13,color:'#1e40af',marginBottom:12}}>
              <strong>✏️ Editable & Runnable:</strong> Modify the code, add custom input with 📥 Input, then ▶ Run. Powered by Piston API — free, no sign-up.
            </div>
            {content.codes
              ? <CodeEditor codes={content.codes}/>
              : <div style={{padding:24,background:'#1a1a2e',borderRadius:14,color:'#9ca3af',fontSize:13,textAlign:'center'}}>Code examples coming soon for this subtopic.</div>
            }
          </Section>

          {/* Real World */}
          {content.realWorld?.length > 0 && (
            <Section id="realworld" title="Real-World Applications" icon="🌍">
              <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:10}}>
                {content.realWorld.map((use,i)=>(
                  <div key={i} style={{background:'#fff',border:'1px solid #e5e7eb',borderRadius:12,padding:'12px 16px',display:'flex',alignItems:'flex-start',gap:10}}>
                    <span style={{fontSize:18,flexShrink:0}}>
                      {['🗺️','📱','🏦','🎮','⚙️','🌐','🔒','📊'][i%8]}
                    </span>
                    <span style={{fontSize:13,color:'#374151',lineHeight:1.5}}>{use}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Quiz */}
          <Section id="quiz" title="Test Your Knowledge" icon="🧠">
            <Quiz questions={content.quiz}/>
          </Section>

          {/* Prev / Next navigation */}
          <div style={{display:'flex',justifyContent:'space-between',gap:12,marginTop:8,flexWrap:'wrap'}}>
            {prev ? (
              <Link to={`/dsa/${topicId}/${prev.id}`} style={{
                flex:1,minWidth:180,padding:'14px 18px',background:'#fff',
                border:'1px solid #e5e7eb',borderRadius:12,textDecoration:'none',
              }}
                onMouseEnter={e=>e.currentTarget.style.borderColor=topic.color}
                onMouseLeave={e=>e.currentTarget.style.borderColor='#e5e7eb'}
              >
                <div style={{fontSize:11,color:'#9ca3af',marginBottom:2}}>← Previous</div>
                <div style={{fontSize:14,fontWeight:600,color:'#374151'}}>{prev.icon} {prev.title}</div>
              </Link>
            ) : <div/>}
            {next ? (
              <Link to={`/dsa/${topicId}/${next.id}`} style={{
                flex:1,minWidth:180,padding:'14px 18px',background:topic.light,
                border:`1px solid ${topic.border}`,borderRadius:12,textDecoration:'none',textAlign:'right',
              }}
                onMouseEnter={e=>e.currentTarget.style.borderColor=topic.color}
                onMouseLeave={e=>e.currentTarget.style.borderColor=topic.border}
              >
                <div style={{fontSize:11,color:topic.color,marginBottom:2}}>Next →</div>
                <div style={{fontSize:14,fontWeight:600,color:topic.color}}>{next.icon} {next.title}</div>
              </Link>
            ) : <div/>}
          </div>
        </div>

        {/* TOC sidebar */}
        <div>
          <TOC color={topic.color}/>
          {/* Topic subtopics mini-list */}
          <div style={{background:'#fff',borderRadius:12,border:'1px solid #e5e7eb',padding:'12px 14px'}}>
            <div style={{fontSize:11,fontWeight:700,color:'#9ca3af',textTransform:'uppercase',letterSpacing:1,marginBottom:8}}>{topic.title}</div>
            {topic.subtopics.map(s=>(
              <Link key={s.id} to={`/dsa/${topicId}/${s.id}`} style={{
                display:'flex',alignItems:'center',gap:6,
                padding:'5px 6px',fontSize:12,textDecoration:'none',borderRadius:6,
                color:s.id===subtopicId?topic.color:'#6b7280',
                background:s.id===subtopicId?topic.light:'transparent',
                fontWeight:s.id===subtopicId?600:400,
                marginBottom:2,
              }}>
                <span>{s.icon}</span>
                <span style={{flex:1,lineHeight:1.3}}>{s.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
