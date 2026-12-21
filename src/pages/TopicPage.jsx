import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { CURRICULUM, LEVELS } from '../data/index';
import { useProgress } from '../hooks/useProgress';

export default function TopicPage() {
  const { topicId }         = useParams();
  const topic               = CURRICULUM.find(t => t.id === topicId);
  const { isDone, countDone } = useProgress();

  if (!topic) return (
    <div style={{padding:60,textAlign:'center'}}>
      <h2>Topic not found</h2>
      <Link to="/dsa" style={{color:'#2563eb'}}>← Back to DSA</Link>
    </div>
  );

  const level = LEVELS[topic.level];
  const done  = countDone(topic.id, topic.subtopics);
  const total = topic.subtopics.length;

  return (
    <div style={{minHeight:'100vh',background:'#f5f6fa'}}>
      {/* Header */}
      <div style={{background:'#fff',borderBottom:'1px solid #e5e7eb',padding:'32px 5%'}}>
        <div style={{maxWidth:760,margin:'0 auto'}}>
          <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:10,fontSize:12}}>
            <Link to="/dsa" style={{color:'#6b7280',textDecoration:'none'}}>DSA A–Z</Link>
            <span style={{color:'#d1d5db'}}>›</span>
            <span style={{color:topic.color,fontWeight:600}}>{topic.title}</span>
          </div>
          <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:14}}>
            <div style={{width:56,height:56,borderRadius:14,background:topic.light,border:`1px solid ${topic.border}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:28}}>
              {topic.icon}
            </div>
            <div>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:4}}>
                <span style={{fontSize:11,fontWeight:700,color:level.color,background:level.light,padding:'2px 8px',borderRadius:100}}>{level.icon} {level.label}</span>
              </div>
              <h1 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:28,fontWeight:700,color:'#111827'}}>{topic.title}</h1>
            </div>
          </div>
          <p style={{fontSize:14,color:'#6b7280',marginBottom:14}}>{topic.description}</p>
          {/* Progress */}
          <div style={{display:'flex',alignItems:'center',gap:10}}>
            <div style={{flex:1,maxWidth:300,height:6,background:'#f3f4f6',borderRadius:3}}>
              <div style={{height:'100%',background:done===total&&total>0?'#16a34a':topic.color,width:`${total>0?(done/total)*100:0}%`,borderRadius:3,transition:'width 0.4s'}}/>
            </div>
            <span style={{fontSize:13,fontWeight:600,color:done===total&&total>0?'#16a34a':topic.color}}>{done}/{total} completed</span>
          </div>
        </div>
      </div>

      {/* Subtopics list */}
      <div style={{maxWidth:760,margin:'0 auto',padding:'28px 5%'}}>
        <h2 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:18,fontWeight:700,marginBottom:16,color:'#111827'}}>Subtopics</h2>
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {topic.subtopics.map((sub,i)=>{
            const completed = isDone(topic.id, sub.id);
            return (
              <Link key={sub.id} to={`/dsa/${topicId}/${sub.id}`} style={{textDecoration:'none'}}>
                <div style={{
                  background:'#fff',borderRadius:12,border:`1px solid ${completed?topic.color+'44':'#e5e7eb'}`,
                  padding:'14px 18px',display:'flex',alignItems:'center',gap:14,
                  transition:'all 0.18s',
                }}
                  onMouseEnter={e=>{e.currentTarget.style.borderColor=topic.color;e.currentTarget.style.boxShadow='0 4px 12px rgba(0,0,0,0.06)';}}
                  onMouseLeave={e=>{e.currentTarget.style.borderColor=completed?topic.color+'44':'#e5e7eb';e.currentTarget.style.boxShadow='';}}
                >
                  {/* Number */}
                  <div style={{width:32,height:32,borderRadius:8,background:completed?topic.color:topic.light,color:completed?'#fff':topic.color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,flexShrink:0}}>
                    {completed?'✓':i+1}
                  </div>
                  <span style={{fontSize:18,flexShrink:0}}>{sub.icon}</span>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:600,color:'#111827'}}>{sub.title}</div>
                    <div style={{fontSize:12,color:'#9ca3af',marginTop:2}}>Explanation · Simulation · Code (C++/Java/Python) · Quiz</div>
                  </div>
                  {completed
                    ? <span style={{fontSize:12,fontWeight:700,color:'#16a34a',background:'#f0fdf4',padding:'3px 10px',borderRadius:100}}>Done</span>
                    : <span style={{fontSize:14,color:'#9ca3af'}}>→</span>
                  }
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
