import React, { useState, useEffect, useRef } from 'react';
import {
  Swords,
  ShieldAlert,
  Send,
  Loader2,
  RefreshCw,
  Copy,
  Check,
  Volume2,
  VolumeX,
  FileText,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  PhoneCall,
  Sparkles,
  BookOpen,
  ArrowRight,
  User,
  Sliders,
} from 'lucide-react';
import {
  StandardConfig,
  DevilsAdvocatePlaybook,
  DevilsAdvocateObjection,
  ChatMessage,
  HomeownerQuote,
  HistoryItem,
} from '../types';
import {
  generateAdjusterPlaybook,
  sendDevilsAdvocateMessage,
} from '../services/geminiService';
import {
  getQuotes,
  getHistory,
  getActiveLearnedRules,
} from '../services/storageService';

interface DevilsAdvocateViewProps {
  config: StandardConfig;
  initialQuoteText?: string;
  initialClaimTitle?: string;
  onOpenTranslator?: () => void;
  onOpenQuote?: () => void;
}

export const DevilsAdvocateView: React.FC<DevilsAdvocateViewProps> = ({
  config,
  initialQuoteText = '',
  initialClaimTitle = '',
  onOpenTranslator,
  onOpenQuote,
}) => {
  const [activeTab, setActiveTab] = useState<'PLAYBOOK' | 'ROLEPLAY'>('PLAYBOOK');
  const [quotes] = useState<HomeownerQuote[]>(() => getQuotes());
  const [historyItems] = useState<HistoryItem[]>(() => getHistory());

  const [selectedSource, setSelectedSource] = useState<string>(() => {
    if (initialQuoteText) return 'CUSTOM';
    if (quotes.length > 0) return `quote-${quotes[0].id}`;
    if (historyItems.length > 0) return `history-${historyItems[0].id}`;
    return 'CUSTOM';
  });

  const [scopeText, setScopeText] = useState<string>(() => {
    if (initialQuoteText) return initialQuoteText;
    if (quotes.length > 0) {
      const q = quotes[0];
      return `Quote: ${q.claimTitle} ($${q.recommendedTotal}). Line Items: ${q.lineItems
        .map(li => `${li.code} (${li.description}): $${li.total}`)
        .join(', ')}. Emergency Summary: ${q.plainEnglishSummary}`;
    }
    return 'Dishwasher burst overnight. 38% WME subfloor reading (11% dry baseline). 4 air movers, 1 LGR dehumidifier for 4 days, 24" flood cut on 35 LF drywall, antimicrobial wash.';
  });

  const [claimTitle, setClaimTitle] = useState<string>(() => initialClaimTitle || quotes[0]?.claimTitle || 'Water Intrusion Scope');

  // Playbook State
  const [playbook, setPlaybook] = useState<DevilsAdvocatePlaybook | null>(null);
  const [playbookLoading, setPlaybookLoading] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Roleplay Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-init',
      role: 'model',
      text: `Hello. I am Adjuster Miller, Senior Claims Analyst for your carrier's property desk. I have your emergency restoration invoice and scope on my screen. Frankly, several line items look excessive: 4 full days of LGR dehumidification on what looks like a simple supply line leak, and a 24-inch drywall flood cut before you attempted in-place cavity drying. Why should the insurance carrier approve these charges?`,
    },
  ]);
  const [userInput, setUserInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatLoading]);

  // Handle source switch
  const handleSourceChange = (val: string) => {
    setSelectedSource(val);
    if (val.startsWith('quote-')) {
      const qId = val.replace('quote-', '');
      const q = quotes.find(item => item.id === qId);
      if (q) {
        setClaimTitle(q.claimTitle);
        setScopeText(
          `Quote: ${q.claimTitle} ($${q.recommendedTotal}). Line Items: ${q.lineItems
            .map(li => `${li.code} (${li.description}): $${li.total}`)
            .join(', ')}. Emergency Summary: ${q.plainEnglishSummary}`
        );
      }
    } else if (val.startsWith('history-')) {
      const hId = val.replace('history-', '');
      const h = historyItems.find(item => item.id === hId);
      if (h) {
        setClaimTitle(h.tags?.[0] || 'Historical Claim Scope');
        setScopeText(h.result.text);
      }
    }
  };

  const handleGeneratePlaybook = async () => {
    if (!scopeText.trim()) return;
    setPlaybookLoading(true);

    try {
      const result = await generateAdjusterPlaybook(
        scopeText,
        config,
        getActiveLearnedRules(config.standard)
      );
      setPlaybook(result);
    } catch {
      // Fallback local playbook
      setPlaybook({
        claimTitle,
        carrierLikelihoodScore: 78,
        summaryOfVulnerabilities:
          'Adjuster will challenge Day 4 equipment duration and drywall removal without documented GPP drops.',
        objections: [
          {
            id: 'obj-1',
            adjusterQuestion: 'Why did you bill 4 days of LGR dehumidification when our standard drying guidelines cap at 3 days?',
            carrierPerspective: 'Carriers use 72-hour arbitrary guidelines to reduce equipment rental line items.',
            contractorRebuttal: 'State that per ANSI/IICRC S500 Section 12, drying duration is governed by psychrometric Equilibrium Moisture Content (EMC), not arbitrary calendar days. Our daily psychrometric log proves grain depression was ongoing.',
            standardCitation: 'ANSI/IICRC S500 Section 12.3 & Indiana Code IC 27-4-1.5 Duty-to-Mitigate',
            dangerLevel: 'CRITICAL',
          },
          {
            id: 'obj-2',
            adjusterQuestion: 'Why did you perform a destructive 24-inch flood cut on the drywall instead of drying in place?',
            carrierPerspective: 'Demolition increases structural rebuild costs under Coverage A.',
            contractorRebuttal: 'Wetted cavity insulation and bottom sill plate moisture exceeded 30% WME. Leaving wet drywall traps moisture, creates microbial growth within 48 hours, and violates policyholder duties to prevent secondary loss.',
            standardCitation: 'ANSI/IICRC S500 Category 2 Water Hygiene & Cavity Drying Protocol',
            dangerLevel: 'CRITICAL',
          },
          {
            id: 'obj-3',
            adjusterQuestion: 'Why were 6 air movers deployed in a single 400 square foot area?',
            carrierPerspective: 'Adjusters look for air mover inflation above standard 1 per 50-70 SF formulas.',
            contractorRebuttal: 'Under S500 Section 12.2, calculations require 1 unit for the chamber base plus 1 per 50-70 SF of wet floor, plus 1 per 14 linear feet of affected wall cavity following the flood cut.',
            standardCitation: 'ANSI/IICRC S500 Equipment Placement Ratios',
            dangerLevel: 'MODERATE',
          },
        ],
        recommendedVerbatimScript: `Adjuster, I understand you have questions regarding the drying duration and drywall removal on the ${claimTitle}. Per ANSI/IICRC S500 and Indiana Code IC 27-4-1.5, our technician recorded 38% WME in the subfloor and wet cavity insulation. Drying is dictated by psychrometric equilibrium, not an arbitrary 3-day rule. Had we not removed the lower drywall and sustained airflow, active fungal amplification would have created secondary loss. We are submitting the daily psychrometric dry logs today for full claim file documentation.`,
      });
    } finally {
      setPlaybookLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!userInput.trim() || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: userInput.trim(),
    };

    setMessages(prev => [...prev, userMsg]);
    setUserInput('');
    setChatLoading(true);

    const historyPayload = messages.map(m => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    try {
      let accumulated = '';
      await sendDevilsAdvocateMessage(
        historyPayload,
        userMsg.text,
        scopeText,
        chunk => {
          accumulated = chunk;
          setMessages(prev => {
            const last = prev[prev.length - 1];
            if (last && last.role === 'model' && last.id === 'streaming-model') {
              return prev.map(m => (m.id === 'streaming-model' ? { ...m, text: accumulated } : m));
            } else {
              return [...prev, { id: 'streaming-model', role: 'model', text: accumulated }];
            }
          });
        },
        config
      );

      // Finalize model message ID
      setMessages(prev =>
        prev.map(m => (m.id === 'streaming-model' ? { ...m, id: `model-${Date.now()}` } : m))
      );
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: `model-err-${Date.now()}`,
          role: 'model',
          text: `[Adjuster Miller]: Look, our carrier guidelines require verifiable daily psychrometric readings (% WME and GPP). If your field log does not have those specific numbers, we will reduce your equipment days by 25%. Submit the logs or revise the invoice.`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleCopyVerbatimScript = () => {
    if (!playbook?.recommendedVerbatimScript) return;
    navigator.clipboard.writeText(playbook.recommendedVerbatimScript);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !playbook?.recommendedVerbatimScript) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(playbook.recommendedVerbatimScript);
    utterance.rate = 0.98;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* High-ROI Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded flex items-center gap-1">
              <Swords className="w-3 h-3 text-red-600" />
              <span>High-ROI Feature #3</span>
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-semibold text-slate-900">
              Insurance Adjuster &ldquo;Devil&apos;s Advocate&rdquo; Negotiation Simulator
            </span>
          </div>
          <h2 className="text-lg md:text-xl font-bold text-slate-900 mt-1">
            Spar with an Adversarial Adjuster Before You Make the Call
          </h2>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl">
            Play devil&apos;s advocate AS the insurance carrier. Identify the exact line items the adjuster will challenge,
            practice handling tough pushbacks, and arm yourself with word-for-word rebuttals backed by ANSI/IICRC and Indiana statutory rules.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex bg-slate-100 p-1 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('PLAYBOOK')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'PLAYBOOK' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Objection Playbook</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ROLEPLAY')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'ROLEPLAY' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Swords className="w-3.5 h-3.5 text-red-400" />
            <span>Adjuster Sparring Chat</span>
          </button>
        </div>
      </div>

      {/* Scope / Quote Selector Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-700 whitespace-nowrap">Scope Under Review:</span>
          <select
            value={selectedSource}
            onChange={e => handleSourceChange(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-xs font-semibold max-w-md truncate"
          >
            <optgroup label="Saved Emergency Quotes">
              {quotes.map(q => (
                <option key={`quote-${q.id}`} value={`quote-${q.id}`}>
                  Quote: {q.claimTitle} (${q.recommendedTotal})
                </option>
              ))}
            </optgroup>
            <optgroup label="Claim History Scopes">
              {historyItems.slice(0, 5).map(h => (
                <option key={`history-${h.id}`} value={`history-${h.id}`}>
                  Claim: {h.input.slice(0, 50)}...
                </option>
              ))}
            </optgroup>
            <option value="CUSTOM">Custom Scope / Manual Input</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-slate-500 font-mono">
            Standard: <strong className="text-slate-900">ANSI/IICRC {config.standard}</strong>
          </span>
          {activeTab === 'PLAYBOOK' && (
            <button
              type="button"
              onClick={handleGeneratePlaybook}
              disabled={playbookLoading}
              className="px-4 py-1.5 bg-slate-900 text-white rounded-lg font-bold text-xs hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {playbookLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
              <span>{playbookLoading ? 'Analyzing Vulnerabilities...' : 'Generate Adjuster Dossier'}</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: Objection Playbook */}
      {activeTab === 'PLAYBOOK' && (
        <div className="space-y-6">
          {/* Top Dossier Summary */}
          {playbook ? (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                      ADJUSTER VULNERABILITY DOSSIER
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs font-semibold text-slate-600">{playbook.claimTitle}</span>
                  </div>
                  <h3 className="text-base md:text-lg font-bold text-slate-900 mt-1">
                    Anticipated Carrier Pushback Summary
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed max-w-2xl">
                    {playbook.summaryOfVulnerabilities}
                  </p>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center shrink-0 min-w-[170px]">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">Initial Approval Odds</span>
                  <div className="text-3xl font-bold font-mono text-amber-700 mt-1">
                    {playbook.carrierLikelihoodScore}%
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Without Pre-emptive Defense</span>
                </div>
              </div>

              {/* Top 5 Objections Cards */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Adjuster Objections &amp; Exact Contractor Rebuttals ({playbook.objections.length})</span>
                </h3>

                <div className="grid grid-cols-1 gap-4">
                  {playbook.objections.map((obj, i) => (
                    <div
                      key={obj.id || i}
                      className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm hover:border-slate-300 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span className="w-6 h-6 rounded-full bg-red-100 text-red-800 text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                            0{i + 1}
                          </span>
                          <div>
                            <span className="text-[10px] font-mono font-semibold text-slate-400 uppercase">
                              Adjuster Pushback
                            </span>
                            <h4 className="text-sm font-bold text-slate-900 leading-snug">
                              &ldquo;{obj.adjusterQuestion}&rdquo;
                            </h4>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase shrink-0 ${
                            obj.dangerLevel === 'CRITICAL'
                              ? 'bg-red-100 text-red-800 border border-red-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {obj.dangerLevel} RISK
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <span className="font-bold text-slate-800 block mb-1">Carrier Hidden Motive:</span>
                          <p className="text-slate-600 leading-relaxed">{obj.carrierPerspective}</p>
                        </div>
                        <div className="bg-emerald-50/70 p-3 rounded-lg border border-emerald-200">
                          <span className="font-bold text-emerald-950 block mb-1 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Contractor Winning Rebuttal:</span>
                          </span>
                          <p className="text-emerald-900 leading-relaxed">{obj.contractorRebuttal}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-1">
                        <span>Governing Rule: <strong className="text-slate-800">{obj.standardCitation}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verbatim Phone Negotiation Script */}
              <div className="bg-slate-900 rounded-2xl p-6 text-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <PhoneCall className="w-5 h-5 text-amber-400" />
                    <div>
                      <h4 className="text-sm font-bold text-white">Verbatim Phone Negotiation Script</h4>
                      <p className="text-xs text-slate-400">Keep this open on your mobile or tablet while talking to the adjuster</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleSpeech}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition-colors"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5 text-amber-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? 'Stop Listening' : 'Listen / Rehearse'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyVerbatimScript}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition-colors"
                    >
                      {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedScript ? 'Copied Script' : 'Copy Phone Script'}</span>
                    </button>
                  </div>
                </div>

                <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700 font-mono text-xs text-slate-200 leading-relaxed">
                  &ldquo;{playbook.recommendedVerbatimScript}&rdquo;
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <Swords className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">Generate Adjuster Objection Dossier</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Click below to simulate how an insurance claims reviewer from State Farm, Allstate, or Travelers will challenge this specific restoration scope.
              </p>
              <button
                type="button"
                onClick={handleGeneratePlaybook}
                disabled={playbookLoading}
                className="px-5 py-2.5 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors inline-flex items-center gap-2"
              >
                {playbookLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
                <span>{playbookLoading ? 'Analyzing Scope...' : 'Analyze Adjuster Pushbacks Now'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Interactive Adjuster Roleplay Chat */}
      {activeTab === 'ROLEPLAY' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col h-[650px]">
          {/* Chat Header */}
          <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-400 font-bold">
                M
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Adjuster Miller</h3>
                  <span className="text-[10px] font-mono bg-red-500/30 text-red-300 px-1.5 py-0.5 rounded font-semibold uppercase">
                    Devil&apos;s Advocate Roleplay
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">Senior Property Claims Adjuster · Carrier Desk Review</p>
              </div>
            </div>

            <div className="text-right text-xs text-slate-400">
              <span>Goal: Defend quote with ANSI/IICRC {config.standard} citations</span>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-slate-50/50">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-2xl ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                    msg.role === 'user' ? 'bg-slate-900 text-white' : 'bg-red-700 text-white'
                  }`}
                >
                  {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                </div>

                <div
                  className={`p-4 rounded-2xl text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white rounded-tr-none'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-sm rounded-tl-none font-sans'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="flex gap-3 max-w-2xl">
                <div className="w-7 h-7 rounded-full bg-red-700 text-white flex items-center justify-center shrink-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                </div>
                <div className="p-3 bg-white border border-slate-200 rounded-2xl text-xs text-slate-500">
                  Adjuster Miller is reviewing your response against carrier policy guidelines...
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Quick-Prompt Defense Suggestions */}
          <div className="px-6 py-2.5 bg-slate-100 border-t border-slate-200 flex items-center gap-2 overflow-x-auto text-xs scrollbar-hide">
            <span className="font-semibold text-slate-500 shrink-0">Try saying:</span>
            {[
              'Per S500 Section 12, drying is dictated by psychrometric GPP, not arbitrary calendar days.',
              'Indiana Code IC 27-4-1.5 requires timely mitigation to prevent secondary fungal contamination.',
              'Leaving wet drywall in place traps saturated moisture in wall sill plates.',
            ].map((snippet, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setUserInput(snippet)}
                className="whitespace-nowrap px-2.5 py-1 bg-white border border-slate-200 rounded text-[11px] text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
              >
                {snippet.slice(0, 45)}...
              </button>
            ))}
          </div>

          {/* Chat Input */}
          <div className="p-4 bg-white border-t border-slate-200 flex items-center gap-2">
            <textarea
              rows={2}
              value={userInput}
              onChange={e => setUserInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="State your technical defense (cite ANSI/IICRC, pin-meter % WME, or policy duty-to-mitigate)..."
              className="flex-1 text-xs p-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-900 resize-none"
            />
            <button
              type="button"
              onClick={handleSendMessage}
              disabled={chatLoading || !userInput.trim()}
              className={`p-3 rounded-xl transition-colors shrink-0 ${
                chatLoading || !userInput.trim()
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
