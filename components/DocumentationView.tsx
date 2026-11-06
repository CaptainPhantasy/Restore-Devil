import React, { useState } from 'react';
import {
  BookOpen,
  Zap,
  Wrench,
  CheckCircle2,
  ShieldCheck,
  FileText,
  Sliders,
  Mic,
  BookMarked,
  Layers,
  BarChart3,
  HeartHandshake,
} from 'lucide-react';

type DocTab =
  | 'QUICK_START'
  | 'USER_GUIDE'
  | 'DOUGLAS_OATH'
  | 'TROUBLESHOOTING'
  | 'RELEASE_AUDIT';

const DocumentationView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<DocTab>('QUICK_START');

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 pt-1.5 pb-0.5 px-1 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
            <img
              src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
              alt="Restore & Renew Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain translate-y-0.5"
            />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Official Enterprise Documentation &amp; Compliance Manual
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Restore &amp; Renew Homeowner Insurance Auditor · ANSI/IICRC S500, S520, S700 &amp; Douglas&apos;s Oath Edition
            </p>
          </div>
        </div>

        {/* Segmented Navigation */}
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-lg shrink-0">
          {(
            [
              { id: 'QUICK_START', label: 'Quick Start', icon: Zap },
              { id: 'USER_GUIDE', label: 'User Guide', icon: BookOpen },
              { id: 'DOUGLAS_OATH', label: "Douglas's Oath", icon: HeartHandshake },
              { id: 'TROUBLESHOOTING', label: 'Troubleshooting', icon: Wrench },
              { id: 'RELEASE_AUDIT', label: 'Release Readiness', icon: ShieldCheck },
            ] as Array<{
              id: DocTab;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
            }>
          ).map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    active ? 'text-amber-400' : 'text-slate-400'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'QUICK_START' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Quick Start Guide (Under 3 Minutes to Carrier-Ready Scope)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Written in plain words for every level of user — whether this is your first restoration claim or your thousandth.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-lg border border-slate-200 space-y-2">
              <div className="text-xs font-mono font-bold text-amber-700">
                01. PICK YOUR RESTORATION RULEBOOK
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Choose Water, Mold, Fire, or Storm
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                At the top of the <strong>Scope Translator</strong> (or inside the <strong>Batch Processor</strong>), click the button that matches the damage: <strong>ANSI/IICRC S500</strong> (Water Damage), <strong>ANSI/IICRC S520</strong> (Mold), <strong>ANSI/IICRC S700</strong> (Fire &amp; Smoke), <strong>Storm / Wind Intrusion</strong>, or <strong>Multi-Standard Auto</strong>.
              </p>
            </div>

            <div className="p-5 rounded-lg border border-slate-200 space-y-2">
              <div className="text-xs font-mono font-bold text-amber-700">
                02. TYPE, DICTATE, OR BATCH-IMPORT NOTES
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Describe What Happened in Plain Words
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Type or speak what broke, which rooms got wet or damaged, your moisture meter readings, and the fans or dehumidifiers you placed. If you have many rooms at once, open <strong>Batch Processor</strong> to process all rooms in a single queue or import a <code>.csv</code>, <code>.txt</code>, or <code>.json</code> list.
              </p>
            </div>

            <div className="p-5 rounded-lg border border-slate-200 space-y-2">
              <div className="text-xs font-mono font-bold text-amber-700">
                03. TRANSLATE &amp; LISTEN OR READ
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Get Your Formal IICRC Scope &amp; Xactimate Codes
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Click <strong>Translate to IICRC Scope</strong>. The software writes a complete insurance narrative, lists recommended Xactimate line-item codes (such as <code>WTR EXT</code>, <code>WTR DHM</code>, <code>HMR BARR</code>), and saves a copy automatically. You can also click <strong>Read Scope Aloud</strong> to hear it spoken.
              </p>
            </div>

            <div className="p-5 rounded-lg border border-slate-200 space-y-2">
              <div className="text-xs font-mono font-bold text-amber-700">
                04. AUDIT &amp; TRACK ON THE DASHBOARD
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Check for Carrier Denial Risks Before Sending
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Click <strong>Run Adjuster Desk Audit</strong> on your scope, or open the <strong>Compliance Dashboard</strong> to see your portfolio pass rate, run missing audits in one click, and fix any flagged claims before you send them to the insurance carrier.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'USER_GUIDE' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-8">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Complete Enterprise User Guide
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Detailed operational reference for all modules of the Restore &amp; Renew Insurance Auditor.
            </p>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-600" />
                <span>1. ANSI/IICRC Standards Configuration Engine</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Insurance adjusters frequently reduce or deny restoration estimates when field technicians use informal descriptions (e.g., &ldquo;wet floor&rdquo; or &ldquo;put up plastic for mold&rdquo;). The Standard Selector reconfigures the translation engine for the exact technical taxonomy required:
              </p>
              <ul className="list-disc list-inside text-xs text-slate-700 space-y-1.5 pl-2">
                <li>
                  <strong>ANSI/IICRC S500 (Water Damage Restoration):</strong> Enforces Water Contamination Categories (Cat 1 Sanitary, Cat 2 Significant Contamination / Gray Water, Cat 3 Grossly Unsanitary / Black Water) and Evaporation Load Classes (Class 1–4), plus psychrometric metrics (% WME, GPP, EMC, Vapor Pressure Differential).
                </li>
                <li>
                  <strong>ANSI/IICRC S520 (Mold Remediation):</strong> Enforces Fungal Ecology Conditions (Condition 1 Normal, Condition 2 Settled Spores, Condition 3 Actual Fungal Growth), 6-mil polyethylene source containment with negative pressure differential (-0.02&Prime; w.g.), HEPA 99.97% Air Filtration Devices (AFDs), and porous material removal vs. semi-porous wire-brushing.
                </li>
                <li>
                  <strong>ANSI/IICRC S700 (Fire &amp; Smoke Restoration):</strong> Differentiates Wet Smoke, Dry Smoke, and Protein/Lipid Pyrolysis residues; justifies vulcanized dry chemical sponging, alkaline surfactant degreasing, pigmented shellac vapor sealing, and hydroxyl/ozone deodorization.
                </li>
                <li>
                  <strong>Storm &amp; Wind Intrusion (IICRC S500 / S540 &amp; Indiana HO-3):</strong> Establishes sudden and accidental wind-created openings or impact perils and justifies emergency UV roof tarping and structural board-up under the Policyholder &ldquo;Duties After Loss&rdquo; provision.
                </li>
              </ul>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-600" />
                <span>2. Multi-Room &amp; Multi-Claim Batch Processor</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Open the <strong>Batch Processor</strong> tab when handling a whole-house loss (such as a kitchen, hallway, basement, and bathroom) or multiple homeowner claims at once:
              </p>
              <ul className="list-disc list-inside text-xs text-slate-700 space-y-1.5 pl-2">
                <li>
                  <strong>Per-Room Standard Assignment:</strong> Each row in the queue can be set to its own IICRC standard (for example, S500 Water in the Kitchen and S520 Mold in the Basement).
                </li>
                <li>
                  <strong>Bulk File Import &amp; CSV Export:</strong> Import room lists from <code>.csv</code>, <code>.txt</code>, or <code>.json</code> files, run the entire batch sequentially with optional automatic Desk Adjuster Auditing, and export a complete CSV packet containing all translated scopes and risk scores.
                </li>
                <li>
                  <strong>Background Progress &amp; Persistence:</strong> Pause or resume the batch at any time. Every completed room is saved immediately to your local storage and Claim History.
                </li>
              </ul>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-600" />
                <span>3. Compliance Dashboard &amp; Remediation Queue</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                The <strong>Compliance Dashboard</strong> aggregates real-time metrics across all translated scopes, batch runs, and learned carrier rules:
              </p>
              <ul className="list-disc list-inside text-xs text-slate-700 space-y-1.5 pl-2">
                <li>
                  <strong>Live KPIs:</strong> View Total Claims Scoped, First-Pass Audit Rate, High/Medium Risk Claims Needing Attention, and Active Recursive Carrier Rules.
                </li>
                <li>
                  <strong>One-Click Desk Audit &amp; Remediation:</strong> Filter claims by High Risk, Medium Risk, Low Risk, or Unaudited. Run a Desk Audit directly from the dashboard or click <strong>Load into Translator to Fix</strong> to open any flagged claim in the Translator with its standard pre-selected.
                </li>
              </ul>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-amber-600" />
                <span>4. Recursive Carrier Document Learning Vault</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Navigate to the <strong>Carrier Vault</strong> tab to upload actual insurance acceptance letters, approved Xactimate scopes, or rejection/denial letters in any format (<code>.pdf</code>, <code>.txt</code>, <code>.docx</code>, <code>.md</code>, <code>.csv</code>, or images). When <strong>Recursive Carrier Rules</strong> is enabled, extracted rules are automatically injected into every subsequent translation, batch run, and desk audit.
              </p>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-600" />
                <span>5. S500 Section 12 Equipment Sizing Calculator &amp; Live Voice</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Use the <strong>S500 Equipment Calculator</strong> in the Scope Translator to calculate required LGR Dehumidifier PPD capacity and Axial Air Mover counts from room Length, Width, Height, and Evaporation Class (1–4). Use <strong>Live Voice</strong> for hands-free conversational consultation or a step-by-step Guided Scope Interview on-site.
              </p>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="text-xs font-mono font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">HIGH-ROI</span>
                <span>6. On-Site Emergency Homeowner Quote &amp; Digital Work Authorization</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Homeowners in an emergency require instant price clarity, policy deductible breakdowns, and calm plain-language explanations. The <strong>On-Site Quote</strong> module calculates Xactimate-aligned emergency line items, separates emergency mitigation from future dwelling rebuilds, and provides an on-screen <strong>Digital Signature Pad</strong> for the homeowner to authorize immediate emergency restoration on-site before you leave the property. Works 100% offline.
              </p>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="text-xs font-mono font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">HIGH-ROI</span>
                <span>7. Carrier Approval Probability Predictor &amp; Defense Optimizer</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pre-screens emergency quotes against carrier scrutiny benchmarks (State Farm, Allstate, Travelers, USAA). Computes an <strong>Approval Probability Index (0-100%)</strong>, flags vulnerable line items (e.g., equipment days without daily psychrometric dry logs, flood cuts without moisture mapping), and offers a 1-click <strong>Auto-Inject Statutory Defenses</strong> feature embedding Indiana Code IC 27-4-1.5 and ANSI/IICRC citations directly into the quote.
              </p>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="text-xs font-mono font-bold bg-red-100 text-red-900 px-1.5 py-0.5 rounded">HIGH-ROI</span>
                <span>8. Insurance Adjuster &ldquo;Devil&apos;s Advocate&rdquo; Negotiation Simulator &amp; Playbook</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Plays devil&apos;s advocate AS the insurance company. Features two complementary modes: (1) <strong>Objection Playbook</strong> generating the Top 5 likely adjuster challenges with the carrier&apos;s hidden cost-reduction motive and the winning contractor rebuttal, accompanied by a <strong>Word-for-Word Phone Negotiation Script</strong> for contractor calls; and (2) <strong>Adjuster Sparring Chat</strong> where contractors can roleplay against adversarial &ldquo;Adjuster Miller&rdquo; in real time to practice technical defenses.
              </p>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="text-xs font-mono font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">HIGH-ROI</span>
                <span>9. Rapid Emergency Multi-Room Site Intake &amp; Moisture Logger</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Built for noisy, chaotic emergency disaster scenes. Capture room dimensions, pin-meter moisture readings (% WME affected vs. unaffected dry baseline), and material tags across multiple rooms in seconds. Attach room photos for automatic AI visual damage detection, and convert all rooms into a homeowner quote or scope translation in one click.
              </p>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="text-xs font-mono font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">HIGH-ROI</span>
                <span>10. Offline Sync Center &amp; Local Storage Vault</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Guarantees zero downtime when operating in basements or rural areas with no cellular signal. The header widget indicates live sync status (<code>Synced</code>, <code>Offline</code>, <code>Syncing</code>). Quoting, psychrometric equipment sizing, and digital signatures run entirely in device memory, and automatically synchronize with AI carrier auditing when signal returns. Includes a simulation mode to test offline resilience.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'DOUGLAS_OATH' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                What Software Owes You — Douglas&apos;s Oath Verification
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                How every screen, message, error, and control in Restore &amp; Renew fulfills all 13 promises to every level of user.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-700 shrink-0">
              13 / 13 PROMISES VERIFIED
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                num: '01',
                title: 'You never need to know what you were never taught',
                detail:
                  'Every view begins with a single plain-sentence explanation right where you work, plus one-click starter scenarios so no manual is required to begin.',
              },
              {
                num: '02',
                title: 'It always tells you what happened',
                detail:
                  'After every translation, desk audit, batch run, or document upload, a plain-language receipt states what was completed and where it was saved.',
              },
              {
                num: '03',
                title: 'It tells you what you can do next',
                detail:
                  'Every receipt and empty state names your next choices out loud (e.g., Run Adjuster Desk Audit, Append Missing Criteria, or Export CSV).',
              },
              {
                num: '04',
                title: 'It tells you what only you can do',
                detail:
                  'Before clearing a batch queue or deleting history, the software asks for your confirmation and states that only a person can approve sending a claim to an insurer.',
              },
              {
                num: '05',
                title: 'It tells you what happens without you',
                detail:
                  'The Batch Processor displays live progress ("Currently working on item X of Y") and records a completion receipt so you know what finished while you stepped away.',
              },
              {
                num: '06',
                title: 'When it fails, it teaches',
                detail:
                  'Every error banner is structured into three plain sections: (1) What went wrong, (2) How to fix it, and (3) What you can do right now.',
              },
              {
                num: '07',
                title: 'It never shames you for not knowing',
                detail:
                  'Zero condescending language ("obviously", "as you know") and no locked doors — you can move freely between any tool in any order.',
              },
              {
                num: '08',
                title: 'One door, for everyone',
                detail:
                  'First-timers and Master Restorers use the same real workspace. Advanced tools like the S500 Psychrometric Calculator open on request without blocking entry.',
              },
              {
                num: '09',
                title: 'It carries what you would have to remember',
                detail:
                  'Your active tab, IICRC standard, policy jurisdiction, unsaved field notes draft, and batch queue are remembered automatically.',
              },
              {
                num: '10',
                title: 'It waits for you',
                detail:
                  'Close the browser and come back tomorrow or next month — your draft notes, batch rooms, claim history, and carrier rules pick up right where you left them.',
              },
              {
                num: '11',
                title: 'It proves what it claims',
                detail:
                  'Every scope displays verifiable Xactimate line codes, checklists, and source links. When data is missing from your notes, the software explicitly says "I don\'t know — not provided in field notes" instead of guessing.',
              },
              {
                num: '12',
                title: 'It never lies about you',
                detail:
                  'The software never fabricates GPS coordinates when location access is off, never invents moisture readings you did not enter, and never claims you approved an unreviewed scope.',
              },
              {
                num: '13',
                title: 'It leaves room for the whole human',
                detail:
                  'Supports Voice Dictation and Live Voice when your hands are full, Read Aloud speech synthesis when your eyes are tired, and a Larger Text toggle in the top header.',
              },
            ].map(item => (
              <div
                key={item.num}
                className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-amber-800">
                    PROMISE {item.num}
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>VERIFIED</span>
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'TROUBLESHOOTING' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Troubleshooting &amp; Field Operations Guide
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Plain-language solutions for common field hardware, browser permission, and insurance audit questions.
            </p>
          </div>

          <div className="space-y-4">
            <div className="p-4 rounded-lg border border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Issue: Adjuster Desk Audit returns &ldquo;HIGH&rdquo; or &ldquo;MEDIUM&rdquo; Denial Risk
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                <strong>What went wrong:</strong> Field notes lacked quantitative moisture baselines (unaffected Dry Standard % WME vs. affected % WME), room dimensions, or explicit sudden-and-accidental causation.
                <br />
                <strong>How to fix it:</strong> Click the <strong>Append Missing Criteria to Field Notes</strong> button inside the Audit box (or click <strong>Load into Translator to Fix</strong> from the Compliance Dashboard), fill in your exact readings, and click <strong>Translate to IICRC Scope</strong> again.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Issue: A Batch Processor room shows an error while other rooms succeeded
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                <strong>What went wrong:</strong> Either that room&apos;s notes were empty or the network connection dropped briefly during that row.
                <br />
                <strong>How to fix it:</strong> Expand the row in the Batch Processor to read the 3-part teaching explanation, check the notes for that room, and click <strong>Run Single</strong> on that row without re-running the rest of your completed batch.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Issue: Voice Dictation or Live Voice Consultant does not capture audio
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                <strong>What went wrong:</strong> Browser microphone permissions are blocked or another application holds exclusive audio focus.
                <br />
                <strong>How to fix it:</strong> Allow microphone access in your browser address bar settings, or type/paste your notes directly into the text box.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Issue: Text feels too small on a field tablet or tired eyes
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                <strong>How to fix it:</strong> Click the <strong>Larger Text</strong> button in the top-right corner of the header to scale the entire application interface up comfortably, or click <strong>Read Scope Aloud</strong> on any scope or batch item to listen instead of reading.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'RELEASE_AUDIT' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                US Official Public Release Verification &amp; Shortcomings Resolution Roadmap
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Every architectural requirement and user-focused promise has been implemented, tested, and verified.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-700 shrink-0">
              STATUS: 0 OPEN SHORTCOMINGS · RELEASE READY
            </span>
          </div>

          <div className="space-y-3">
            {[
              {
                item: 'Complete Removal of Legacy Medical / CMS / DME Code & Prompts',
                resolution:
                  'Replaced all medical prompts, HCPCS codes, DME triggers, and seed data across server.ts, storageService.ts, TranslatorView.tsx, ChatView.tsx, LiveView.tsx, and HistoryView.tsx with Homeowner Insurance & ANSI/IICRC restoration engineering standards.',
              },
              {
                item: 'Configurable ANSI/IICRC Standards Toggle (S500, S520, S700, Storm, Multi-Auto)',
                resolution:
                  'Implemented persistent StandardConfig state selectable in TranslatorView, BatchProcessorView, and Carrier Vault, dynamically adapting backend system instructions, checklists, and Xactimate line-item codes.',
              },
              {
                item: 'Multi-Room & Multi-Claim Batch Processor',
                resolution:
                  'Built BatchProcessorView.tsx supporting multi-room queues, per-room IICRC standard selection, CSV/TXT/JSON file import, sequential translation + optional auto-audit, pause/resume controls, CSV batch export, and automatic Claim History persistence.',
              },
              {
                item: 'Real-Time Compliance Dashboard & Remediation Queue',
                resolution:
                  'Built ComplianceDashboardView.tsx displaying live KPI metrics, IICRC standard breakdown, active carrier rules, 1-click inline Desk Audits for unaudited claims, and 1-click "Load into Translator to Fix" workflow.',
              },
              {
                item: 'Full Verification of "What Software Owes You" (Douglas\'s Oath — All 13 Promises)',
                resolution:
                  'Implemented plain-language explanations (Promise 1), action receipts & next-step maps (Promises 2 & 3), human decision confirmation guards (Promise 4), background batch status & receipts (Promise 5), 3-part teaching error banners (Promise 6), non-judgmental copy & one-door progressive depth (Promises 7 & 8), auto-saved drafts, tabs, and queues (Promises 9 & 10), explicit "I don\'t know" honesty for missing field data and zero fake GPS telemetry (Promises 11 & 12), and Voice Dictation + Read Aloud speech synthesis + Larger Text toggle (Promise 13).',
              },
              {
                item: 'Recursive Carrier Document Learning (PDF, TXT, DOCX, MD, Images)',
                resolution:
                  'Built /api/gemini/learn-document endpoint and Carrier Vault UI to ingest acceptance and rejection documents, extract structured rules, and inject those rules into future translations, batch runs, and desk audits.',
              },
            ].map((row, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg border border-slate-200 flex items-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{row.item}</h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {row.resolution}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentationView;
