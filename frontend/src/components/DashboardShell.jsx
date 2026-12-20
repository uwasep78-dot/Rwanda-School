import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {LogOut,Menu,X} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {Logo} from './SiteHeader';
import {NotificationsButton} from './NotificationsPanel';

export default function DashboardShell({menu,active,onNavigate,title,sub,badge,children}){
  const {user,logout}=useAuth();const nav=useNavigate();
  const [open,setOpen]=useState(false);
  function go(key){
    onNavigate(key);setOpen(false);
  }
  function signOut(){logout();nav('/');}
  return (
    <div className="dash-shell">
      <aside className={`sidebar ${open?'open':''}`}>
        <Logo/>
        <div className="sidebar-caption">INTERNSHIP PORTAL</div>
        <nav>
          {menu.map(m=>(
            <button key={m.key} className={`side-link ${active===m.key?'active':''}`} onClick={()=>go(m.key)}>
              <m.icon size={18}/> {m.label}
              {m.count?(<span className="count">{m.count}</span>):null}
            </button>
          ))}
          <button className="side-link" onClick={signOut} style={{marginTop:14}}>
            <LogOut size={18}/> Logout
          </button>
        </nav>
      </aside>
      <div className="dash-main">
        <div className="dash-topbar">
          <button className="icon-btn mobile-top" onClick={()=>setOpen(!open)}>{open?<X size={20}/>:<Menu size={20}/>}</button>
          <div className="dash-topbar-heading">
            <span className="dash-eyebrow">WORKSPACE</span>
            <h2>{title}</h2>
            {sub&&<span className="company-sub">{sub}</span>}
          </div>
          <span className="spacer"/>
          {badge}
          <NotificationsButton/>
          <span className="avatar" title={user?.email}>{user?.name?.split(' ').map(w=>w[0]).slice(0,2).join('')||'U'}</span>
        </div>
        <div className="dash-content">{children}</div>
      </div>
    </div>
  );
}
