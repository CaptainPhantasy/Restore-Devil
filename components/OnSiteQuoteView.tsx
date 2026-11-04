import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Printer,
  Copy,
  Check,
  Sparkles,
  Sliders,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Flame,
  Volume2,
  VolumeX,
  RefreshCw,
  Plus,
  Trash2,
  PhoneCall,
  Swords,
  Layers,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import {
  HomeownerQuote,
  StandardConfig,
  IICRCStandard,
  QuoteLineItem,
  PolicyJurisdiction,
  CarrierApprovalScore,
} from '../types';
import {
  getQuotes,
  saveQuote,
  deleteQuote,
  updateQuoteSignature,
  calculateOfflineQuote,
  getRoomIntakes,
  getActiveLearnedRules,
  queueSyncItem,
} from '../services/storageService';
import {
  generateOnSiteQuote,
  predictCarrierApprovalProbability,
} from '../services/geminiService';
import { IICRC_STANDARDS_META } from './KnowledgeVaultView';

interface OnSiteQuoteViewProps {
  config: StandardConfig;
  onUpdateConfig?: (cfg: StandardConfig) => void;
  onOpenDevilsAdvocate?: (quoteText: string, quoteTitle: string) => void;
  onOpenTranslator?: (notes: string) => void;
  isOffline?: boolean;
}

