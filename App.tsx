import React, { useState, useEffect } from 'react';
import TranslatorView from './components/TranslatorView';
import BatchProcessorView from './components/BatchProcessorView';
import ComplianceDashboardView from './components/ComplianceDashboardView';
import KnowledgeVaultView from './components/KnowledgeVaultView';
import ChatView from './components/ChatView';
import LiveView from './components/LiveView';
import HistoryView from './components/HistoryView';
import DocumentationView from './components/DocumentationView';
import OnboardingModal from './components/OnboardingModal';
import { AppMode, IICRCStandard, StandardConfig } from './types';
import {
  getStandardConfig,
  saveStandardConfig,
  getLastMode,
  saveLastMode,
} from './services/storageService';
import {
  FileText,
  Layers,
  BarChart3,
  MessageSquare,
  Mic,
  History,
  WifiOff,
  BookMarked,
  BookOpen,
  Type,
} from 'lucide-react';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(() => {
    const saved = getLastMode();
    if (saved && Object.values(AppMode).includes(saved as AppMode)) {
      return saved as AppMode;
    }
    return AppMode.TRANSLATOR;
  });
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [demoInput, setDemoInput] = useState('');
  const [config, setConfig] = useState<StandardConfig>(() => getStandardConfig());

  useEffect(() => {
    saveLastMode(mode);
  }, [mode]);

  useEffect(() => {
    // Promise 13: When the text is too small, it grows
    if (typeof document !== 'undefined') {
      document.documentElement.style.fontSize = config.largeTextMode ? '18px' : '16px';
    }
  }, [config.largeTextMode]);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleUpdateConfig = (newConfig: StandardConfig) => {
    setConfig(newConfig);
    saveStandardConfig(newConfig);
  };

  const handleToggleLargeText = () => {
    handleUpdateConfig({
      ...config,
      largeTextMode: !config.largeTextMode,
    });
  };

  const handleCloseOnboarding = () => {
    setShowOnboarding(false);
    localStorage.setItem('restore_renew_onboarding_seen', 'true');
  };

  const handleRunDemo = () => {
    setDemoInput(
      'Dishwasher supply line braided hose burst in kitchen overnight. Water ran across oak hardwood floors into the hallway and soaked the drywall baseboards about 6 inches up. Subfloor feels spongy and moisture meter reads 38% WME (unaffected hallway dry standard is 11% WME). Indoor temp 72F, 68% RH (80 GPP). Need 4 axial air movers, 1 LGR dehumidifier, and 2-foot flood cut on affected drywall.'
    );
    handleUpdateConfig({ ...config, standard: 'S500' });
    setMode(AppMode.TRANSLATOR);
  };

  const handleLoadClaimToFix = (notes: string, standard?: IICRCStandard) => {
    setDemoInput(notes);
    if (standard) {
      handleUpdateConfig({ ...config, standard });
    }
    setMode(AppMode.TRANSLATOR);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{
    id: AppMode;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: AppMode.TRANSLATOR, label: 'Scope Translator', shortLabel: 'Translator', icon: FileText },
    { id: AppMode.BATCH, label: 'Batch Processor', shortLabel: 'Batch', icon: Layers },
    { id: AppMode.DASHBOARD, label: 'Compliance Dashboard', shortLabel: 'Dashboard', icon: BarChart3 },
    { id: AppMode.KNOWLEDGE_VAULT, label: 'Carrier Vault', shortLabel: 'Vault', icon: BookMarked },
    { id: AppMode.HISTORY, label: 'Claim History', shortLabel: 'History', icon: History },
    { id: AppMode.CHAT, label: 'IICRC Chat', shortLabel: 'Chat', icon: MessageSquare },
    { id: AppMode.LIVE, label: 'Live Voice', shortLabel: 'Voice', icon: Mic },
    { id: AppMode.DOCUMENTATION, label: 'User Guide', shortLabel: 'Guide', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Interactive Product Tour Modal (User-Initiated) */}
      {showOnboarding && (
        <OnboardingModal
          onClose={handleCloseOnboarding}
          onRunDemo={handleRunDemo}
        />
      )}

      {/* Offline Banner */}
      {isOffline && (
        <div className="bg-amber-600 text-white text-center py-1.5 text-xs font-semibold flex items-center justify-center gap-2 sticky top-0 z-[60]">
          <WifiOff className="w-3.5 h-3.5" />
          <span>
            Offline Mode: Live AI synthesis paused. Saved Claim History, Batch Queue &amp; Carrier Vault remain accessible.
          </span>
        </div>
      )}

      {/* Top Navigation Bar (Strict 3-Zone Contract with Large Visible Brand Logo) */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-24 md:h-28 flex items-center justify-between gap-4">
          {/* Zone 1: Large Brand Logo Lockup */}
          <button
            type="button"
            onClick={() => setMode(AppMode.TRANSLATOR)}
            className="flex items-center gap-3.5 whitespace-nowrap shrink-0 text-left focus:outline-none group"
          >
            <div className="h-20 w-24 md:h-24 md:w-28 overflow-hidden flex items-center justify-center bg-white shrink-0">
              <img
                src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
                alt="Restore & Renew Logo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain scale-[1.35] origin-center transition-transform duration-200 group-hover:scale-[1.4]"
              />
            </div>
            <div className="hidden sm:flex flex-col justify-center">
              <span className="text-base md:text-lg font-bold tracking-tight text-slate-900 leading-none">
                RESTORE &amp; RENEW
              </span>
              <span className="text-[10px] font-mono font-semibold tracking-widest text-amber-700 mt-1.5">
                WATER · MOLD · FIRE · STORM
              </span>
            </div>
          </button>

          {/* Zone 2: Clean Single-Line Typography Nav Links */}
          <nav className="hidden xl:flex items-center gap-4 text-xs font-medium text-slate-600">
            {navItems.map(item => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-slate-900 font-semibold border-amber-500'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Compact Nav for Medium/Large Screens */}
          <nav className="hidden lg:flex xl:hidden items-center gap-3 text-xs font-medium text-slate-600">
            {navItems.map(item => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-slate-900 font-semibold border-amber-500'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Accessibility Text Scaling + Quick Tour */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleLargeText}
              aria-pressed={Boolean(config.largeTextMode)}
              title="Promise 13: Toggle larger text size for tired eyes or field tablet viewing"
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                config.largeTextMode
                  ? 'bg-amber-100 border-amber-400 text-amber-950'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{config.largeTextMode ? 'Standard Text' : 'Larger Text'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Quick Tour
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Bar */}
      <div className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg rounded-xl px-3 py-2 flex items-center gap-2 z-50 max-w-[95vw] overflow-x-auto">
        {navItems.map(item => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded transition-colors shrink-0 ${
                active ? 'text-slate-900 font-semibold' : 'text-slate-400 hover:text-slate-700'
              }`}
              title={item.label}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-amber-600' : ''}`} />
              <span className="text-[10px] whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 md:p-8 pb-24 lg:pb-10">
        {mode === AppMode.TRANSLATOR && (
          <TranslatorView
            initialInput={demoInput}
            config={config}
            onUpdateConfig={handleUpdateConfig}
            onOpenVault={() => setMode(AppMode.KNOWLEDGE_VAULT)}
            onOpenBatch={() => setMode(AppMode.BATCH)}
            onOpenDashboard={() => setMode(AppMode.DASHBOARD)}
          />
        )}
        {mode === AppMode.BATCH && (
          <BatchProcessorView
            config={config}
            onNavigateToDashboard={() => setMode(AppMode.DASHBOARD)}
            onNavigateToHistory={() => setMode(AppMode.HISTORY)}
          />
        )}
        {mode === AppMode.DASHBOARD && (
          <ComplianceDashboardView
            config={config}
            onNavigate={target => setMode(target)}
            onLoadClaimToFix={handleLoadClaimToFix}
          />
        )}
        {mode === AppMode.KNOWLEDGE_VAULT && (
          <KnowledgeVaultView
            config={config}
            onUpdateConfig={handleUpdateConfig}
          />
        )}
        {mode === AppMode.HISTORY && <HistoryView />}
        {mode === AppMode.CHAT && <ChatView config={config} />}
        {mode === AppMode.LIVE && <LiveView />}
        {mode === AppMode.DOCUMENTATION && <DocumentationView />}
      </main>

      {/* Enterprise Footer */}
      <footer className="bg-white border-t border-slate-200 py-5 px-6 text-slate-500 text-xs hidden lg:block">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
                alt="Restore & Renew Icon"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain scale-125"
              />
            </div>
            <span>
              &copy; 2026 Restore &amp; Renew Insurance Auditor · Water · Mold · Fire · Storm
            </span>
          </div>
          <div>
            <span>
              ANSI/IICRC S500 · S520 · S700 &amp; Indiana Code IC 27-4-1.5 · Built on Douglas&apos;s Oath
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;