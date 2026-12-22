import { useCallback, useState } from 'react';
import type { Page } from './types';
import { StoreProvider } from './store/store';
import { Sidebar, Topbar } from './components/Shell';
import { ToastStack } from './components/ui';
import { Dashboard } from './pages/Dashboard';
import { ImportPage } from './pages/ImportPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { DocumentDetail } from './pages/DocumentDetail';
import { ExportPage } from './pages/ExportPage';
import { DemoPage } from './pages/DemoPage';

function Router() {
  const [page, setPage] = useState<Page>('dashboard');
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const go = useCallback(
    (next: Page, id?: string) => {
      setMenuOpen(false);
      if (next === 'document') {
        const target = id ?? documentId;
        if (!target) {
          setPage('documents');
          return;
        }
        setDocumentId(target);
        setPage('document');
      } else {
        setPage(next);
      }
      window.scrollTo({ top: 0 });
    },
    [documentId],
  );

  return (
    <div className="app-shell">
      <Sidebar page={page} go={go} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="app-main">
        <Topbar onMenu={() => setMenuOpen(true)} go={go} />
        <main className="content">
          {page === 'dashboard' && <Dashboard go={go} />}
          {page === 'import' && <ImportPage go={go} />}
          {page === 'documents' && <DocumentsPage go={go} />}
          {page === 'document' &&
            (documentId ? <DocumentDetail documentId={documentId} go={go} /> : <DocumentsPage go={go} />)}
          {page === 'export' && <ExportPage go={go} />}
          {page === 'demo' && <DemoPage go={go} />}
        </main>
        <ToastStack />
      </div>
    </div>
  );
}

function App() {
  return (
    <StoreProvider>
      <Router />
    </StoreProvider>
  );
}

export default App;
