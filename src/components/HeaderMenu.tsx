import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, MoreVertical, RefreshCw, Settings } from 'lucide-react';
import { mettreAJour } from '../pwa/mettreAJour';

/** Menu d'en-tête : accès aux paramètres, version, recharger / mettre à jour. */
export function HeaderMenu() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="menu" ref={ref}>
      <button
        className="btn"
        style={{ padding: '0.4rem 0.6rem' }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu"
        onClick={() => setOpen(o => !o)}
      >
        <MoreVertical size={18} aria-hidden />
      </button>
      {open && (
        <div className="menu-panel" role="menu">
          <button
            className="menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              navigate('/reglages');
            }}
          >
            <Settings size={16} aria-hidden /> Paramètres
          </button>
          <button
            className="menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              navigate('/traitements');
            }}
          >
            <Activity size={16} aria-hidden /> Traitements
          </button>
          <button
            className="menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void mettreAJour();
            }}
          >
            <RefreshCw size={16} aria-hidden /> Recharger / Mettre à jour
          </button>
        </div>
      )}
    </div>
  );
}
