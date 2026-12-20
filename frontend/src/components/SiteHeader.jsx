import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe2, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Logo() {
  return (
    <span className="brand">
      <span className="brand-mark brand-globe"><Globe2 size={25} strokeWidth={2.2} /></span>
      <span>Interconnect<small>RWANDA</small></span>
    </span>
  );
}

export default function SiteHeader() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <style>{`
        @media (max-width: 640px) {
          .site-header .container { position: relative; justify-content: space-between; gap: 12px; }
          .site-header .mobile-menu-toggle { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 10px; color: var(--navy); }
          .site-header .mobile-menu-toggle:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }
          .site-header nav:not(.mobile-menu) { display: none; }\n          .site-header nav.mobile-menu { display: ${menuOpen ? 'flex' : 'none'}; position: absolute; top: 72px; left: 0; right: 0; margin: 0; padding: 14px 20px 18px; background: #fff; border-bottom: 1px solid var(--line); box-shadow: 0 12px 24px rgba(10,30,60,.10); flex-direction: column; align-items: stretch; gap: 0; }
          .site-header nav.mobile-menu a:not(.nav-join) { display: block !important; padding: 12px 4px; }
          .site-header nav.mobile-menu .nav-join { display: block; text-align: center; margin-top: 8px; }
          .site-header nav.mobile-menu .icon-btn { align-self: flex-start; margin-top: 8px; }
        }
        @media (min-width: 641px) { .site-header .mobile-menu-toggle { display: none; } }
      `}</style>
      <header className="site-header">
        <div className="container">
          <Link to="/" onClick={closeMenu}><Logo /></Link>
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="site-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <nav id="site-navigation" className={menuOpen ? 'mobile-menu' : ''}>
            <Link to="/" onClick={closeMenu}>Home</Link>
            <Link to="/opportunities" onClick={closeMenu}>Find Internships</Link>
            <Link to="/#companies" onClick={closeMenu}>Companies</Link>
            <Link to="/#how" onClick={closeMenu}>How It Works</Link>
            <Link to="/#about" onClick={closeMenu}>About Us</Link>
            {user ? (
              <>
                <Link to={user.home || '/'} className="nav-login" onClick={closeMenu}>Dashboard</Link>
                <button className="icon-btn" title="Sign out" aria-label="Sign out" onClick={() => { closeMenu(); logout(); nav('/'); }}>
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="nav-login" onClick={closeMenu}>Login</Link>
                <Link to="/register" className="nav-join" onClick={closeMenu}>Get Started</Link>
              </>
            )}
          </nav>
        </div>
      </header>
    </>
  );
}
