import React, { useState } from 'react';
import {
  ShieldCheck,
  Mic,
  FileText,
  ArrowRight,
  BookMarked,
  Sliders,
} from 'lucide-react';

interface OnboardingModalProps {
  onClose: () => void;
  onRunDemo: () => void;
}

const STEPS = [
  {
    icon: Sliders,
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    title: 'Restore & Renew Insurance Auditor',
    desc: 'Your Indiana & National Homeowner Insurance compliance engine. Select between ANSI/IICRC S500 (Water), S520 (Mold), S700 (Fire/Smoke), and Storm standards to translate raw technician notes into carrier-approved scope narratives.',
  },
  {
    icon: FileText,
    color: 'text-slate-900',
    bg: 'bg-slate-100',
    title: 'IICRC & Xactimate Scope Translation',
    desc: 'Dictate or type field observations and moisture readings (% WME, GPP). The engine generates formal forensic restoration narratives, psychrometric justifications, and Xactimate line-item codes.',
  },
  {
    icon: BookMarked,
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    title: 'Recursive Carrier Document Learning',
    desc: 'Upload insurance acceptance or rejection documents (PDF, TXT, DOCX, MD, Images) in the Carrier Vault. Extracted compliance rules are automatically enforced on all future claims.',
  },
  {
    icon: ShieldCheck,
    color: 'text-red-700',
    bg: 'bg-red-50',
    title: 'Adjuster Desk Audit & Live Field Voice',
    desc: 'Run a simulated Carrier Desk Adjuster Audit to catch missing dry-standard baselines before submitting your estimate, or use Live Voice while on-site.',
  },
];

const OnboardingModal: React.FC<OnboardingModalProps> = ({
  onClose,
  onRunDemo,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isClosing, setIsClosing] = useState(false);

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      finish();
    }
  };

  const finish = (runDemo = false) => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      if (runDemo) onRunDemo();
    }, 200);
  };

  const StepIcon = STEPS[currentStep].icon;

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${
        isClosing ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={() => finish(false)}
      />

      <div className="relative bg-white w-full max-w-md rounded-xl border border-slate-200 shadow-xl overflow-hidden flex flex-col">
        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-amber-500 transition-all duration-300"
            style={{ width: `${((currentStep + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        <div className="p-8 flex flex-col items-center text-center">
          <div className="h-28 w-36 overflow-hidden flex items-center justify-center mb-4">
            <img
              src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
              alt="Restore & Renew Logo"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain scale-125"
            />
          </div>

          <div
            className={`w-14 h-14 rounded-xl flex items-center justify-center mb-4 border border-slate-200 ${STEPS[currentStep].bg}`}
          >
            <StepIcon className={`w-7 h-7 ${STEPS[currentStep].color}`} />
          </div>

          <h2 className="text-xl font-bold text-slate-900 mb-2">
            {STEPS[currentStep].title}
          </h2>

          <p className="text-sm text-slate-600 leading-relaxed mb-8 min-h-[72px]">
            {STEPS[currentStep].desc}
          </p>

          <div className="flex gap-3 w-full">
            {currentStep === STEPS.length - 1 ? (
              <div className="flex flex-col w-full gap-2.5">
                <button
                  type="button"
                  onClick={() => finish(true)}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
                >
                  <span>Load S500 Water Loss Demo</span>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </button>
                <button
                  type="button"
                  onClick={() => finish(false)}
                  className="text-xs text-slate-500 hover:text-slate-800 font-medium py-2"
                >
                  Close Tour
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => finish(false)}
                  className="flex-1 py-2.5 text-slate-600 text-sm font-medium hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex-[2] bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <span>Next</span>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="bg-slate-50 py-3 px-6 flex justify-center gap-2 border-t border-slate-200 text-xs text-slate-500 font-mono">
          Step {currentStep + 1} of {STEPS.length}
        </div>
      </div>
    </div>
  );
};

export default OnboardingModal;