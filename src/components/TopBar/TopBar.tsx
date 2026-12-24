import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BRAND } from '../../brand';
import './TopBar.scss';

const PAGES = [
  { to: '/', name: 'Record' },
  { to: '/search', name: 'Search' },
  { to: '/library', name: 'Library' },
  { to: '/taste', name: 'Taste' },
  { to: '/notes', name: 'Notes' },
  { to: '/settings', name: 'Settings' },
];

const TopBar: React.FC = () => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); toggle.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="top">
      <Link to="/" className="top__brand">{BRAND}</Link>
      <nav className="top__nav" aria-label="Pages">
        {PAGES.map(p => <NavLink key={p.to} to={p.to} end={p.to === '/'}>{p.name}</NavLink>)}
      </nav>
      <div className="top__small">
        <NavLink to="/search">Search</NavLink>
        <button type="button" ref={toggle} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(o => !o)}>{open ? 'Close' : 'Menu'}</button>
      </div>
      {open && (
        <nav className="top__menu" id="menu" aria-label="Menu">
          {PAGES.map(p => <NavLink key={p.to} to={p.to} end={p.to === '/'} onClick={() => setOpen(false)}>{p.name}</NavLink>)}
        </nav>
      )}
    </header>
  );
};

export default TopBar;
