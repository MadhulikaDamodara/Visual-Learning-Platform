import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  const { pathname } = useLocation();
  return (
    <nav style={{
      position:'fixed', top:0, left:0, right:0, zIndex:1000,
      height:60, background:'rgba(255,255,255,0.97)', backdropFilter:'blur(12px)',
      borderBottom:'1px solid #e5e7eb',
      display:'flex', alignItems:'center', justifyContent:'space-between',
      padding:'0 24px',
    }}>
      <Link to="/" style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:20,fontWeight:700,color:'#2563eb',letterSpacing:'-0.5px'}}>
        Visual<span style={{color:'#111827'}}>CS</span>
        <span style={{fontSize:11,fontWeight:600,background:'#2563eb',color:'#fff',padding:'2px 7px',borderRadius:100,marginLeft:8,verticalAlign:'middle'}}>v3</span>
      </Link>

      <div style={{display:'flex',gap:4,alignItems:'center'}}>
        {[
          {to:'/dsa',label:'DSA A–Z',active:true},
          {to:'#',label:'DBMS',active:false},
          {to:'#',label:'OS',active:false},
          {to:'#',label:'Networks',active:false},
          {to:'#',label:'AI/ML',active:false},
        ].map(l => (
          <Link key={l.label} to={l.to} style={{
            padding:'6px 14px', borderRadius:8, fontSize:13, fontWeight:500,
            color: pathname.startsWith('/dsa') && l.to==='/dsa' ? '#2563eb' : l.active ? '#374151' : '#9ca3af',
            background: pathname.startsWith('/dsa') && l.to==='/dsa' ? '#eff6ff' : 'transparent',
            cursor: l.active ? 'pointer' : 'not-allowed',
          }}>
            {l.label}{!l.active && <span style={{fontSize:9,marginLeft:3,color:'#d1d5db'}}>soon</span>}
          </Link>
        ))}
      </div>

      <Link to="/dsa">
        <button style={{
          background:'#2563eb', color:'#fff', border:'none',
          borderRadius:8, padding:'8px 18px', fontSize:13, fontWeight:600, cursor:'pointer',
        }}>
          Start Learning →
        </button>
      </Link>
    </nav>
  );
}
