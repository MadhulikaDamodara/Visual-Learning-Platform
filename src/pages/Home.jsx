import React from 'react';
import { Link } from 'react-router-dom';
import { CURRICULUM } from '../data/index';

const subjects = [
  {name:'Data Structures & Algorithms',sub:'Beginner → Competitive, 100+ topics',icon:'🧮',color:'#2563eb',light:'#eff6ff',path:'/dsa',active:true,count:`${CURRICULUM.length} topics`},
  {name:'Database Management Systems',sub:'SQL, B+ Trees, Normalization, Transactions',icon:'🗄️',color:'#16a34a',light:'#f0fdf4',active:false},
  {name:'Operating Systems',sub:'Scheduling, Memory, Deadlock, File Systems',icon:'⚙️',color:'#7c3aed',light:'#f5f3ff',active:false},
  {name:'Computer Networks',sub:'TCP/IP, Routing, DNS, HTTP, Protocols',icon:'🌐',color:'#d97706',light:'#fffbeb',active:false},
  {name:'Artificial Intelligence',sub:'Search, Neural Networks, ML Algorithms',icon:'🤖',color:'#dc2626',light:'#fef2f2',active:false},
  {name:'Mathematics',sub:'Calculus, Linear Algebra, Discrete Math',icon:'📐',color:'#0891b2',light:'#ecfeff',active:false},
];

const features = [
  {icon:'🎬',title:'Interactive Simulations',desc:'Push, pop, insert, delete, sort, search — every operation animated live with step-by-step explanations.'},
  {icon:'💻',title:'Live Code Execution',desc:'Run C++, Java, or Python directly in the browser. Edit, test custom inputs, see output instantly. No setup needed.'},
  {icon:'📊',title:'Complexity Tables',desc:'Color-coded time & space complexity for every operation — O(1) green, O(n) yellow, O(n²) red.'},
  {icon:'🧠',title:'Concept Quizzes',desc:'Test understanding with targeted questions and detailed explanations for every answer.'},
  {icon:'📈',title:'Progress Tracking',desc:'Mark topics complete as you go. Your progress is saved locally and shown on every topic card.'},
  {icon:'🌍',title:'Real-World Context',desc:'See exactly where each algorithm is used in production — Google Maps, databases, compilers, and more.'},
];