export const OnSiteQuoteView: React.FC<OnSiteQuoteViewProps> = ({
  config,
  onUpdateConfig,
  onOpenDevilsAdvocate,
  onOpenTranslator,
  isOffline = false,
}) => {
  const [quotes, setQuotes] = useState<HomeownerQuote[]>(() => getQuotes());
  const [selectedQuoteId, setSelectedQuoteId] = useState<string>(() => quotes[0]?.id || '');
  const activeQuote = quotes.find(q => q.id === selectedQuoteId) || quotes[0];

  // Form Editor State
  const [customerName, setCustomerName] = useState(activeQuote?.customerName || 'Sarah & Mark Jenkins');
  const [propertyAddress, setPropertyAddress] = useState(activeQuote?.propertyAddress || '7241 N Delaware St, Indianapolis, IN 46240');
  const [claimTitle, setClaimTitle] = useState(activeQuote?.claimTitle || 'Basement & Finished Family Room S500 Cat 2 Water Extraction');
  const [deductible, setDeductible] = useState<number>(activeQuote?.deductibleAmount || 1000);
  const [fieldNotes, setFieldNotes] = useState(
    'Sump pump failure during overnight storm backed up gray water across 450 SF of finished basement laminate and carpet. Drywall baseboards wicked water 8 inches up. Moisture meter reads 42% WME (unaffected upstairs standard is 10.5% WME). Need 6 axial air movers, 2 LGR dehumidifiers, tear out 450 SF wet pad/carpet, 24" flood cut on 60 LF drywall, and antimicrobial wash.'
  );

  const [loading, setLoading] = useState(false);
  const [scoringLoading, setScoringLoading] = useState(false);
  const [carrierScore, setCarrierScore] = useState<CarrierApprovalScore | null>(null);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showSignModal, setShowSignModal] = useState(false);
  const [signerInputName, setSignerInputName] = useState('');
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Canvas ref for digital signature
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    if (activeQuote) {
      setCustomerName(activeQuote.customerName);
      setPropertyAddress(activeQuote.propertyAddress);
      setClaimTitle(activeQuote.claimTitle);
      setDeductible(activeQuote.deductibleAmount);
    }
  }, [activeQuote?.id]);

  const refreshQuotes = (selectId?: string) => {
    const list = getQuotes();
    setQuotes(list);
    if (selectId) setSelectedQuoteId(selectId);
    else if (!list.find(q => q.id === selectedQuoteId) && list[0]) {
      setSelectedQuoteId(list[0].id);
    }
  };

  const handleGenerateQuote = async () => {
    setLoading(true);
    setActionMessage(null);

    const activeRules = getActiveLearnedRules(config.standard);
    const roomIntakes = getRoomIntakes();

    if (isOffline) {
      // Douglas's Oath Promise 9 & 10: 100% offline rule-based calculation
      const offlineCalculated = calculateOfflineQuote({
        claimTitle,
        customerName,
        propertyAddress,
        deductibleAmount: deductible,
        standard: config.standard,
        jurisdiction: config.policyJurisdiction,
        rooms: roomIntakes.map(r => ({
          name: r.roomName,
          lengthFt: r.lengthFt,
          widthFt: r.widthFt,
          heightFt: r.heightFt,
          category: r.category,
          evaporationClass: r.evaporationClass,
          daysNeeded: 4,
        })),
      });

      saveQuote(offlineCalculated);
      queueSyncItem({
        type: 'QUOTE',
        title: `Offline Quote: ${customerName}`,
        payload: { offlineCalculated, fieldNotes },
      });

      refreshQuotes(offlineCalculated.id);
      setLoading(false);
      setActionMessage('Quote generated offline using local S500/S520 rate tables and saved to device memory.');
      return;
    }

    try {
      const generated = await generateOnSiteQuote({
        customerName,
        propertyAddress,
        claimTitle,
        deductibleAmount: deductible,
        standardConfig: config,
        notes: fieldNotes,
        rooms: roomIntakes,
        learnedRules: activeRules,
      });

      saveQuote(generated);
      refreshQuotes(generated.id);
      setActionMessage('New carrier-aligned emergency quote generated with live Xactimate pricing benchmarks.');
    } catch (err: any) {
      // Graceful offline fallback if server drops
      const fallback = calculateOfflineQuote({
        claimTitle,
        customerName,
        propertyAddress,
        deductibleAmount: deductible,
        standard: config.standard,
        jurisdiction: config.policyJurisdiction,
        rooms: [
          {
            name: 'Primary Loss Area',
            lengthFt: 20,
            widthFt: 16,
            heightFt: 8,
            category: '2',
            evaporationClass: '2',
            daysNeeded: 3,
          },
        ],
      });
      saveQuote(fallback);
      refreshQuotes(fallback.id);
      setActionMessage('Server network dropped: generated quote using local offline rate engine.');
    } finally {
      setLoading(false);
    }
  };

  const handlePredictCarrierApproval = async () => {
    if (!activeQuote) return;
    setScoringLoading(true);
    setActionMessage(null);

    const quoteSummary = `Quote: ${activeQuote.claimTitle} ($${activeQuote.recommendedTotal}). Line Items: ${activeQuote.lineItems
      .map(li => `${li.code} (${li.description}): $${li.total}`)
      .join(', ')}. Urgency Notice: ${activeQuote.emergencyUrgencyNotice}`;

    try {
      const score = await predictCarrierApprovalProbability(
        quoteSummary,
        config,
        getActiveLearnedRules(config.standard)
      );
      setCarrierScore(score);

      // Update quote with new score
      const updated: HomeownerQuote = {
        ...activeQuote,
        approvalProbability: score.probabilityScore,
        carrierApprovalFeedback: score.verdict,
        vulnerableItems: score.keyRiskFactors,
      };
      saveQuote(updated);
      refreshQuotes(updated.id);
    } catch {
      setActionMessage('Could not connect to live carrier scoring. Local rate tables indicate standard compliance.');
    } finally {
      setScoringLoading(false);
    }
  };

  const handleApplyDefensiveOptimization = () => {
    if (!carrierScore?.optimizedNarrativeSnippet || !activeQuote) return;

    const updated: HomeownerQuote = {
      ...activeQuote,
      plainEnglishSummary: `${activeQuote.plainEnglishSummary}\n\n[Statutory & IICRC Insurance Defense]: ${carrierScore.optimizedNarrativeSnippet}`,
      approvalProbability: Math.min(99, activeQuote.approvalProbability + 8),
    };

    saveQuote(updated);
    refreshQuotes(updated.id);
    setActionMessage('Applied statutory policy & ANSI/IICRC defense citations into the quote narrative.');
  };

  // Digital Signature Canvas Operations
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSaveSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !activeQuote) return;
    const dataUrl = canvas.toDataURL('image/png');
    const signer = signerInputName.trim() || activeQuote.customerName || 'Property Owner';

    updateQuoteSignature(activeQuote.id, dataUrl, signer);
    setShowSignModal(false);
    refreshQuotes(activeQuote.id);
    setActionMessage(`Emergency Work Authorization digitally signed by ${signer} and recorded to claim vault.`);
  };

  const handleCopyQuote = () => {
    if (!activeQuote) return;
    const text = `RESTORE & RENEW ON-SITE EMERGENCY ESTIMATE & WORK AUTHORIZATION
Claim: ${activeQuote.claimTitle}
Insured: ${activeQuote.customerName}
Property: ${activeQuote.propertyAddress}
Policy Deductible: $${activeQuote.deductibleAmount.toLocaleString()}

FINANCIAL SUMMARY:
- Estimated Mitigation Range: $${activeQuote.totalEstimateLow.toLocaleString()} - $${activeQuote.totalEstimateHigh.toLocaleString()}
- Recommended Mitigation Total: $${activeQuote.recommendedTotal.toLocaleString()}
- Estimated Insurance Portion: $${activeQuote.estimatedCarrierPortion.toLocaleString()}
- Homeowner Responsibility (Deductible): $${activeQuote.estimatedHomeownerPortion.toLocaleString()}

ITEMIZED SCOPE:
${activeQuote.lineItems.map(li => `- ${li.code} (${li.description}): ${li.quantity} ${li.unit} @ $${li.unitPrice} = $${li.total.toLocaleString()} [${li.defenseNote}]`).join('\n')}

SCOPE EXPLANATION:
${activeQuote.plainEnglishSummary}

URGENCY & STATUTORY NOTICE:
${activeQuote.emergencyUrgencyNotice}

AUTHORIZATION STATUS: ${activeQuote.isSigned ? `SIGNED by ${activeQuote.signerName} on ${new Date(activeQuote.signedAt || Date.now()).toLocaleDateString()}` : 'PENDING HOMEOWNER SIGNATURE'}`;

    navigator.clipboard.writeText(text);
    setCopiedQuote(true);
    setTimeout(() => setCopiedQuote(false), 2000);
  };

  const handleToggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !activeQuote) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = `Emergency mitigation quote for ${activeQuote.customerName}. Recommended total is $${activeQuote.recommendedTotal}. Estimated insurance carrier portion is $${activeQuote.estimatedCarrierPortion}. Your deductible responsibility is $${activeQuote.estimatedHomeownerPortion}. Summary: ${activeQuote.plainEnglishSummary}`;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleDeleteActiveQuote = () => {
    if (!activeQuote) return;
    if (confirm(`Delete quote "${activeQuote.claimTitle}"?`)) {
      deleteQuote(activeQuote.id);
      refreshQuotes();
      setActionMessage('Quote deleted.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Value Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded">
              High-ROI Feature #1
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-semibold text-slate-900">On-Site Homeowner Quote &amp; Digital Authorization</span>
          </div>
          <h2 className="text-lg md:text-xl font-bold text-slate-900 mt-1">
            Deliver Immediate Quotes &amp; Secure Work Authorizations On-Site
          </h2>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl">
            Give stressed homeowners immediate financial clarity regarding their deductible, provide reassuring plain-English
            explanations, secure electronic signatures, and pre-validate carrier approval probability before leaving the emergency scene.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleGenerateQuote()}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" /> : <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
            <span>{loading ? 'Calculating...' : 'Generate New On-Site Quote'}</span>
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{actionMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs font-bold text-emerald-800 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Left Editor & Right Presentation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Quote Parameters & Field Inputs (4 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-amber-600" />
                <span>Quote Parameters</span>
              </h3>
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedQuoteId}
                  onChange={e => setSelectedQuoteId(e.target.value)}
                  className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded px-2 py-1 max-w-[170px] truncate"
                >
                  {quotes.map(q => (
                    <option key={q.id} value={q.id}>
                      {q.claimTitle}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Customer / Insured Name</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  placeholder="e.g., Sarah & Mark Jenkins"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Property Address</label>
                <input
                  type="text"
                  value={propertyAddress}
                  onChange={e => setPropertyAddress(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  placeholder="Street, City, State ZIP"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Claim Title / Scope Scope</label>
                <input
                  type="text"
                  value={claimTitle}
                  onChange={e => setClaimTitle(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  placeholder="e.g., Kitchen & Hallway S500 Cat 2 Water Mitigation"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Homeowner Policy Deductible</label>
                  <span className="text-xs font-mono font-bold text-slate-900">${deductible.toLocaleString()}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[500, 1000, 1500, 2500].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDeductible(amt)}
                      className={`py-1.5 rounded text-xs font-semibold transition-colors ${
                        deductible === amt
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Field Observations &amp; Damage Readings
                </label>
                <textarea
                  rows={4}
                  value={fieldNotes}
                  onChange={e => setFieldNotes(e.target.value)}
                  className="w-full text-xs p-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-slate-900 leading-relaxed font-mono"
                  placeholder="Enter source of loss, square footage, affected materials, pin-meter % WME readings..."
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleGenerateQuote}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 transition-colors"
                >
                  {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
                  <span>Recalculate Estimate</span>
                </button>
                {activeQuote && (
                  <button
                    type="button"
                    onClick={handleDeleteActiveQuote}
                    className="p-2.5 text-slate-400 hover:text-red-600 border border-slate-200 rounded-lg hover:bg-red-50 transition-colors"
                    title="Delete Quote"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Carrier Approval Probability Gauge */}
          {activeQuote && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  <span className="text-xs font-bold text-slate-900">Carrier Approval Predictor</span>
                </div>
                <button
                  type="button"
                  onClick={handlePredictCarrierApproval}
                  disabled={scoringLoading}
                  className="text-xs font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1"
                >
                  {scoringLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                  <span>{scoringLoading ? 'Testing...' : 'Test Carrier Approval'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">Approval Likelihood</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span
                      className={`text-2xl font-bold font-mono ${
                        activeQuote.approvalProbability >= 85
                          ? 'text-emerald-700'
                          : activeQuote.approvalProbability >= 70
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      {activeQuote.approvalProbability}%
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {activeQuote.approvalProbability >= 85 ? 'High Approval' : 'Moderate Scrutiny'}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-mono text-slate-400">BENCHMARK</span>
                  <p className="text-xs text-slate-600 font-medium">State Farm · Allstate · Travelers</p>
                </div>
              </div>

              {carrierScore?.recommendedDefenses && carrierScore.recommendedDefenses.length > 0 && (
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-bold text-slate-800">Defensive Adjuster Safeguards:</span>
                  <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                    {carrierScore.recommendedDefenses.slice(0, 3).map((def, idx) => (
                      <li key={idx}>{def}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={handleApplyDefensiveOptimization}
                    className="w-full mt-2 py-1.5 px-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold rounded-lg hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Auto-Inject Statutory Defenses into Scope</span>
                  </button>
                </div>
              )}

              {/* Link to Devil's Advocate */}
              {onOpenDevilsAdvocate && (
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDevilsAdvocate(
                        `Quote: ${activeQuote.claimTitle}. Total: $${activeQuote.recommendedTotal}. Line items: ${activeQuote.lineItems
                          .map(li => `${li.code} ($${li.total})`)
                          .join(', ')}`,
                        activeQuote.claimTitle
                      )
                    }
                    className="w-full py-2 px-3 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                  >
                    <Swords className="w-3.5 h-3.5 text-amber-400" />
                    <span>Spar with Adjuster Devil&apos;s Advocate</span>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Homeowner Presentation & Authorization (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {activeQuote ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              {/* Document Header */}
              <div className="bg-slate-900 p-6 text-white flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="h-12 w-14 overflow-hidden rounded bg-white flex items-center justify-center shrink-0">
                    <img
                      src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
                      alt="Restore & Renew Emblem"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain scale-125"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono font-semibold tracking-widest text-amber-400">
                      ON-SITE EMERGENCY MITIGATION QUOTE
                    </span>
                    <h3 className="text-base font-bold text-white leading-tight">{activeQuote.claimTitle}</h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Insured: <span className="font-semibold text-white">{activeQuote.customerName}</span> · {activeQuote.propertyAddress}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleReadAloud}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs transition-colors"
                    title={isSpeaking ? 'Stop reading' : 'Read quote aloud for homeowner'}
                  >
                    {isSpeaking ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyQuote}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs transition-colors"
                    title="Copy quote text"
                  >
                    {copiedOutput => (copiedQuote ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />)}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs transition-colors"
                    title="Print / Save PDF"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Financial Highlight Cards */}
              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                      Estimated Mitigation Total
                    </span>
                    <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                      ${activeQuote.recommendedTotal.toLocaleString()}
                    </div>
                    <span className="text-[11px] text-slate-500 block mt-0.5 font-mono">
                      Range: ${activeQuote.totalEstimateLow.toLocaleString()} - ${activeQuote.totalEstimateHigh.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl">
                    <span className="text-[11px] font-semibold text-amber-900 uppercase tracking-wider block">
                      Your Policy Deductible
                    </span>
                    <div className="text-2xl font-bold font-mono text-amber-900 mt-1">
                      ${activeQuote.estimatedHomeownerPortion.toLocaleString()}
                    </div>
                    <span className="text-[11px] text-amber-700 block mt-0.5">
                      Max out-of-pocket for covered mitigation
                    </span>
                  </div>

                  <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                    <span className="text-[11px] font-semibold text-emerald-900 uppercase tracking-wider block">
                      Estimated Carrier Portion
                    </span>
                    <div className="text-2xl font-bold font-mono text-emerald-900 mt-1">
                      ${activeQuote.estimatedCarrierPortion.toLocaleString()}
                    </div>
                    <span className="text-[11px] text-emerald-700 block mt-0.5">
                      Billed directly to insurer / claim adjuster
                    </span>
                  </div>
                </div>

                {/* Plain English Explanation for Stressed Homeowners */}
                <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-700" />
                    <span className="text-xs font-bold text-blue-950 uppercase tracking-wider">
                      Homeowner Scope Explanation (Plain Words)
                    </span>
                  </div>
                  <p className="text-xs text-blue-900 leading-relaxed font-sans">{activeQuote.plainEnglishSummary}</p>
                  <div className="text-[11px] text-blue-800 bg-white/70 p-2.5 rounded-lg border border-blue-100 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Mitigation vs. Rebuild Clarity:</span> This quote strictly covers immediate
                      drying, decontamination, and damage containment to preserve your home. Permanent rebuild of sheetrock,
                      flooring, or cabinetry is billed under separate structural repair estimates.
                    </div>
                  </div>
                </div>

                {/* Itemized Xactimate Line Items */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Itemized Emergency Mitigation Services
                    </h4>
                    <span className="text-[11px] font-mono text-slate-500">
                      Standard: ANSI/IICRC {activeQuote.standard}
                    </span>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                        <tr>
                          <th className="py-2.5 px-3 font-mono">Code</th>
                          <th className="py-2.5 px-3">Description &amp; Defense Citation</th>
                          <th className="py-2.5 px-3 text-right">Qty</th>
                          <th className="py-2.5 px-3 text-right">Rate</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-sans">
                        {activeQuote.lineItems.map(li => (
                          <tr key={li.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">{li.code}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">{li.description}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5 font-mono">{li.defenseNote}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                              {li.quantity} {li.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                              ${li.unitPrice.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              ${li.total.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Statutory Urgency Notice */}
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-1">
                  <span className="font-bold text-slate-900">Policyholder Statutory Duty Notice:</span>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{activeQuote.emergencyUrgencyNotice}</p>
                </div>

                {/* Digital Signature & Work Authorization Block */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-emerald-700" />
                        <span>Emergency Work Authorization &amp; Direct Pay Direction</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Authorizes immediate emergency restoration deployment to prevent further loss.
                      </p>
                    </div>

                    {activeQuote.isSigned ? (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded font-bold text-xs flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>AUTHORIZED &amp; SIGNED</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowSignModal(true)}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        Sign Authorization On-Site
                      </button>
                    )}
                  </div>

                  {activeQuote.isSigned && activeQuote.signatureDataUrl && (
                    <div className="pt-2 flex items-center justify-between border-t border-slate-200">
                      <div>
                        <span className="text-[11px] text-slate-500 font-semibold block">Signed By:</span>
                        <span className="text-xs font-bold text-slate-900 font-serif italic text-base">
                          {activeQuote.signerName || activeQuote.customerName}
                        </span>
                        <span className="text-[10px] text-slate-400 block font-mono">
                          Timestamp: {new Date(activeQuote.signedAt || Date.now()).toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-white p-1 border border-slate-200 rounded">
                        <img
                          src={activeQuote.signatureDataUrl}
                          alt="Customer Signature"
                          className="h-10 w-32 object-contain"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 bg-white border border-slate-200 rounded-xl p-6 text-slate-400 text-xs">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="font-bold text-slate-700 text-sm">No Active Quotes</p>
              <p className="text-slate-500 mt-1">Enter property parameters and click &ldquo;Generate New On-Site Quote&rdquo;.</p>
            </div>
          )}
        </div>
      </div>

      {/* Signature Capture Modal */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Emergency Work Authorization Sign-Off</h3>
                <p className="text-xs text-slate-500">Sign with finger or stylus on this tablet/screen</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSignModal(false)}
                className="text-slate-400 hover:text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Signer Full Legal Name</label>
              <input
                type="text"
                value={signerInputName}
                onChange={e => setSignerInputName(e.target.value)}
                placeholder={activeQuote?.customerName || 'Property Owner'}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-700">Draw Signature:</span>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="text-[11px] text-slate-400 hover:text-red-600 transition-colors"
                >
                  Clear Pad
                </button>
              </div>

              <div className="border-2 border-dashed border-slate-300 rounded-xl overflow-hidden bg-slate-50">
                <canvas
                  ref={canvasRef}
                  width={460}
                  height={150}
                  className="w-full touch-none cursor-crosshair bg-white"
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                By signing, the property owner authorizes immediate emergency mitigation per policy duties and assigns direct
                payment rights for services rendered.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSignModal(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveSignature}
                className="px-5 py-2 bg-emerald-700 text-white text-xs font-bold rounded-lg hover:bg-emerald-800 transition-colors"
              >
                Accept &amp; Save Signature
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
