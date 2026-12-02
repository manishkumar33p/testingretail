import React,{useState} from 'react';
import Sidebar from './Sidebar';
import './Layout.css';
export default function Layout({active,onNavigate,onLogout,children,user}) {
 const [menuOpen,setMenuOpen]=useState(false);
 const navigate=name=>{onNavigate(name);setMenuOpen(false);};
 return <div className="app-shell">
  <Sidebar active={active} onNavigate={navigate} onLogout={onLogout} shopName={user?.shopName} role={user?.role} open={menuOpen} onClose={()=>setMenuOpen(false)}/>
  {menuOpen&&<button className="sidebar-backdrop" aria-label="Close navigation menu" onClick={()=>setMenuOpen(false)}/>}
  <main className="main-area">
   <header className="topbar"><div className="topbar-left"><button className="menu-toggle" aria-label="Open navigation menu" onClick={()=>setMenuOpen(true)}>☰</button><div><span className="topbar-kicker">RETAIL MANAGEMENT</span><b>{active}</b></div></div><div className="top-actions"><span className="today-label">● Store Online</span><button className="avatar" title={user?.name}>{(user?.name||'A').slice(0,1).toUpperCase()}</button></div></header>
   <div className="page-content">{children}</div>
  </main>
 </div>;
}
