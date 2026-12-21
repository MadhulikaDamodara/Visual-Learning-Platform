import React from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar    from './components/Navbar';
import Sidebar   from './components/Sidebar';
import Home      from './pages/Home';
import DSAHome   from './pages/DSAHome';
import TopicPage from './pages/TopicPage';
import SubtopicPage from './pages/SubtopicPage';

// Layout wrapper — shows sidebar only on DSA subtopic pages
function Layout({ children }) {
  const { pathname } = useLocation();
  const showSidebar  = pathname.startsWith('/dsa/') && pathname.split('/').length >= 4;

  return (
    <div style={{paddingTop:60}}>
      {showSidebar ? (
        <div style={{display:'flex',minHeight:'calc(100vh - 60px)'}}>
          <Sidebar/>
          <main style={{flex:1,minWidth:0,overflow:'auto'}}>
            {children}
          </main>
        </div>
      ) : children}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Navbar/>
      <Layout>
        <Routes>
          <Route path="/"                       element={<Home/>}/>
          <Route path="/dsa"                    element={<DSAHome/>}/>
          <Route path="/dsa/:topicId"           element={<TopicPage/>}/>
          <Route path="/dsa/:topicId/:subtopicId" element={<SubtopicPage/>}/>
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
