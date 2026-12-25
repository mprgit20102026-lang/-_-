import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AppShell } from './components/AppShell';
import { AuthGateScreen } from './components/AuthGateScreen';
import { CompanyOnboardingScreen } from './components/CompanyOnboardingScreen';
import { LuxurySplashIntro } from './components/LuxurySplashIntro';
import { installGlobalClickSound } from './lib/clickSound';
import {
  checkRedirectSignIn,
  googleSignIn,
  googleSignInRedirect,
  mapAuthErrorToArabic,
  signOutAccount,
  subscribeAuth,
  testConnection,
} from './lib/firebase';
import { loadWorkspacePreferences, saveWorkspacePreferences } from './lib/preferences';
import { buildHashForPage, parsePageFromHash } from './lib/routing';
import {
  createCompanyWithDefaults,
  ensureUserAndCompany,
  loadWorkspaceData,
} from './services/erpStore';
import type {
  BusinessActivityId,
  ErpWorkspaceData,
  PageId,
  ThemeMode,
  WorkspacePreferences,
} from './types/erp';
import { DashboardPage } from './pages/DashboardPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { AccountingPage } from './pages/AccountingPage';
import { InventoryPage } from './pages/InventoryPage';
import { ContactsPage } from './pages/ContactsPage';
import { ReportsPage } from './pages/ReportsPage';
import { OrganizationPage } from './pages/OrganizationPage';
import { AccountGatePage } from './pages/AccountGatePage';
import { SettingsPage } from './pages/SettingsPage';

