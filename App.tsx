import AISettingsModal from './components/AISettingsModal';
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
import { OnSiteQuoteView } from './components/OnSiteQuoteView';
import { DevilsAdvocateView } from './components/DevilsAdvocateView';
import { EmergencyIntakeView } from './components/EmergencyIntakeView';
import { RoomScannerView } from './components/RoomScannerView';
import { OfflineSyncModal } from './components/OfflineSyncModal';
import { AppMode, IICRCStandard, StandardConfig } from './types';
import {
  getStandardConfig,
  saveStandardConfig,
  getLastMode,
  saveLastMode,
  getSyncQueue,
} from './services/storageService';
import {
  FileText,
  Layers,
  BarChart3,
  MessageSquare,
  Mic,
  History,
  WifiOff,
  Wifi,
  BookMarked,
  BookOpen,
  Type,
  DollarSign,
  Swords,
  ClipboardList,
  RefreshCw,
  Box,
} from 'lucide-react';

const App: React.FC = () => {
  const [showAISettings, setShowAISettings] = useState(false);
  const [aiError, setAIError] = useState('');
  useEffect(() => {
    const handler = (event: Event) => setAIError((event as CustomEvent<string>).detail);
    window.addEventListener('ai-error', handler);
    return () => window.removeEventListener('ai-error', handler);
  }, []);
  const [mode, setMode] = useState<AppMode>(() => {
    const saved = getLastMode();
    if (saved && Object.values(AppMode).includes(saved as AppMode)) {
      return saved as AppMode;
    }
    return AppMode.TRANSLATOR;
  });

  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isSimulatedOffline, setIsSimulatedOffline] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [syncQueueCount, setSyncQueueCount] = useState(0);

  const [showOnboarding, setShowOnboarding] = useState(false);
  const [demoInput, setDemoInput] = useState('');
  const [config, setConfig] = useState<StandardConfig>(() => getStandardConfig());

  // Cross-view state for Devil's Advocate
  const [devilsAdvocatePayload, setDevilsAdvocatePayload] = useState<{ text: string; title: string }>({
    text: '',
    title: '',
  });

  useEffect(() => {
    saveLastMode(mode);
  }, [mode]);

  useEffect(() => {
    // Promise 13: When the text is too small, it grows
    if (typeof document !== 'undefined') {
      document.documentElement.style.fontSize = config.largeTextMode ? '18px' : '16px';
    }
  }, [config.largeTextMode]);

  const updateQueueCount = () => {
    const queue = getSyncQueue();
    const pending = queue.filter(q => q.status === 'PENDING').length;
    setSyncQueueCount(pending);
  };

  useEffect(() => {
    updateQueueCount();
    const handleOnline = () => {
      setIsOffline(false);
      updateQueueCount();
    };
    const handleOffline = () => {
      setIsOffline(true);
      updateQueueCount();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const interval = setInterval(updateQueueCount, 3000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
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

  const handleOpenDevilsAdvocate = (quoteText: string, quoteTitle: string) => {
    setDevilsAdvocatePayload({ text: quoteText, title: quoteTitle });
    setMode(AppMode.DEVILS_ADVOCATE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const effectiveOffline = isOffline || isSimulatedOffline;

  const navItems: Array<{
    id: AppMode;
    label: string;
    shortLabel: string;
    badge?: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: AppMode.TRANSLATOR, label: 'Scope Translator', shortLabel: 'Translator', icon: FileText },
    { id: AppMode.SITE_INTAKE, label: 'Emergency Intake', shortLabel: 'Intake', icon: ClipboardList },
    { id: AppMode.ROOM_SCANNER, label: '3D Room Scanner', shortLabel: 'AR Scanner', badge: 'Vision', icon: Box },
    { id: AppMode.EMERGENCY_QUOTE, label: 'On-Site Quote', shortLabel: 'Quote', badge: 'High-ROI', icon: DollarSign },
    { id: AppMode.DEVILS_ADVOCATE, label: "Devil's Advocate", shortLabel: 'Advocate', badge: 'High-ROI', icon: Swords },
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
      {aiError && <div role="alert" className="bg-red-50 text-red-900 p-3 flex justify-between gap-4"><span>{aiError}</span><button onClick={() => setAIError('')} aria-label="Dismiss AI error">Dismiss</button></div>}
      {showAISettings && <AISettingsModal onClose={() => setShowAISettings(false)} />}
      {/* Interactive Product Tour Modal (User-Initiated) */}
      {showOnboarding && (
        <OnboardingModal
          onClose={handleCloseOnboarding}
          onRunDemo={handleRunDemo}
        />
      )}

      {/* Offline Sync Management Modal */}
      <OfflineSyncModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        isOnline={!isOffline}
        isSimulatedOffline={isSimulatedOffline}
        onSimulateOfflineToggle={() => setIsSimulatedOffline(!isSimulatedOffline)}
      />

      {/* Offline Alert Sticky Banner */}
      {effectiveOffline && (
        <div className="bg-amber-600 text-white text-center py-1.5 px-4 text-xs font-semibold flex items-center justify-center gap-3 sticky top-0 z-[60]">
          <div className="flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5" />
            <span>
              {isSimulatedOffline
                ? 'Simulated Offline Mode Active: On-Site Quotes, S500 Math & Signatures work locally.'
                : 'Offline Mode: Quotes & signatures cached locally. Will sync automatically upon reconnect.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSyncModal(true)}
            className="underline underline-offset-2 hover:text-amber-100 font-bold"
          >
            Open Sync Center ({syncQueueCount} queued)
          </button>
        </div>
      )}

      {/* Top Header Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-28 md:h-32 py-2 flex items-center justify-between gap-4">
          {/* Zone 1: Large Brand Logo Lockup (Lowered with top padding so droplet tips show in entirety) */}
          <button
            type="button"
            onClick={() => setMode(AppMode.TRANSLATOR)}
            className="flex items-center gap-3.5 whitespace-nowrap shrink-0 text-left focus:outline-none group"
          >
            <div className="h-24 w-24 md:h-28 md:w-28 pt-2.5 pb-1 px-1 flex items-center justify-center bg-white shrink-0">
              <img
                src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
                alt="Restore & Renew Logo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain object-center translate-y-1 transition-transform duration-200 group-hover:scale-105"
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

          {/* Zone 2: Navigation Links (Desktop) */}
          <nav className="hidden 2xl:flex items-center gap-3.5 text-xs font-medium text-slate-600">
            {navItems.map(item => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 flex items-center gap-1.5 ${
                    active
                      ? 'text-slate-900 font-bold border-amber-500'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="text-[9px] font-mono font-bold bg-amber-100 text-amber-900 px-1 py-0.2 rounded">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Nav for Medium/Large Screens */}
          <nav className="hidden lg:flex 2xl:hidden items-center gap-2.5 text-xs font-medium text-slate-600">
            {navItems.map(item => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-slate-900 font-bold border-amber-500'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Offline Sync Status Badge + Accessibility + Quick Tour */}
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setShowAISettings(true)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold">AI settings</button>
            {/* Live Offline Sync Status Indicator */}
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                effectiveOffline
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  : syncQueueCount > 0
                  ? 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
              }`}
              title="Click to view offline storage and sync status"
            >
              {effectiveOffline ? (
                <WifiOff className="w-3.5 h-3.5 text-amber-700" />
              ) : syncQueueCount > 0 ? (
                <RefreshCw className="w-3.5 h-3.5 text-blue-700 animate-spin" />
              ) : (
                <Wifi className="w-3.5 h-3.5 text-emerald-700" />
              )}
              <span className="font-semibold">
                {effectiveOffline
                  ? `Offline (${syncQueueCount})`
                  : syncQueueCount > 0
                  ? `Syncing (${syncQueueCount})`
                  : 'Synced'}
              </span>
            </button>

            {/* Accessibility Large Text Toggle */}
            <button
              type="button"
              onClick={handleToggleLargeText}
              aria-pressed={Boolean(config.largeTextMode)}
              title="Toggle larger text size for field viewing"
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1 whitespace-nowrap ${
                config.largeTextMode
                  ? 'bg-amber-100 border-amber-400 text-amber-950'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{config.largeTextMode ? 'Standard Text' : 'Larger Text'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Tour
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Bar */}
      <div className="lg:hidden fixed bottom-3 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl rounded-xl px-2 py-1.5 flex items-center gap-1 z-50 max-w-[96vw] overflow-x-auto scrollbar-hide">
        {navItems.map(item => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded transition-colors shrink-0 ${
                active ? 'text-slate-900 font-bold bg-slate-100' : 'text-slate-500 hover:text-slate-800'
              }`}
              title={item.label}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-amber-600' : ''}`} />
              <span className="text-[9px] whitespace-nowrap">{item.shortLabel}</span>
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
            onOpenQuote={(notes) => {
              if (notes) setDemoInput(notes);
              setMode(AppMode.EMERGENCY_QUOTE);
            }}
            onOpenDevilsAdvocate={(text) => handleOpenDevilsAdvocate(text || '', 'Translated Scope')}
          />
        )}
        {mode === AppMode.SITE_INTAKE && (
          <EmergencyIntakeView
            config={config}
            onConvertToQuote={() => setMode(AppMode.EMERGENCY_QUOTE)}
            onSendToTranslator={(notes) => {
              setDemoInput(notes);
              setMode(AppMode.TRANSLATOR);
            }}
            onOpenScanner={() => setMode(AppMode.ROOM_SCANNER)}
            isOffline={effectiveOffline}
          />
        )}
        {mode === AppMode.ROOM_SCANNER && (
          <RoomScannerView
            config={config}
            onNavigateToIntake={() => setMode(AppMode.SITE_INTAKE)}
            onNavigateToQuote={() => setMode(AppMode.EMERGENCY_QUOTE)}
            onRoomImported={() => setMode(AppMode.SITE_INTAKE)}
          />
        )}
        {mode === AppMode.EMERGENCY_QUOTE && (
          <OnSiteQuoteView
            config={config}
            onUpdateConfig={handleUpdateConfig}
            onOpenDevilsAdvocate={handleOpenDevilsAdvocate}
            onOpenTranslator={(notes) => {
              setDemoInput(notes);
              setMode(AppMode.TRANSLATOR);
            }}
            isOffline={effectiveOffline}
          />
        )}
        {mode === AppMode.DEVILS_ADVOCATE && (
          <DevilsAdvocateView
            config={config}
            initialQuoteText={devilsAdvocatePayload.text}
            initialClaimTitle={devilsAdvocatePayload.title}
            onOpenTranslator={() => setMode(AppMode.TRANSLATOR)}
            onOpenQuote={() => setMode(AppMode.EMERGENCY_QUOTE)}
          />
        )}
        {mode === AppMode.BATCH && (
          <BatchProcessorView
            config={config}
            onNavigateDashboard={() => setMode(AppMode.DASHBOARD)}
            onNavigateHistory={() => setMode(AppMode.HISTORY)}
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
            <div className="w-12 h-12 pt-1 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
                alt="Restore & Renew Icon"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain translate-y-0.5"
              />
            </div>
            <span>
              &copy; 2026 Restore &amp; Renew Insurance Auditor · Water · Mold · Fire · Storm
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              className="text-amber-700 hover:text-amber-900 font-semibold"
            >
              Offline Sync Center
            </button>
            <span className="text-slate-300">·</span>
            <span>
              ANSI/IICRC S500 · S520 · S700 &amp; Indiana Code IC 27-4-1.5 · Douglas&apos;s Oath
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;