export default function Home() {
  const totalSubs = CURRICULUM.reduce((s,t)=>s+t.subtopics.length,0);
  return (
    <div style={{paddingTop:60}}>
      {/* Hero */}
      <div style={{background:'#fff',padding:'80px 5% 72px',borderBottom:'1px solid #e5e7eb',textAlign:'center'}}>
        <div style={{maxWidth:760,margin:'0 auto'}}>
          <div style={{display:'inline-flex',alignItems:'center',gap:8,background:'#eff6ff',color:'#2563eb',padding:'6px 16px',borderRadius:100,fontSize:12,fontWeight:700,marginBottom:24,border:'1px solid #bfdbfe',letterSpacing:0.3}}>
            <span style={{width:7,height:7,background:'#2563eb',borderRadius:'50%',display:'inline-block',animation:'pulse 2s infinite'}}/>
            DSA A to Z · Beginner → Competitive Programming
          </div>
          <h1 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:'clamp(36px,5vw,58px)',fontWeight:800,lineHeight:1.08,letterSpacing:'-1.5px',marginBottom:20,color:'#111827'}}>
            Master DSA by{' '}
            <span style={{color:'#2563eb'}}>Seeing It Work</span>
          </h1>
          <p style={{fontSize:17,color:'#6b7280',maxWidth:520,margin:'0 auto 36px',lineHeight:1.75}}>
            {totalSubs} interactive subtopics — simulations, live code execution in C++/Java/Python, complexity analysis, and quizzes. Free forever.
          </p>
          <div style={{display:'flex',gap:12,justifyContent:'center',flexWrap:'wrap'}}>
            <Link to="/dsa">
              <button style={{background:'#2563eb',color:'#fff',border:'none',borderRadius:12,padding:'14px 32px',fontSize:16,fontWeight:700,cursor:'pointer',transition:'all 0.2s'}}
                onMouseEnter={e=>e.currentTarget.style.background='#1d4ed8'}
                onMouseLeave={e=>e.currentTarget.style.background='#2563eb'}
              >
                Start with Beginner →
              </button>
            </Link>
            <Link to="/dsa">
              <button style={{background:'transparent',color:'#374151',border:'2px solid #e5e7eb',borderRadius:12,padding:'14px 28px',fontSize:16,fontWeight:600,cursor:'pointer'}}
                onMouseEnter={e=>{e.currentTarget.style.borderColor='#2563eb';e.currentTarget.style.color='#2563eb';}}
                onMouseLeave={e=>{e.currentTarget.style.borderColor='#e5e7eb';e.currentTarget.style.color='#374151';}}
              >
                Browse Topics
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{background:'#f9fafb',borderBottom:'1px solid #e5e7eb',padding:'28px 5%'}}>
        <div style={{maxWidth:900,margin:'0 auto',display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:20,textAlign:'center'}}>
          {[
            [CURRICULUM.length+'+'  ,'Topics'],
            [totalSubs+'+',          'Subtopics'],
            ['3',                    'Languages (C++/Java/Python)'],
            ['Free',                 'Always, no sign-up'],
          ].map(([n,l])=>(
            <div key={l}>
              <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:32,fontWeight:800,color:'#2563eb',lineHeight:1}}>{n}</div>
              <div style={{fontSize:12,color:'#6b7280',marginTop:5}}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Roadmap */}
      <div style={{maxWidth:960,margin:'0 auto',padding:'56px 5%'}}>
        <div style={{textAlign:'center',marginBottom:40}}>
          <div style={{fontSize:12,fontWeight:700,color:'#2563eb',textTransform:'uppercase',letterSpacing:1.5,marginBottom:8}}>Learning Roadmap</div>
          <h2 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:30,fontWeight:800,letterSpacing:'-0.5px'}}>From Zero to Competitive</h2>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:14}}>
          {[
            {icon:'🟢',label:'Beginner',desc:'Arrays, Strings, Stacks, Queues, Linked Lists, Basic Sorting & Searching',color:'#16a34a',light:'#f0fdf4'},
            {icon:'🔵',label:'Intermediate',desc:'Trees, Graphs, Heaps, DP, Greedy, Tries, Bit Manipulation',color:'#2563eb',light:'#eff6ff'},
            {icon:'🟣',label:'Advanced',desc:'Graph Algorithms, Segment Trees, String Algorithms, Advanced DP',color:'#7c3aed',light:'#f5f3ff'},
            {icon:'🔴',label:'Competitive',desc:'Network Flow, Matching, NP-Complete, Advanced Techniques',color:'#dc2626',light:'#fef2f2'},
          ].map((l,i)=>(
            <div key={i} style={{background:l.light,border:`1px solid ${l.color}33`,borderRadius:14,padding:'18px 16px',position:'relative'}}>
              <div style={{position:'absolute',top:-1,left:0,right:0,height:3,background:l.color,borderRadius:'14px 14px 0 0'}}/>
              <div style={{fontSize:24,marginBottom:8}}>{l.icon}</div>
              <div style={{fontWeight:700,fontSize:14,color:l.color,marginBottom:6}}>{l.label}</div>
              <div style={{fontSize:12,color:'#6b7280',lineHeight:1.5}}>{l.desc}</div>
            </div>
          ))}
        </div>
        <div style={{textAlign:'center',marginTop:24}}>
          <Link to="/dsa">
            <button style={{background:'#2563eb',color:'#fff',border:'none',borderRadius:10,padding:'12px 28px',fontSize:14,fontWeight:600,cursor:'pointer'}}>
              View Full Curriculum →
            </button>
          </Link>
        </div>
      </div>

      {/* Features */}
      <div style={{background:'#fff',borderTop:'1px solid #e5e7eb',borderBottom:'1px solid #e5e7eb',padding:'56px 5%'}}>
        <div style={{maxWidth:960,margin:'0 auto'}}>
          <div style={{textAlign:'center',marginBottom:40}}>
            <h2 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:28,fontWeight:800}}>Everything in One Place</h2>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:18}}>
            {features.map(f=>(
              <div key={f.title} style={{padding:'20px',borderRadius:14,border:'1px solid #e5e7eb'}}>
                <div style={{fontSize:28,marginBottom:12}}>{f.icon}</div>
                <div style={{fontWeight:700,fontSize:14,marginBottom:7,color:'#111827'}}>{f.title}</div>
                <div style={{fontSize:13,color:'#6b7280',lineHeight:1.6}}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Subjects */}
      <div style={{maxWidth:1060,margin:'0 auto',padding:'56px 5%'}}>
        <div style={{textAlign:'center',marginBottom:40}}>
          <h2 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:28,fontWeight:800}}>All CS Subjects (Roadmap)</h2>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:16}}>
          {subjects.map(s=>(
            <div key={s.name} style={{
              background:'#fff',borderRadius:14,border:`1px solid ${s.active?s.color+'44':'#e5e7eb'}`,
              padding:'20px',position:'relative',overflow:'hidden',
              cursor:s.active?'pointer':'default',transition:'all 0.2s',
            }}
              onClick={()=>s.active&&(window.location.href=s.path)}
              onMouseEnter={e=>s.active&&(e.currentTarget.style.transform='translateY(-2px)',e.currentTarget.style.boxShadow='0 8px 24px rgba(0,0,0,0.07)')}
              onMouseLeave={e=>(e.currentTarget.style.transform='',e.currentTarget.style.boxShadow='')}
            >
              <div style={{position:'absolute',top:0,left:0,right:0,height:3,background:s.active?s.color:'#e5e7eb'}}/>
              <div style={{width:42,height:42,borderRadius:10,background:s.light,display:'flex',alignItems:'center',justifyContent:'center',fontSize:20,marginBottom:12}}>{s.icon}</div>
              <div style={{fontWeight:700,fontSize:14,marginBottom:5,color:'#111827'}}>{s.name}</div>
              <div style={{fontSize:12,color:'#6b7280',marginBottom:12}}>{s.sub}</div>
              <span style={{
                fontSize:11,fontWeight:700,padding:'3px 10px',borderRadius:100,
                background:s.active?s.light:'#f3f4f6',
                color:s.active?s.color:'#9ca3af',
              }}>
                {s.active?`${s.count} — Explore →`:'Coming Soon'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div style={{textAlign:'center',padding:'64px 5%',background:'#1a1a2e',color:'#fff'}}>
        <h2 style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:32,fontWeight:800,marginBottom:10}}>Ready to Master DSA?</h2>
        <p style={{color:'#9ca3af',marginBottom:28,fontSize:15}}>{totalSubs}+ interactive subtopics waiting. Free. No sign-up.</p>
        <Link to="/dsa">
          <button style={{background:'#2563eb',color:'#fff',border:'none',borderRadius:12,padding:'14px 36px',fontSize:16,fontWeight:700,cursor:'pointer'}}>
            Start Learning Now →
          </button>
        </Link>
      </div>

      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}`}</style>
    </div>
  );
}
