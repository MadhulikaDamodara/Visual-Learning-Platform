import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CURRICULUM, LEVELS } from '../data/index';
import { useProgress } from '../hooks/useProgress';

const LEVEL_ORDER = ['beginner','intermediate','advanced','competitive'];

export default function Sidebar() {
  const { topicId, subtopicId } = useParams();
  const { isDone, countDone } = useProgress();
  const [collapsed, setCollapsed] = useState({});

  const toggle = (id) => setCollapsed(p => ({ ...p, [id]: !p[id] }));

  return (
    <div style={{
      width:272, flexShrink:0,
      height:'calc(100vh - 60px)', overflowY:'auto',
      background:'#fff', borderRight:'1px solid #e5e7eb',
      position:'sticky', top:60,
    }}>
      {/* Header */}
      <div style={{padding:'16px 16px 12px', borderBottom:'1px solid #f3f4f6'}}>
        <div style={{fontSize:11,fontWeight:700,color:'#9ca3af',textTransform:'uppercase',letterSpacing:1,marginBottom:4}}>
          DSA Curriculum
        </div>
        <div style={{fontSize:12,color:'#6b7280'}}>
          {CURRICULUM.reduce((s,t)=>s+t.subtopics.length,0)} topics across 4 levels
        </div>
      </div>

      {/* Levels */}
      {LEVEL_ORDER.map(level => {
        const lv = LEVELS[level];
        const topics = CURRICULUM.filter(t => t.level === level);
        const isLevelOpen = !collapsed[`_level_${level}`];
        return (
          <div key={level}>
            {/* Level Header */}
            <button onClick={() => toggle(`_level_${level}`)} style={{
              width:'100%', padding:'10px 16px', display:'flex', alignItems:'center',
              gap:8, background:'#f9fafb', border:'none', borderBottom:'1px solid #f3f4f6',
              cursor:'pointer', textAlign:'left',
            }}>
              <span style={{fontSize:14}}>{lv.icon}</span>
              <span style={{fontSize:12,fontWeight:700,color:lv.color,flex:1}}>{lv.label}</span>
              <span style={{fontSize:12,color:'#9ca3af'}}>{isLevelOpen?'▲':'▼'}</span>
            </button>

            {isLevelOpen && topics.map(topic => {
              const isTopicOpen = !collapsed[topic.id] || topicId === topic.id;
              const done = countDone(topic.id, topic.subtopics);
              const total = topic.subtopics.length;
              return (
                <div key={topic.id}>
                  {/* Topic Header */}
                  <button onClick={() => toggle(topic.id)} style={{
                    width:'100%', padding:'9px 16px 9px 20px',
                    display:'flex', alignItems:'center', gap:8,
                    background: topicId===topic.id ? topic.light : 'transparent',
                    border:'none', borderBottom:'1px solid #f9fafb',
                    cursor:'pointer', textAlign:'left',
                  }}>
                    <span style={{fontSize:15}}>{topic.icon}</span>
                    <span style={{fontSize:13,fontWeight:600,color:topicId===topic.id?topic.color:'#374151',flex:1}}>{topic.title}</span>
                    <span style={{fontSize:10,color:done===total&&total>0?lv.color:'#9ca3af',fontWeight:600}}>{done}/{total}</span>
                    <span style={{fontSize:10,color:'#9ca3af'}}>{isTopicOpen?'▲':'▼'}</span>
                  </button>

                  {/* Progress bar */}
                  {isTopicOpen && (
                    <div style={{height:2,background:'#f3f4f6',marginLeft:20}}>
                      <div style={{height:'100%',background:topic.color,width:`${total>0?(done/total)*100:0}%`,transition:'width 0.3s'}} />
                    </div>
                  )}

                  {/* Subtopics */}
                  {isTopicOpen && topic.subtopics.map(sub => {
                    const active = topicId===topic.id && subtopicId===sub.id;
                    const done_ = isDone(topic.id, sub.id);
                    return (
                      <Link key={sub.id} to={`/dsa/${topic.id}/${sub.id}`} style={{
                        display:'flex', alignItems:'center', gap:8,
                        padding:'8px 16px 8px 36px',
                        background: active ? topic.light : 'transparent',
                        borderLeft: active ? `3px solid ${topic.color}` : '3px solid transparent',
                        fontSize:12, color: active ? topic.color : '#6b7280',
                        fontWeight: active ? 600 : 400,
                        textDecoration:'none', transition:'all 0.15s',
                      }}
                        onMouseEnter={e=>!active&&(e.currentTarget.style.background='#f9fafb')}
                        onMouseLeave={e=>!active&&(e.currentTarget.style.background='transparent')}
                      >
                        <span style={{fontSize:12,flexShrink:0}}>{sub.icon}</span>
                        <span style={{flex:1,lineHeight:1.4}}>{sub.title}</span>
                        {done_ && <span style={{color:lv.color,fontSize:14,flexShrink:0}}>✓</span>}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
