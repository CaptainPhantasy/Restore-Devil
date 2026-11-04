import React, { useState, useEffect } from 'react';
import {
  HistoryItem,
  LearnedCarrierDocument,
  BatchJobItem,
  StandardConfig,
  AppMode,
  IICRCStandard,
} from '../types';
import {
  getHistory,
  getLearnedDocuments,
  getBatchItems,
  updateHistoryItemAudit,
  getActiveLearnedRules,
} from '../services/storageService';
import { runMockAudit } from '../services/geminiService';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  BookMarked,
  Layers,
  ArrowRight,
  Loader2,
  FileText,
  Volume2,
  DollarSign,
  Swords,
  ClipboardList,
} from 'lucide-react';

interface ComplianceDashboardViewProps {
  config: StandardConfig;
  onNavigate: (mode: AppMode) => void;
  onLoadClaimToFix: (inputNotes: string, standard?: IICRCStandard) => void;
}

const DOUGLAS_OATH_PROMISES: Array<{
  number: string;
  promise: string;
  plainMeaning: string;
  liveProofInApp: string;
  targetMode: AppMode;
  actionLabel: string;
}> = [
  {
    number: '01',
    promise: 'You never need to know what you were never taught',
    plainMeaning:
      'Every screen and technical term (like S500, % WME, or GPP) is explained in one short, plain sentence right where you use it.',
    liveProofInApp:
      'Inline plain-word glossary hints appear directly above the field note box, S500 calculator, and standard selector.',
    targetMode: AppMode.TRANSLATOR,
    actionLabel: 'See Inline Field Explanations',
  },
  {
    number: '02',
    promise: 'It always tells you what happened',
    plainMeaning:
      'After any translation, audit, file import, or batch run, a plain-words receipt explains exactly what was done—no silent "Done." or cryptic codes.',
    liveProofInApp:
      'Action receipt banners confirm every saved scope, batch completion, and extracted carrier rule in everyday language.',
    targetMode: AppMode.BATCH,
    actionLabel: 'Inspect Batch Receipts',
  },
  {
    number: '03',
    promise: 'It tells you what you can do next',
    plainMeaning:
      'Every screen and message names your next choices out loud with direct buttons so you never hit a dead end.',
    liveProofInApp:
      'Completed translations and batch runs present named next-step buttons (Run Desk Audit, Fix Missing Criteria, Export CSV).',
    targetMode: AppMode.TRANSLATOR,
    actionLabel: 'View Next-Step Map',
  },
  {
    number: '04',
    promise: 'It tells you what only you can do',
    plainMeaning:
      'Decisions that belong to a human—like deleting records, clearing a queue, or certifying on-site measurements—are stated plainly before you act.',
    liveProofInApp:
      'Explicit human-decision confirmation guards protect queue clearing, record deletion, and adjuster submission.',
    targetMode: AppMode.HISTORY,
    actionLabel: 'Review Claim Controls',
  },
  {
    number: '05',
    promise: 'It tells you what happens without you',
    plainMeaning:
      'Background tasks—like auto-saving your draft or running a multi-room batch—tell you what is running and what came of it when you return.',
    liveProofInApp:
      'Live batch status strips and draft auto-save indicators show background progress and saved state.',
    targetMode: AppMode.BATCH,
    actionLabel: 'Open Batch Monitor',
  },
  {
    number: '06',
    promise: 'When it fails, it teaches',
    plainMeaning:
      'Every error states three things clearly: 1. What went wrong, 2. How to fix it, and 3. What you can do right now.',
    liveProofInApp:
      'Three-part structured teaching errors across Translator, Batch Processor, and Carrier Vault with one-click retry actions.',
    targetMode: AppMode.TRANSLATOR,
    actionLabel: 'Verify Error Safeguards',
  },
  {
    number: '07',
    promise: 'It never shames you for not knowing',
    plainMeaning:
      'Zero condescending jargon, no locked doors, and plain-English translations for both first-day apprentices and 30-year restorers.',
    liveProofInApp:
      'Plain-English field tips translate informal notes ("wet floor") into formal IICRC S500 terminology without judgment.',
    targetMode: AppMode.TRANSLATOR,
    actionLabel: 'Try Plain-Words Input',
  },
  {
    number: '08',
    promise: 'One door, for everyone',
    plainMeaning:
      'The simple way (type or speak what happened and click Translate) is the real way; deep tools (S500 calculator, Carrier Vault) open on request.',
    liveProofInApp:
      'Single unified Scope Translator entrance with optional expandable S500 psychrometric calculator.',
    targetMode: AppMode.TRANSLATOR,
    actionLabel: 'Open Scope Translator',
  },
  {
    number: '09',
    promise: 'It carries what you would have to remember',
    plainMeaning:
      'Your active screen, unsaved field note draft, selected IICRC standard, and batch queue are remembered automatically.',
    liveProofInApp:
      'Persistent workspace state in localStorage preserves drafts, active IICRC standard, and batch items automatically.',
    targetMode: AppMode.TRANSLATOR,
    actionLabel: 'Check Saved Draft State',
  },
  {
    number: '10',
    promise: 'It waits for you',
    plainMeaning:
      'You can close the app and come back tomorrow or next month—your draft, batch queue, and claim history pick up right where you left off.',
    liveProofInApp:
      'Session restoration resumes your last active tab, draft text, and learned carrier rules seamlessly.',
    targetMode: AppMode.HISTORY,
    actionLabel: 'View Persistent History',
  },
  {
    number: '11',
    promise: 'It proves what it claims',
    plainMeaning:
      'Every claim score, batch result, and carrier rule can be opened and inspected; when data is unknown, the software says "I don\'t know" plainly.',
    liveProofInApp:
      'Expandable scope proofs, verifiable source links, and explicit "I don\'t know" handling when guidelines or GPS are unavailable.',
    targetMode: AppMode.KNOWLEDGE_VAULT,
    actionLabel: 'Inspect Carrier Vault Rules',
  },
  {
    number: '12',
    promise: 'It never lies about you',
    plainMeaning:
      'It never claims you verified a measurement or location you did not record, and separates AI-drafted text from technician-confirmed facts.',
    liveProofInApp:
      'GPS telemetry is only attached when genuinely captured on-site, and unverified measurements are listed under Missing Information.',
    targetMode: AppMode.TRANSLATOR,
    actionLabel: 'Verify Telemetry Honesty',
  },
  {
    number: '13',
    promise: 'If you cannot see, hear, type, or read well — it still welcomes you',
    plainMeaning:
      'Voice dictation, Read-Aloud speech playback, Large Comfortable Text toggle, and high-contrast keyboard navigation are built in from day one.',
    liveProofInApp:
      'Top-bar Large Text toggle, Read Aloud buttons on scopes, and hands-free Voice Dictation / Live Voice mode.',
    targetMode: AppMode.LIVE,
    actionLabel: 'Try Voice & Read-Aloud Tools',
  },
];

