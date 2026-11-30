import {Link,useNavigate} from 'react-router-dom';
import {GraduationCap,LogOut} from 'lucide-react';
import {useAuth} from '../context/AuthContext';

export function Logo(){
  return (
    <span className="brand">
      <span className="brand-mark"><GraduationCap size={24}/></span>
      <span>InternConnect<small>RWANDA</small></span>
    </span>
  );
}

export default function SiteHeader(){
  const {user,logout}=useAuth();const nav=useNavigate();
  return (
    <header className="site-header">
      <div className="container">
        <Link to="/"><Logo/></Link>
        <nav>
          <Link to="/">Home</Link>
          <Link to="/opportunities">Find Internships</Link>
          <Link to="/#companies">Companies</Link>
          <Link to="/#how">How It Works</Link>
          <Link to="/#about">About Us</Link>
          {user?(
            <>
              <Link to={user.home} className="nav-login">Dashboard</Link>
              <button className="icon-btn" title="Sign out" onClick={()=>{logout();nav('/');}}><LogOut size={18}/></button>
            </>
          ):(
            <>
              <Link to="/login" className="nav-login">Login</Link>
              <Link to="/choose-path" className="nav-join">Get Started</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