const EMPTY_WORKSPACE: ErpWorkspaceData = {
  company: null,
  accounts: [],
  contacts: [],
  products: [],
  documents: [],
  vouchers: [],
  journalEntries: [],
  auditLogs: [],
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [activePage, setActivePage] = useState<PageId>(() =>
    parsePageFromHash(window.location.hash),
  );
  const [preferences, setPreferences] = useState<WorkspacePreferences>(() =>
    loadWorkspacePreferences(),
  );

  // Mandatory Auth State
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Active Firestore Workspace State
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspace, setWorkspace] = useState<ErpWorkspaceData>(EMPTY_WORKSPACE);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  useEffect(() => {
    void testConnection();
    void checkRedirectSignIn().then((res) => {
      if (res.error) {
        setAuthNotice(mapAuthErrorToArabic(res.error));
      }
    });
    return installGlobalClickSound();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', preferences.theme === 'dark' ? '#050b18' : '#f4f7fb');
    }
  }, [preferences.theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-motion', preferences.motionLevel);
  }, [preferences.motionLevel]);

  useEffect(() => {
    const handleHashChange = () => setActivePage(parsePageFromHash(window.location.hash));
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const fetchWorkspace = useCallback(async (currentUser: User, compId: string) => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const data = await loadWorkspaceData(currentUser, compId);
      setWorkspace(data);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? 'تعذر تحميل بيانات الشركة من قاعدة البيانات.' : 'خطأ في الاتصال.',
      );
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAuth(
      (signedInUser) => {
        setUser(signedInUser);
        setIsCheckingAuth(false);
        setWorkspaceLoading(true);
        void ensureUserAndCompany(signedInUser)
          .then((compId) => {
            setActiveCompanyId(compId);
            if (compId) {
              return fetchWorkspace(signedInUser, compId);
            }
            setWorkspace(EMPTY_WORKSPACE);
            setWorkspaceLoading(false);
          })
          .catch(() => {
            setWorkspaceError('تعذر تهيئة حساب المستخدم. يرجى إعادة المحاولة.');
            setWorkspaceLoading(false);
          });
      },
      () => {
        setUser(null);
        setActiveCompanyId(null);
        setWorkspace(EMPTY_WORKSPACE);
        setWorkspaceLoading(false);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, [fetchWorkspace]);

  const navigate = (page: PageId) => {
    setActivePage(page);
    const targetHash = buildHashForPage(page);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: preferences.motionLevel === 'calm' ? 'auto' : 'smooth' });
  };

  const updatePreferences = (patch: Partial<WorkspacePreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      saveWorkspacePreferences(next);
      return next;
    });
  };

  const toggleTheme = (theme: ThemeMode) => updatePreferences({ theme });

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      await googleSignIn();
    } catch (err) {
      setAuthNotice(mapAuthErrorToArabic(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignInRedirect = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      await googleSignInRedirect();
    } catch (err) {
      setAuthNotice(mapAuthErrorToArabic(err));
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setUser(null);
    setActiveCompanyId(null);
    setWorkspace(EMPTY_WORKSPACE);
  };

  const handleCreateCompany = async (data: {
    name: string;
    branchName: string;
    activity: BusinessActivityId;
    currencyCode: string;
    taxRate: number;
    invoicePrefix: string;
    fiscalYear: string;
    taxId: string;
  }) => {
    if (!user) return;
    const compId = await createCompanyWithDefaults({ user, ...data });
    setActiveCompanyId(compId);
    updatePreferences({
      companyName: data.name,
      branchName: data.branchName,
      activity: data.activity,
      currencyCode: data.currencyCode,
    });
    await fetchWorkspace(user, compId);
  };

  const refreshWorkspace = async () => {
    if (user && activeCompanyId) {
      await fetchWorkspace(user, activeCompanyId);
    }
  };

  // 1. Always show the 3-second luxury animated intro on app entry
  if (showSplash) {
    return <LuxurySplashIntro onComplete={() => setShowSplash(false)} durationMs={3000} />;
  }

  // 2. Auth readiness spinner
  if (isCheckingAuth) {
    return (
      <div className="min-h-[100svh] flex items-center justify-center bg-canvas text-heading">
        <p className="text-sm font-semibold text-accent">جارٍ التحقق من جلسة الدخول...</p>
      </div>
    );
  }

  // 3. Mandatory Google Sign-In Gate (cannot bypass)
  if (!user) {
    return (
      <AuthGateScreen
        theme={preferences.theme}
        onToggleTheme={toggleTheme}
        onSignInGoogle={() => void handleSignIn()}
        onSignInGoogleRedirect={() => void handleSignInRedirect()}
        isSigningIn={isSigningIn}
        notice={authNotice}
      />
    );
  }

  // 4. First-login Company Onboarding (creates tenant + Chart of Accounts)
  if (workspaceLoading && !workspace.company) {
    return (
      <div className="min-h-[100svh] flex items-center justify-center bg-canvas text-heading">
        <p className="text-sm font-semibold text-accent">جارٍ تحميل بيانات الشركة والدفاتر...</p>
      </div>
    );
  }

  if (workspaceError && !workspace.company) {
    return (
      <div className="min-h-[100svh] flex flex-col items-center justify-center gap-4 p-6 text-center text-heading">
        <p className="text-sm font-semibold">{workspaceError}</p>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="surface-gold-cta min-h-[42px] rounded-xl px-6 text-xs cursor-pointer"
        >
          تسجيل الخروج وإعادة المحاولة
        </button>
      </div>
    );
  }

  if (!activeCompanyId || !workspace.company) {
    return (
      <CompanyOnboardingScreen
        userEmail={user.email || ''}
        defaultCompanyName={preferences.companyName}
        defaultBranchName={preferences.branchName}
        defaultActivity={preferences.activity}
        defaultCurrency={preferences.currencyCode}
        onSubmit={handleCreateCompany}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            workspace={workspace}
            preferences={preferences}
            onNavigate={navigate}
          />
        );
      case 'invoices':
        return (
          <InvoicesPage
            user={user}
            workspace={workspace}
            preferences={preferences}
            onNavigate={navigate}
            onRefresh={refreshWorkspace}
          />
        );
      case 'accounting':
        return (
          <AccountingPage
            user={user}
            workspace={workspace}
            preferences={preferences}
            onRefresh={refreshWorkspace}
          />
        );
      case 'inventory':
        return (
          <InventoryPage
            user={user}
            workspace={workspace}
            preferences={preferences}
            onRefresh={refreshWorkspace}
          />
        );
      case 'contacts':
        return (
          <ContactsPage
            user={user}
            workspace={workspace}
            preferences={preferences}
            onNavigate={navigate}
            onRefresh={refreshWorkspace}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            workspace={workspace}
            preferences={preferences}
            onNavigate={navigate}
          />
        );
      case 'organization':
        return <OrganizationPage preferences={preferences} onNavigate={navigate} />;
      case 'account':
        return (
          <AccountGatePage
            user={user}
            company={workspace.company!}
            onNavigate={navigate}
            onSignOut={() => void handleSignOut()}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            user={user}
            workspace={workspace}
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            onNavigate={navigate}
            onRefresh={refreshWorkspace}
            onSignOut={() => void handleSignOut()}
          />
        );
    }
  };

  return (
    <AppShell
      activePage={activePage}
      onNavigate={navigate}
      preferences={preferences}
      company={workspace.company}
      userEmail={user.email}
      onToggleTheme={toggleTheme}
      onSignOut={() => void handleSignOut()}
    >
      {renderPage()}
    </AppShell>
  );
}