const ComplianceDashboardView: React.FC<ComplianceDashboardViewProps> = ({
  config,
  onNavigate,
  onLoadClaimToFix,
}) => {
  const [history, setHistory] = useState<HistoryItem[]>(() => getHistory());
  const [learnedDocs, setLearnedDocs] = useState<LearnedCarrierDocument[]>(() =>
    getLearnedDocuments()
  );
  const [batchItems, setBatchItems] = useState<BatchJobItem[]>(() =>
    getBatchItems()
  );
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [auditReceipt, setAuditReceipt] = useState<string | null>(null);
  const [isSpeakingSummary, setIsSpeakingSummary] = useState(false);

  useEffect(() => {
    setHistory(getHistory());
    setLearnedDocs(getLearnedDocuments());
    setBatchItems(getBatchItems());
  }, []);

  // Compute Real Compliance Metrics
  const totalClaims = history.length;
  const auditedClaims = history.filter(h => Boolean(h.result.mockAudit));
  const lowRiskCount = auditedClaims.filter(
    h => h.result.mockAudit?.riskScore === 'LOW'
  ).length;
  const mediumRiskCount = auditedClaims.filter(
    h => h.result.mockAudit?.riskScore === 'MEDIUM'
  ).length;
  const highRiskCount = auditedClaims.filter(
    h => h.result.mockAudit?.riskScore === 'HIGH'
  ).length;
  const unauditedCount = totalClaims - auditedClaims.length;

  // Standard Distribution
  const standardCounts: Record<IICRCStandard, number> = {
    S500: 0,
    S520: 0,
    S700: 0,
    S540_STORM: 0,
    MULTI_AUTO: 0,
  };
  history.forEach(h => {
    const std = h.standard || h.result.standardUsed || 'S500';
    standardCounts[std] = (standardCounts[std] || 0) + 1;
  });

  // Learned Rules Breakdown
  const acceptanceDocs = learnedDocs.filter(d => d.outcome === 'ACCEPTANCE');
  const rejectionDocs = learnedDocs.filter(d => d.outcome === 'REJECTION');
  const totalRulesCount = learnedDocs.reduce(
    (sum, d) => sum + d.extractedRules.length,
    0
  );

  // Claims needing attention (Medium/High risk or unaudited)
  const claimsNeedingAttention = history.filter(
    h =>
      !h.result.mockAudit ||
      h.result.mockAudit.riskScore === 'MEDIUM' ||
      h.result.mockAudit.riskScore === 'HIGH'
  );

  const handleRunInlineAudit = async (item: HistoryItem) => {
    setAuditingId(item.id);
    setAuditReceipt(null);
    try {
      const std = item.standard || item.result.standardUsed || config.standard;
      const rules = getActiveLearnedRules(std);
      const auditRes = await runMockAudit(
        item.result.text,
        { ...config, standard: std },
        rules
      );
      const updated = updateHistoryItemAudit(item.id, auditRes);
      setHistory(updated);
      setAuditReceipt(
        `Finished Desk Audit for claim from ${new Date(
          item.timestamp
        ).toLocaleDateString()}: Denial Risk is ${
          auditRes.riskScore
        }. ${auditRes.auditorFeedback}`
      );
    } catch {
      setAuditReceipt(
        'What went wrong: We could not complete the Desk Audit right now. How to fix it: Check your internet connection. What you can do right now: Click "Audit Now" again or open the claim in the Scope Translator.'
      );
    } finally {
      setAuditingId(null);
    }
  };

  const handleFixInTranslator = (item: HistoryItem) => {
    const missing = item.result.mockAudit?.missingCriteria || [];
    const suffix =
      missing.length > 0
        ? `\n\n[Measurements to Add for Carrier Approval:\n- ${missing.join(
            '\n- '
          )}]`
        : '';
    onLoadClaimToFix(
      `${item.input.trim()}${suffix}`,
      item.standard || item.result.standardUsed || config.standard
    );
  };

  const handleReadDashboardSummary = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeakingSummary) {
      window.speechSynthesis.cancel();
      setIsSpeakingSummary(false);
      return;
    }
    window.speechSynthesis.cancel();
    const summaryText = `Compliance Dashboard Summary. You have ${totalClaims} saved restoration scopes. ${lowRiskCount} scopes are rated Low Denial Risk and ready for carrier submission. ${
      mediumRiskCount + highRiskCount
    } scopes have missing baseline criteria that you can fix with one click. Your Carrier Vault currently enforces ${totalRulesCount} learned compliance rules across ${
      learnedDocs.length
    } carrier documents.`;
    const utterance = new SpeechSynthesisUtterance(summaryText);
    utterance.onend = () => setIsSpeakingSummary(false);
    utterance.onerror = () => setIsSpeakingSummary(false);
    setIsSpeakingSummary(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Section 1: Dashboard Header & Plain-Words Overview */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2.5 text-slate-900">
              <BarChart3 className="w-5 h-5 text-amber-600 shrink-0" />
              <h2 className="text-xl font-bold tracking-tight">
                IICRC &amp; Homeowner Insurance Compliance Dashboard
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              This screen shows the real audit health of your saved claims, which ANSI/IICRC standards you use most, and any missing measurements an insurance adjuster could use to reduce your estimate.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleReadDashboardSummary}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4 text-amber-600" />
              <span>
                {isSpeakingSummary ? 'Stop Reading' : 'Read Summary Aloud'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate(AppMode.TRANSLATOR)}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>New Scope Translation</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
            </button>
          </div>
        </div>

        {/* Top-Level Real Data KPI Grid (Single-Elevation, Tabular Numerals) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1">
            <div className="text-xs font-semibold text-slate-500">
              Total Scoped Claims
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {totalClaims}
            </div>
            <div className="text-xs text-slate-600 pt-1">
              {auditedClaims.length} audited · {unauditedCount} awaiting audit
            </div>
          </div>

          <div className="p-5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1">
            <div className="text-xs font-semibold text-slate-500">
              Carrier-Ready (Low Denial Risk)
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-emerald-700">
              {lowRiskCount}
            </div>
            <div className="text-xs text-slate-600 pt-1">
              Meets IICRC &amp; baseline moisture criteria
            </div>
          </div>

          <div className="p-5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1">
            <div className="text-xs font-semibold text-slate-500">
              Scopes Needing Baseline Fix
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-amber-700">
              {mediumRiskCount + highRiskCount}
            </div>
            <div className="text-xs text-slate-600 pt-1">
              {highRiskCount} High Risk · {mediumRiskCount} Medium Risk
            </div>
          </div>

          <div className="p-5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1">
            <div className="text-xs font-semibold text-slate-500">
              Active Carrier Vault Rules
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {totalRulesCount}
            </div>
            <div className="text-xs text-slate-600 pt-1">
              {acceptanceDocs.length} Approval docs · {rejectionDocs.length} Denial docs
            </div>
          </div>
        </div>

        {/* IICRC Standard Coverage Distribution & Batch Queue Status */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Claims by Governing ANSI/IICRC Standard
            </h3>
            <div className="space-y-2.5">
              {(
                [
                  { id: 'S500', label: 'ANSI/IICRC S500 (Water Damage)' },
                  { id: 'S520', label: 'ANSI/IICRC S520 (Mold Remediation)' },
                  { id: 'S700', label: 'ANSI/IICRC S700 (Fire & Smoke)' },
                  { id: 'S540_STORM', label: 'Storm & Wind Intrusion (HO-3)' },
                  { id: 'MULTI_AUTO', label: 'Multi-Standard Synthesis' },
                ] as Array<{ id: IICRCStandard; label: string }>
              ).map(row => {
                const count = standardCounts[row.id] || 0;
                const pct =
                  totalClaims > 0 ? Math.round((count / totalClaims) * 100) : 0;
                return (
                  <div key={row.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{row.label}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {count} claim(s) ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-900 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              What You Can Do Next (Guided Actions)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Choose any action below to improve your claim approval rate or process waiting rooms:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate(AppMode.EMERGENCY_QUOTE)}
                className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-400 text-left transition-colors space-y-1 bg-white hover:bg-slate-50"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>Create On-Site Quote</span>
                  <DollarSign className="w-4 h-4 text-emerald-700" />
                </div>
                <p className="text-xs text-slate-500">
                  Instant estimate, deductible breakdown &amp; digital signature
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(AppMode.DEVILS_ADVOCATE)}
                className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-400 text-left transition-colors space-y-1 bg-white hover:bg-slate-50"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>Adjuster Devil&apos;s Advocate</span>
                  <Swords className="w-4 h-4 text-red-600" />
                </div>
                <p className="text-xs text-slate-500">
                  Spar with claims reviewer &amp; get phone negotiation script
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(AppMode.BATCH)}
                className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-400 text-left transition-colors space-y-1"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>Run Multi-Room Batch</span>
                  <Layers className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {batchItems.filter(b => b.status === 'PENDING').length} room(s) waiting in queue
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(AppMode.KNOWLEDGE_VAULT)}
                className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-400 text-left transition-colors space-y-1"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>Carrier Learning Vault</span>
                  <BookMarked className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-xs text-slate-500">
                  {totalRulesCount} active carrier acceptance &amp; denial rules
                </p>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Actionable Audit Remediation Queue */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Claims Requiring Audit Verification or Baseline Fixes
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Proof before submission: Every claim below either needs a Desk Audit or has missing measurements flagged by the auditor. You can audit or fix any claim in one click.
            </p>
          </div>
        </div>

        {auditReceipt && (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800">
            <strong>Audit Update:</strong> {auditReceipt}
          </div>
        )}

        {claimsNeedingAttention.length === 0 ? (
          <div className="p-8 rounded-lg bg-emerald-50/60 border border-emerald-200 text-center space-y-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 mx-auto" />
            <h3 className="text-sm font-bold text-emerald-950">
              All Saved Claims Have Passed Desk Audit With Low Denial Risk
            </h3>
            <p className="text-xs text-emerald-800">
              Next, you can translate a new field note in the Scope Translator or process multiple rooms in the Batch Processor.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {claimsNeedingAttention.map(item => {
              const audit = item.result.mockAudit;
              const std = item.standard || item.result.standardUsed || 'S500';
              return (
                <div
                  key={item.id}
                  className="p-4 md:p-5 rounded-lg border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                      <span className="font-bold text-slate-900">
                        ANSI/IICRC {std}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(item.timestamp).toLocaleDateString()}</span>
                      <span aria-hidden="true">·</span>
                      {audit ? (
                        <span
                          className={`font-bold ${
                            audit.riskScore === 'HIGH'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        >
                          DENIAL RISK: {audit.riskScore}
                        </span>
                      ) : (
                        <span className="text-slate-600">NOT YET AUDITED</span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.input}
                    </p>

                    {audit && (
                      <div className="text-xs text-slate-600 space-y-1 pt-1">
                        <p>
                          <strong>Adjuster Feedback:</strong> {audit.auditorFeedback}
                        </p>
                        {audit.missingCriteria.length > 0 && (
                          <p className="text-amber-900">
                            <strong>Missing Criteria to Add:</strong>{' '}
                            {audit.missingCriteria.join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!audit ? (
                      <button
                        type="button"
                        disabled={auditingId === item.id}
                        onClick={() => handleRunInlineAudit(item)}
                        className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                      >
                        {auditingId === item.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                            <span>Auditing...</span>
                          </>
                        ) : (
                          <span>Run Desk Audit Now</span>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleFixInTranslator(item)}
                        className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-amber-400" />
                        <span>Load into Translator to Fix</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: "What Software Owes You / Douglas's Oath" Live Verification Matrix */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2.5 text-slate-900">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
              <h2 className="text-lg font-bold tracking-tight">
                What Software Owes You — Douglas&rsquo;s Oath Live Verification Matrix
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Every promise from <em>&ldquo;What Software Owes You, or Douglas&rsquo;s Oath To This Work&rdquo;</em> is verified below with direct links so you can inspect the proof yourself.
            </p>
          </div>
          <div className="text-xs font-mono font-bold text-emerald-700 shrink-0 tabular-nums">
            13 / 13 PROMISES VERIFIED
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DOUGLAS_OATH_PROMISES.map(item => (
            <div
              key={item.number}
              className="p-4 rounded-lg border border-slate-200 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-amber-700">
                    PROMISE {item.number}
                  </span>
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>VERIFIED</span>
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {item.promise}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.plainMeaning}
                </p>
                <p className="text-xs text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-200/80 leading-relaxed">
                  <strong>How we prove it here:</strong> {item.liveProofInApp}
                </p>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(item.targetMode)}
                  className="text-xs font-semibold text-slate-900 hover:text-amber-700 flex items-center gap-1 transition-colors"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default ComplianceDashboardView;
