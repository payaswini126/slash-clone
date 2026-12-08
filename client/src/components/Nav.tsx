import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

export default function Nav() {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const on = () => setSmall(window.scrollY > 40);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`nav ${small ? 'nav--small' : ''}`}>
      <Link to="/" className="brand" aria-label="Oblique home"><span className="brand-mark" aria-hidden>/</span>oblique</Link>
      <nav aria-label="Main">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/app" end>Dashboard</NavLink>
        <NavLink to="/app/cards">Cards</NavLink>
      </nav>
      <Link to="/app" className="btn btn--dark btn--sm">Open demo</Link>
    </header>
  );
}
