import type { Page } from '../types';
import { useStore } from '../store/store';
import {
  IconGrid, IconUpload, IconFile, IconDownload, IconPlay, IconLock, IconRefresh,
} from './icons';

const NAV: { section: string; items: { page: Page; label: string; icon: JSX.Element }[] }[] = [
  { section: 'Tableau de bord', items: [{ page: 'dashboard', label: 'Tableau de bord', icon: <IconGrid width={17} height={17} /> }] },
  { section: 'Documents', items: [
      { page: 'import', label: 'Importer des documents', icon: <IconUpload width={17} height={17} /> },
      { page: 'documents', label: 'Documents traités', icon: <IconFile width={17} height={17} /> },
    ] },
  { section: 'Exports', items: [
      { page: 'export', label: 'Exporter', icon: <IconDownload width={17} height={17} /> },
    ] },
  { section: 'Démonstration', items: [{ page: 'demo', label: 'Scénario guidé', icon: <IconPlay width={17} height={17} /> }] },
];

export function Sidebar({ page, go, open, onClose }: { page: Page; go: (page: Page) => void; open: boolean; onClose: () => void }) {
  const { resetAll } = useStore();
  return (
    <>
      {open ? <div className="sidebar-scrim" onClick={onClose} role="presentation" /> : null}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="sidebar-head">
          <button type="button" className="brand" onClick={() => go('dashboard')}>
            <span className="brand-mark">N</span>
            <span className="brand-text">
              <strong>NEXORA</strong>
              <small>Document AI</small>
            </span>
          </button>
        </div>
        <nav className="sidebar-nav" aria-label="Navigation principale">
          {NAV.map((group) => (
            <div key={group.section} className="nav-group">
              <span className="nav-label">{group.section}</span>
              {group.items.map((item) => (
                <button
                  key={item.page}
                  type="button"
                  className={`nav-item ${page === item.page ? 'nav-item--active' : ''}`}
                  onClick={() => go(item.page)}
                  aria-current={page === item.page ? 'page' : undefined}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="security-card">
            <span className="security-icon"><IconLock width={14} height={14} /></span>
            <div>
              <strong>Données locales</strong>
              <p>Extraction et traitement dans le navigateur. Démonstrateur non certifié.</p>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-reset"
            onClick={() => {
              resetAll();
              go('dashboard');
            }}
          >
            <IconRefresh width={13} height={13} /> Réinitialiser la démo
          </button>
          <div className="sidebar-version"><span className="version-dot" /> Démonstrateur v1.0 · données fictives</div>
        </div>
      </aside>
    </>
  );
}

export function Topbar({ onMenu, go }: { onMenu: () => void; go: (page: Page) => void }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-btn menu-btn" onClick={onMenu} aria-label="Ouvrir la navigation"><span /><span /><span /></button>
        <span className="chip"><span className="chip-dot" /> Espace démonstration</span>
        <span className="topbar-sep" />
        <span className="topbar-context">Traitement automatique des factures et bons de commande</span>
      </div>
      <div className="topbar-right">
        <button type="button" className="topbar-demo" onClick={() => go('demo')}>Démo 90 s</button>
        <div className="user">
          <span className="avatar">MD</span>
          <span className="user-text"><strong>Marie Dubois</strong><small>Direction administrative</small></span>
        </div>
      </div>
    </header>
  );
}
