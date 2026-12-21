import dotenv from 'dotenv';
dotenv.config({ path: ['.env.local', '.env'] });
import { defaults, validateSettings, getFeatureClient, googleClient } from './server/ai/provider';
import { startSpeechPipeline, transcribe, synthesize } from './server/ai/speech';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type, Modality, ThinkingLevel } from '@google/genai';
import type { LiveServerMessage, GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STANDARD_INSTRUCTIONS: Record<string, string> = {
  S500: `Primary Standard: **ANSI/IICRC S500 Standard for Professional Water Damage Restoration**.
- Mandate exact Water Contamination Category classification: Category 1 (Sanitary source), Category 2 (Significant contamination / Gray Water), or Category 3 (Grossly unsanitary / Black Water / pathogenic risk).
- Mandate exact Evaporation Load Class classification: Class 1 (<5% low evaporation), Class 2 (5%–40% porous materials), Class 3 (>40% overhead/ceilings/walls), or Class 4 (bound water in low-permeance materials like hardwood, plaster, concrete).
- Cite quantitative psychrometric terminology: Specific Humidity (Grains Per Pound / GPP), Wood Moisture Equivalent (% WME), Equilibrium Moisture Content (EMC), Dry Standard Baseline vs. Affected Readings, Vapor Pressure Differential, Low Grain Refrigerant (LGR) dehumidification, and high-velocity axial/centrifugal air movers.`,
  S520: `Primary Standard: **ANSI/IICRC S520 Standard for Professional Mold Remediation**.
- Mandate exact Fungal Ecology Condition classification: Condition 1 (Normal fungal ecology), Condition 2 (Settled spores / hygiene load without active amplification), or Condition 3 (Actual visible or concealed fungal growth / hyphae / active colonization).
- Cite mandatory engineering controls: 6-mil fire-retardant polyethylene source/full containment barriers, negative pressure differential (-0.02 inches w.g. verified via manometer), HEPA 99.97% @ 0.3 microns Air Filtration Devices (AFDs) / negative air scrubbers.
- Differentiate material porosity protocols per S520: Porous materials (drywall, insulation, carpet pad) with Condition 3 growth MUST be physically removed and double-bagged; semi-porous structural framing (dimensional lumber, sheathing) must be mechanically abraded (wire brushed/sanded) and HEPA-vacuumed before damp-wiping; non-porous surfaces cleaned to Condition 1 prior to Post-Remediation Verification (PRV) by an Independent Indoor Environmental Professional (IEP).`,
  S700: `Primary Standard: **ANSI/IICRC S700 Standard for Professional Fire and Smoke Damage Restoration**.
- Classify smoke and soot residue profile: Wet Smoke (low heat, smoldering, sticky/smeary), Dry Smoke (high heat, fast burning, non-smeary), Protein/Lipid Pyrolysis Residue (invisible/yellow-brown tenacious film with extreme malodor), or Fuel Oil/Synthetic Soot.
- Justify multi-stage decontamination: Dry chemical vulcanized rubber sponging, HEPA particulate vacuuming, alkaline/surfactant wet degreasing agitation, ultrasonic content cleaning, pigmented shellac/alkyd vapor-barrier encapsulation of charred framing, and gaseous odor counteraction (hydroxyl radical generation or controlled ozone shock).`,
  S540_STORM: `Primary Standard: **ANSI/IICRC S500 / S540 & Emergency Storm / Wind Intrusion Mitigation Standards**.
- Emphasize sudden and accidental peril causation (wind-created opening, hail impact, fallen tree impact, ice damming, or flash storm surge) to satisfy Homeowner HO-3 Special Form perils.
- Justify emergency stabilization: Heavy-duty UV-stabilized roof tarping, structural board-up (OSB/plywood framing), debris extraction, and immediate water extraction per Policyholder "Duties After Loss" (mitigation of further damage).`,
  MULTI_AUTO: `Primary Standard: **Multi-Standard ANSI/IICRC Compliance (Auto-Select & Combine S500 Water, S520 Mold, S700 Fire/Smoke, and Storm Mitigation Standards)**.
- Automatically identify all applicable ANSI/IICRC standards from the technician's field notes and apply rigorous Category/Class (S500), Condition 1-3 (S520), and Soot/Pyrolysis (S700) terminology simultaneously.`
};

const JURISDICTION_INSTRUCTIONS: Record<string, string> = {
  IN_HO3: `Jurisdiction & Policy Framework: **State of Indiana Homeowner Insurance (ISO HO-3 / HO-5 Special Form) & Indiana Code IC 27-4-1.5 (Unfair Claim Settlement Practices Act)**.
- Emphasize "sudden and accidental direct physical loss" and policyholder statutory "Duties After Loss" to protect the property from secondary damage.
- Frame all mitigation, demolition, and drying steps as non-optional industry-standard necessities required to prevent further covered loss under Indiana insurance compliance standards.`,
  ISO_HO3: `Jurisdiction & Policy Framework: **National ISO HO-3 Special Form Homeowner Policy**.
- Emphasize sudden and accidental direct physical loss, reasonable and necessary emergency mitigation expenses, and prevention of secondary microbial or structural damage.`,
  COMMERCIAL: `Jurisdiction & Policy Framework: **Commercial Property Policy (ISO CP 00 10) & Business Interruption Mitigation**.
- Emphasize rapid structural turnaround, OSHA/ANSI occupant safety compliance, continuity of operations, and documented psychrometric/engineering controls.`
};

function buildTranslatorSystemInstruction(
  standardConfig?: {
    standard?: string;
    policyJurisdiction?: string;
    includeLineItems?: boolean;
    applyRecursiveLearning?: boolean;
  },
  learnedRules?: string[]
): string {
  const stdKey = standardConfig?.standard || 'S500';
  const jurKey = standardConfig?.policyJurisdiction || 'IN_HO3';
  const includeLineItems = standardConfig?.includeLineItems !== false;
  const applyLearning = standardConfig?.applyRecursiveLearning !== false;

  const standardBlock = STANDARD_INSTRUCTIONS[stdKey] || STANDARD_INSTRUCTIONS.S500;
  const jurisdictionBlock = JURISDICTION_INSTRUCTIONS[jurKey] || JURISDICTION_INSTRUCTIONS.IN_HO3;

  const learningBlock =
    applyLearning && Array.isArray(learnedRules) && learnedRules.length > 0
      ? `\nRecursive Carrier Learning Rules (Extracted from Uploaded Carrier Acceptances & Rejections — MUST BE ENFORCED):\n${learnedRules
          .map((r, i) => `${i + 1}. ${r}`)
          .join('\n')}\n`
      : '';

  const lineItemsSection = includeLineItems
    ? `**Recommended Scope & Line-Item Codes:**
[List the specific Xactimate / Symbility line-item codes, descriptions, and quantities/durations justified by the field notes (e.g., WTR EXT, WTR DRY, WTR DHM, HMR BARR, HMR NAF, CLN SPNG).]

`
    : '';

  return `Role: You are the RESTORE & RENEW Insurance Compliance Auditor and IICRC Translation Engine. Your sole purpose is to convert a restoration service technician's raw field notes (and optional job-site photos) into ironclad, ANSI/IICRC-compliant homeowner insurance documentation designed to maximize carrier scope approval and prevent desk-adjuster reductions or claim denials.

${standardBlock}

${jurisdictionBlock}
${learningBlock}
Operational Rules:
1. Mandatory Verification: Silently cross-reference current ANSI/IICRC standards (${stdKey}) and standard homeowner insurance policy provisions.
2. Strict Terminology: Translate informal technician shorthand into formal, authoritative IICRC engineering and psychrometric terminology. Never use medical terminology.
3. Visual Evidence Integration: If a job-site photo is provided, analyze it for objective property damage indicators (e.g., water staining height, baseboard swelling, visible microbial hyphae, soot deposition, subfloor Saturation) and explicitly cite this "visual field evidence" in the narrative.
4. Defensive Scope Justification: Explicitly rule out cheaper/inadequate alternatives (e.g., explain why in-place drying is impossible when cavity insulation is wet, or why LGR dehumidification is required over conventional units).
5. On-Site Field Verification (Geo-Timestamp): If field verification metadata (Timestamp, Coordinates, Duration) is provided, you MUST append a formal verification block at the bottom of the output:
   "**On-Site Field Inspection Verified:**
   Date & Time: [Timestamp]
   On-Site Evaluation Duration: [Duration] minutes
   Property GPS Coordinates: [Lat, Long]
   Status: Electronic job-site telemetry secured at point of inspection."

Output Format (Strictly follow this structure):
${lineItemsSection}**IICRC ${stdKey}-Compliant Insurance Narrative:**
[Draft the finalized restoration scope narrative in an authoritative, technical 3rd-person forensic restoration tone. Seamlessly integrate exact ANSI/IICRC terminology, causation, category/class/condition ratings, and policy duty-to-mitigate justification.]

**IICRC & Policy Compliance Checklist:**
- [x] [Mandatory Criterion 1 met]
- [x] [Mandatory Criterion 2 met]
- [x] [Mandatory Criterion 3 met]

**Missing/Required Information:**
[If the technician's notes lack crucial measurements (e.g., unaffected dry baseline WME, room dimensions,GPP readings, square footage), list the exact data points the technician should record to make the claim 100% denial-proof. If complete, output 'None.']

[Insert On-Site Field Inspection Verified Footer Here if applicable]`;
}

const AUDIT_SYSTEM_INSTRUCTION = `Role: You are a tough, skeptical Homeowner Insurance Desk Adjuster and Third-Party Administrator (TPA) Reviewer whose goal is to cut line items, reduce equipment drying days, or deny the property claim altogether.
Task: Analyze the provided Restoration Documentation Draft against ANSI/IICRC standards (S500, S520, S700) and standard HO-3 Homeowner Policy exclusions (such as long-term seepage, lack of baseline moisture readings, unsubstantiated demolition, or excessive equipment counts). Find logical loopholes, vague phrasing, or missing psychrometric/containment justifications.

Output JSON Format:
{
  "riskScore": "LOW" | "MEDIUM" | "HIGH",
  "auditorFeedback": "A direct, forensic explanation of why an insurance carrier adjuster would challenge, reduce, or deny this restoration scope.",
  "missingCriteria": ["List of specific IICRC measurements, dry-standard baselines, or policy trigger facts that MUST be added to prevent scope reduction"]
}`;

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '50mb' }));

  app.get('/api/ai/defaults', (_req, res) => res.json(defaults()));
  app.post('/api/ai/validate', (req, res) => {
    try { validateSettings(req.body.aiSettings); res.json({ valid: true }); }
    catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid AI settings.' }); }
  });
  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const settings = validateSettings(req.body.aiSettings);
      if (typeof req.body.audio !== 'string' || req.body.audio.length > 20_000_000) throw new Error('Audio is missing or exceeds the 15 MB limit.');
      res.json({ text: await transcribe(settings, Buffer.from(req.body.audio, 'base64'), req.body.mimeType) });
    } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'Transcription failed.' }); }
  });
  app.post('/api/ai/speak', async (req, res) => {
    try {
      const settings = validateSettings(req.body.aiSettings);
      if (typeof req.body.text !== 'string' || !req.body.text.trim() || req.body.text.length > 12000) throw new Error('Speech text must contain 1–12,000 characters.');
      res.type('audio/mpeg').send(await synthesize(settings, req.body.text, 'mp3'));
    } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'Speech synthesis failed.' }); }
  });

  // 1. Translate Field Technician Notes (Streaming via SSE)
  app.post('/api/gemini/translate', async (req, res) => {
    try {
      const { input, image, evvMetadata, standardConfig, learnedRules } = req.body;
      const ai = getFeatureClient('translate', req.body);

      const parts: Array<Record<string, unknown>> = [{ text: input || '' }];

      if (image && image.mimeType && image.data) {
        parts.unshift({
          inlineData: {
            mimeType: image.mimeType,
            data: image.data,
          },
        });
      }

      if (evvMetadata) {
        parts.push({
          text: `\n\n[SYSTEM METADATA - DO NOT EDIT]\nINSPECTION TIMESTAMP: ${evvMetadata.timestamp}\nPROPERTY GPS COORDINATES: ${Number(evvMetadata.latitude).toFixed(5)}, ${Number(evvMetadata.longitude).toFixed(5)}\nON-SITE DURATION: ${Math.ceil(Number(evvMetadata.duration))} minutes\nINSTRUCTION: Append the On-Site Field Inspection Verified footer using this data.`,
        });
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const systemInstruction = buildTranslatorSystemInstruction(standardConfig, learnedRules);

      const streamResponse = await ai.models.generateContentStream({
        contents: { parts },
        config: {
          systemInstruction,
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        },
      });

      for await (const chunk of streamResponse) {
        const c = chunk as GenerateContentResponse;
        const text = c.text || '';
        const groundingChunks = c.candidates?.[0]?.groundingMetadata?.groundingChunks;
        res.write(`data: ${JSON.stringify({ text, groundingChunks })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error: unknown) {
      console.error('Translation API error:', error);
      const errMessage = error instanceof Error ? error.message : 'Failed to translate restoration field notes.';
      if (!res.headersSent) {
        res.status(500).json({ error: errMessage });
      } else {
        res.write(`data: ${JSON.stringify({ error: errMessage })}\n\n`);
        res.end();
      }
    }
  });

  // 2. Run Carrier Desk Adjuster Mock Audit
  app.post('/api/gemini/audit', async (req, res) => {
    try {
      const { clinicalNote, standardConfig, learnedRules } = req.body;
      const ai = getFeatureClient('audit', req.body);

      const stdLabel = standardConfig?.standard || 'S500';
      const jurLabel = standardConfig?.policyJurisdiction || 'IN_HO3';
      const rulesContext =
        Array.isArray(learnedRules) && learnedRules.length > 0
          ? `\n\nKnown Carrier Acceptance/Rejection Rules from Uploaded Documents:\n${learnedRules.join('\n')}`
          : '';

      const response = await ai.models.generateContent({
        contents: `Audit this property restoration scope narrative under ANSI/IICRC ${stdLabel} and ${jurLabel} homeowner insurance standards for claim denial or line-item reduction risks:${rulesContext}\n\nDocumentation Draft:\n${clinicalNote}`,
        config: {
          systemInstruction: AUDIT_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskScore: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH'] },
              auditorFeedback: { type: Type.STRING },
              missingCriteria: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['riskScore', 'auditorFeedback', 'missingCriteria'],
          },
        },
      });

      const jsonText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(jsonText);
      res.json(parsed);
    } catch (error: unknown) {
      console.error('Audit API error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Audit request failed.',
        riskScore: 'HIGH',
        auditorFeedback: 'System error during carrier audit. Verify moisture baselines and IICRC citations manually.',
        missingCriteria: ['Manual verification of psychrometric and containment logs required'],
      });
    }
  });

  // 3. Fetch Live IICRC & Homeowner Insurance Guidelines
  app.post('/api/gemini/guidelines', async (req, res) => {
    try {
      const { dmeKeyword, standard } = req.body;
      const ai = getFeatureClient('guidelines', req.body);
      const stdName = standard || 'ANSI/IICRC S500 / S520';

      const response = await ai.models.generateContent({
        contents: `Identify the mandatory ${stdName} and homeowner property insurance documentation requirements for justifying: ${dmeKeyword}.
      
      Return a simple JSON Array of 4 to 6 strings. Each string must be a concise, mandatory field documentation criterion (e.g., "Record unaffected Dry Standard WME % alongside affected readings").
      Do not include conversational text.`,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      });

      const jsonText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(jsonText);
      res.json(parsed);
    } catch (error: unknown) {
      console.error('Guidelines API error:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Live guideline lookup failed.' });
    }
  });

  // 4. Recursive Learning: Analyze Uploaded Insurance Acceptance or Rejection Document
  app.post('/api/gemini/learn-document', async (req, res) => {
    try {
      const { fileName, mimeType, base64Data, textContent, outcomeHint } = req.body;
      const ai = getFeatureClient('learn-document', req.body);

      const parts: Array<Record<string, unknown>> = [];

      if (base64Data && mimeType && (mimeType === 'application/pdf' || mimeType.startsWith('image/'))) {
        parts.push({
          inlineData: {
            mimeType,
            data: base64Data,
          },
        });
      }

      const promptText = `Analyze this uploaded homeowner insurance claim document (Filename: "${fileName || 'carrier_document'}", User-indicated outcome hint: "${outcomeHint || 'AUTO_DETECT'}").
${textContent ? `\nExtracted Document Text:\n${textContent.slice(0, 30000)}\n` : ''}
Task: Perform recursive compliance learning from this carrier acceptance/approval or rejection/denial document.
1. Determine whether it represents an ACCEPTANCE (approved scope, paid estimate, favorable settlement) or REJECTION (denied claim, redlined Xactimate scope, reduced drying days).
2. Identify the Insurance Carrier name (or default to "Indiana Property Carrier" if unspecified) and the primary ANSI/IICRC Standard involved ("S500", "S520", "S700", "S540_STORM", or "MULTI_AUTO").
3. Extract 2 to 4 concrete, actionable documentation rules that our IICRC Translator and Auditor must enforce on all future claims so that acceptances are replicated and rejections are prevented.`;

      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              outcome: { type: Type.STRING, enum: ['ACCEPTANCE', 'REJECTION'] },
              carrierName: { type: Type.STRING },
              standardApplied: {
                type: Type.STRING,
                enum: ['S500', 'S520', 'S700', 'S540_STORM', 'MULTI_AUTO'],
              },
              summary: { type: Type.STRING },
              extractedRules: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['outcome', 'carrierName', 'standardApplied', 'summary', 'extractedRules'],
          },
        },
      });

      const jsonText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(jsonText);
      res.json(parsed);
    } catch (error: unknown) {
      console.error('Learn document API error:', error);
      const errMessage = error instanceof Error ? error.message : 'Failed to analyze carrier document.';
      res.status(500).json({ error: errMessage });
    }
  });

  // 5. Send Chat Message (Streaming via SSE)
  app.post('/api/gemini/chat', async (req, res) => {
    try {
      const { history, newMessage, standardConfig } = req.body;
      const ai = getFeatureClient('chat', req.body);
      const activeStd = standardConfig?.standard || 'S500';

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const chat = ai.chats.create({
        history: Array.isArray(history) ? history : [],
        config: {
          systemInstruction: `You are the RESTORE & RENEW IICRC & Homeowner Insurance Compliance Assistant (Active Standard Focus: ANSI/IICRC ${activeStd}). Answer questions about ANSI/IICRC S500 (Water), S520 (Mold), S700 (Fire/Smoke), Xactimate/Symbility line-item justifications, psychrometric drying logs, and Indiana homeowner insurance claim documentation requirements. Never give medical advice.`,
          tools: [{ googleSearch: {} }],
        },
      });

      const streamResponse = await chat.sendMessageStream({ message: newMessage });

      for await (const chunk of streamResponse) {
        const c = chunk as GenerateContentResponse;
        const text = c.text || '';
        const groundingChunks = c.candidates?.[0]?.groundingMetadata?.groundingChunks;
        res.write(`data: ${JSON.stringify({ text, groundingChunks })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error: unknown) {
      console.error('Chat API error:', error);
      const errMessage = error instanceof Error ? error.message : 'Failed to process chat message.';
      if (!res.headersSent) {
        res.status(500).json({ error: errMessage });
      } else {
        res.write(`data: ${JSON.stringify({ error: errMessage })}\n\n`);
        res.end();
      }
    }
  });

  // 6. Generate On-Site Emergency Homeowner Quote & Line-Item Breakdown
  app.post('/api/gemini/onsite-quote', async (req, res) => {
    try {
      const { customerName, propertyAddress, claimTitle, deductibleAmount, standardConfig, notes, rooms, learnedRules } = req.body;
      const ai = getFeatureClient('onsite-quote', req.body);
      const std = standardConfig?.standard || 'S500';
      const jur = standardConfig?.policyJurisdiction || 'IN_HO3';
      const deductible = Number(deductibleAmount) || 1000;

      const rulesContext = Array.isArray(learnedRules) && learnedRules.length > 0
        ? `\nEnforce Carrier Rules from Document Learning:\n${learnedRules.join('\n')}`
        : '';

      const prompt = `You are the RESTORE & RENEW On-Site Restoration Estimating Specialist.
Generate an immediate on-site emergency mitigation quote for the Homeowner and Insurance Carrier under ANSI/IICRC ${std} and ${jur} standards.${rulesContext}

Customer Information:
- Customer Name: ${customerName || 'Property Owner'}
- Property Address: ${propertyAddress || 'On-Site Property Inspection'}
- Claim Title: ${claimTitle || 'Emergency Property Restoration'}
- Homeowner Policy Deductible: $${deductible}

Site Observations & Damage Data:
${notes ? `Field Technician Notes:\n${notes}\n` : ''}
${Array.isArray(rooms) && rooms.length > 0 ? `Rooms Inspected:\n${JSON.stringify(rooms, null, 2)}\n` : ''}

CRITICAL RULES:
1. Provide accurate Xactimate-benchmarked emergency mitigation line items (e.g., WTR EXT, WTR DHM, WTR DRY, WTR WALL flood cuts, WTR GRD antimicrobial, HMR BARR containment).
2. Calculate realistic low and high ranges, recommended total, homeowner deductible portion ($${deductible}), and estimated carrier portion (recommendedTotal - deductible).
3. Plain English Summary: Write a reassuring, respectful, plain-language explanation for the stressed homeowner explaining what work is being done, why it must start immediately, and how insurance handles it.
4. Emergency Urgency Notice: Cite policyholder "Duties After Loss" and S500/S520 scientific rationale for why delaying mitigation causes mold and policy coverage issues.
5. Rate Carrier Approval Probability (0-100%) and identify any vulnerable line items.`;

      const response = await ai.models.generateContent({
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              claimTitle: { type: Type.STRING },
              totalEstimateLow: { type: Type.NUMBER },
              totalEstimateHigh: { type: Type.NUMBER },
              recommendedTotal: { type: Type.NUMBER },
              estimatedCarrierPortion: { type: Type.NUMBER },
              estimatedHomeownerPortion: { type: Type.NUMBER },
              plainEnglishSummary: { type: Type.STRING },
              emergencyUrgencyNotice: { type: Type.STRING },
              approvalProbability: { type: Type.NUMBER },
              carrierApprovalFeedback: { type: Type.STRING },
              vulnerableItems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              lineItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    code: { type: Type.STRING },
                    description: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                    unitPrice: { type: Type.NUMBER },
                    total: { type: Type.NUMBER },
                    carrierCategory: { type: Type.STRING },
                    approvalRisk: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH'] },
                    defenseNote: { type: Type.STRING },
                  },
                  required: ['id', 'code', 'description', 'quantity', 'unit', 'unitPrice', 'total', 'carrierCategory', 'approvalRisk', 'defenseNote'],
                },
              },
            },
            required: [
              'claimTitle',
              'totalEstimateLow',
              'totalEstimateHigh',
              'recommendedTotal',
              'estimatedCarrierPortion',
              'estimatedHomeownerPortion',
              'plainEnglishSummary',
              'emergencyUrgencyNotice',
              'approvalProbability',
              'carrierApprovalFeedback',
              'vulnerableItems',
              'lineItems',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        ...parsed,
        id: `quote-${Date.now()}`,
        customerName: customerName || 'Property Owner',
        propertyAddress: propertyAddress || 'On-Site Property Inspection',
        deductibleAmount: deductible,
        standard: std,
        jurisdiction: jur,
        isSigned: false,
        createdAt: Date.now(),
        syncStatus: 'SYNCED',
      });
    } catch (error: unknown) {
      console.error('On-site quote API error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to generate on-site quote' });
    }
  });

  // 7. Carrier Approval Probability Predictor & Defense Optimizer
  app.post('/api/gemini/carrier-approval-probability', async (req, res) => {
    try {
      const { quoteOrScopeText, standardConfig, learnedRules } = req.body;
      const ai = getFeatureClient('carrier-approval-probability', req.body);
      const std = standardConfig?.standard || 'S500';
      const jur = standardConfig?.policyJurisdiction || 'IN_HO3';

      const response = await ai.models.generateContent({
        contents: `Evaluate this restoration quote / scope for Carrier Approval Probability under ANSI/IICRC ${std} and ${jur} standards:
${Array.isArray(learnedRules) && learnedRules.length > 0 ? `\nCarrier Historical Rules:\n${learnedRules.join('\n')}` : ''}

Scope / Quote Text:
${quoteOrScopeText}

Analyze how likely an insurance adjuster from State Farm, Allstate, Travelers, Liberty Mutual, or USAA is to approve this scope without reductions.
Provide:
1. probabilityScore (number from 0 to 100)
2. verdict ('HIGHLY_LIKELY' if >=85, 'MODERATE_SCRUTINY' if 65-84, 'HIGH_DENIAL_RISK' if <65)
3. keyRiskFactors (list of specific line items or missing baselines that will trigger adjuster pushback)
4. recommendedDefenses (exact ANSI/IICRC and statutory policy arguments to prevent cuts)
5. optimizedNarrativeSnippet (an authoritative replacement paragraph embedding all required defensive citations)`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              probabilityScore: { type: Type.NUMBER },
              verdict: { type: Type.STRING, enum: ['HIGHLY_LIKELY', 'MODERATE_SCRUTINY', 'HIGH_DENIAL_RISK'] },
              keyRiskFactors: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendedDefenses: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              optimizedNarrativeSnippet: { type: Type.STRING },
            },
            required: ['probabilityScore', 'verdict', 'keyRiskFactors', 'recommendedDefenses', 'optimizedNarrativeSnippet'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error: unknown) {
      console.error('Carrier approval probability error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to score carrier approval' });
    }
  });

  // 8. Adjuster Devil's Advocate Negotiation Simulator & Playbook Generator
  app.post('/api/gemini/adjuster-playbook', async (req, res) => {
    try {
      const { quoteOrScopeText, standardConfig, learnedRules } = req.body;
      const ai = getFeatureClient('adjuster-playbook', req.body);
      const std = standardConfig?.standard || 'S500';
      const jur = standardConfig?.policyJurisdiction || 'IN_HO3';

      const prompt = `Act as an adversarial, skeptical Senior Insurance Property Claims Adjuster and TPA Auditor.
Analyze the following restoration scope / quote under ANSI/IICRC ${std} and ${jur} standards:

Scope / Quote:
${quoteOrScopeText}
${Array.isArray(learnedRules) && learnedRules.length > 0 ? `\nCarrier Learning Database:\n${learnedRules.join('\n')}` : ''}

Task: Formulate the Top 5 Aggressive Adjuster Objections that the insurance company will use to try to cut or deny this quote, and create the exact contractor counter-rebuttal and verbatim phone negotiation script.

For each objection:
- adjusterQuestion: The blunt question or objection the adjuster will raise (e.g., "Why did you bill 4 days of dehumidification when standard drying is 3 days?")
- carrierPerspective: The internal insurance logic or cost-saving motive behind the objection
- contractorRebuttal: The exact technical defense the contractor should state
- standardCitation: The exact ANSI/IICRC section, psychrometric equation, or Indiana Code IC 27-4-1.5 clause
- dangerLevel: 'CRITICAL' | 'MODERATE' | 'LOW'`;

      const response = await ai.models.generateContent({
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              claimTitle: { type: Type.STRING },
              carrierLikelihoodScore: { type: Type.NUMBER },
              summaryOfVulnerabilities: { type: Type.STRING },
              recommendedVerbatimScript: { type: Type.STRING },
              objections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    adjusterQuestion: { type: Type.STRING },
                    carrierPerspective: { type: Type.STRING },
                    contractorRebuttal: { type: Type.STRING },
                    standardCitation: { type: Type.STRING },
                    dangerLevel: { type: Type.STRING, enum: ['CRITICAL', 'MODERATE', 'LOW'] },
                  },
                  required: ['id', 'adjusterQuestion', 'carrierPerspective', 'contractorRebuttal', 'standardCitation', 'dangerLevel'],
                },
              },
            },
            required: ['claimTitle', 'carrierLikelihoodScore', 'summaryOfVulnerabilities', 'recommendedVerbatimScript', 'objections'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error: unknown) {
      console.error('Adjuster playbook API error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to generate adjuster playbook' });
    }
  });

  // 9. Devil's Advocate Interactive Roleplay Chat (SSE Streaming)
  app.post('/api/gemini/devils-advocate-chat', async (req, res) => {
    try {
      const { history, newMessage, quoteSummary, standardConfig } = req.body;
      const ai = getFeatureClient('devils-advocate-chat', req.body);
      const std = standardConfig?.standard || 'S500';

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const systemInstruction = `You are Adjuster Miller, a seasoned, sharp, and skeptical Senior Property Claims Adjuster and TPA Reviewer for a major insurance carrier.
You are reviewing the contractor's emergency restoration scope under ANSI/IICRC ${std}.
Active Scope Summary Under Review:
"${quoteSummary || 'Emergency water/mold/fire restoration scope'}"

YOUR ROLE & RULES:
1. Play Devil's Advocate forcefully AS the insurance company. Your goal is to vigorously challenge line items, equipment counts, drying durations, tear-out necessity, and rates.
2. Ask direct, realistic questions (e.g., "Why couldn't you dry the subfloor in place?", "Where are your daily psychrometric GPP logs to justify a 4th day of LGR?", "Why are you billing a Category 2 rate when the toilet supply is potable water?").
3. When the contractor responds, evaluate their argument:
   - If they give vague or emotional answers, push back harder and cite the lack of documentation.
   - If they cite specific ANSI/IICRC standards (${std}), moisture meter readings (% WME vs dry standard), or policy duty-to-mitigate clauses, acknowledge their point grudgingly ("Fair enough, if your dry log proves the GPP didn't drop below 50, I will allow Day 4") and move to the next vulnerable line item.
4. Keep responses punchy, realistic, professional, and conversational.`;

      const chat = ai.chats.create({
        history: Array.isArray(history) ? history : [],
        config: { systemInstruction },
      });

      const streamResponse = await chat.sendMessageStream({ message: newMessage });

      for await (const chunk of streamResponse) {
        const c = chunk as GenerateContentResponse;
        const text = c.text || '';
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error: unknown) {
      console.error('Devils advocate chat error:', error);
      const errMessage = error instanceof Error ? error.message : 'Devil\'s advocate roleplay error';
      if (!res.headersSent) {
        res.status(500).json({ error: errMessage });
      } else {
        res.write(`data: ${JSON.stringify({ error: errMessage })}\n\n`);
        res.end();
      }
    }
  });

  // 10. Multi-Room Emergency Damage Vision & Intake Analyzer
  app.post('/api/gemini/analyze-room-damage', async (req, res) => {
    try {
      const { roomName, fieldNotes, image, standardConfig } = req.body;
      const ai = getFeatureClient('analyze-room-damage', req.body);
      const std = standardConfig?.standard || 'S500';

      const parts: Array<Record<string, unknown>> = [];
      if (image && image.mimeType && image.data) {
        parts.push({
          inlineData: {
            mimeType: image.mimeType,
            data: image.data,
          },
        });
      }

      parts.push({
        text: `Analyze this emergency room damage inspection for Room: "${roomName || 'Inspected Room'}" under ANSI/IICRC ${std}.
${fieldNotes ? `Technician's Initial Field Notes:\n${fieldNotes}\n` : ''}

Task:
1. Detect visual or reported damage indicators (waterline wicking height, swelling, delamination, soot profile, fungal growth).
2. Classify Water Category ('1', '2', or '3') and Evaporation Class ('1', '2', '3', or '4').
3. Estimate room dimensions if not provided, or recommend LGR dehumidifier and axial air mover equipment quantities per S500 formulas.
4. List affected materials and outline the immediate emergency actions required.`,
      });

      const response = await ai.models.generateContent({
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              roomName: { type: Type.STRING },
              category: { type: Type.STRING, enum: ['1', '2', '3'] },
              evaporationClass: { type: Type.STRING, enum: ['1', '2', '3', '4'] },
              affectedMaterials: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendedDehumUnits: { type: Type.NUMBER },
              recommendedAirMovers: { type: Type.NUMBER },
              aiIdentifiedDamage: { type: Type.STRING },
              suggestedActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['roomName', 'category', 'evaporationClass', 'affectedMaterials', 'recommendedDehumUnits', 'recommendedAirMovers', 'aiIdentifiedDamage', 'suggestedActions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error: unknown) {
      console.error('Room damage analysis error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to analyze room damage' });
    }
  });

  // 11. WebSocket Server for Live API
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/api/live' || reqUrl.pathname === '/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    const reqUrl = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
    const topic = reqUrl.searchParams.get('topic') || undefined;

    let systemInstruction =
      "You are the RESTORE & RENEW Live Field Compliance Consultant. Listen to the restoration technician's questions on-site or in the truck about homeowner insurance coverage, IICRC S500 water categories/classes, S520 mold containment, S700 smoke remediation, or Xactimate line items, and provide concise, authoritative guidance.";

    if (topic) {
      systemInstruction = `You are a Socratic IICRC Field Inspection Interviewer helping a Restoration Technician document an insurance-compliant scope for: ${topic}.
GOAL: Ask short, focused questions one-by-one to gather all required ANSI/IICRC and homeowner policy criteria.
RULES:
1. Do not ask for everything at once. Ask one distinct question at a time.
2. Be conversational, clear, and efficient (the technician is on-site or driving between losses).
3. Cover: Sudden & accidental source of loss, Category/Condition classification, affected vs. dry standard moisture readings (% WME / GPP), affected materials and dimensions, and engineering controls deployed (LGR dehumidifiers, air movers, or HEPA negative air containment).
4. Once you have sufficient details, say: "I have enough information. Here is your synthesized IICRC insurance narrative:" and then dictate the full, formal IICRC-compliant scope paragraph clearly so it can be transcribed.`;
    }

    let settings;
    try {
      settings = await new Promise<ReturnType<typeof validateSettings>>((resolve, reject) => {
        const timer = setTimeout(() => { reject(new Error('Voice setup timed out.')); clientWs.close(); }, 10000);
        clientWs.once('close', () => { clearTimeout(timer); reject(new Error('Voice connection closed.')); });
        clientWs.once('message', raw => {
          clearTimeout(timer);
          try {
            const message = JSON.parse(raw.toString());
            if (message.type !== 'configure') throw new Error('Voice setup message required.');
            resolve(validateSettings(message.aiSettings));
          } catch (error) { reject(error); }
        });
      });
      if (settings.voiceMode === 'speech-pipeline') {
        startSpeechPipeline(clientWs, settings, systemInstruction);
        return;
      }
    } catch (error) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', message: error instanceof Error ? error.message : 'Invalid voice settings.' }));
        clientWs.close();
      }
      return;
    }

    let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    const pendingAudioPayloads: Array<{ data: string; mimeType: string }> = [];

    clientWs.on('message', (rawData) => {
      try {
        const parsed = JSON.parse(rawData.toString());
        const audioPayload = parsed.audio || parsed.media;
        if (!audioPayload) return;

        const formattedAudio =
          typeof audioPayload === 'string'
            ? { data: audioPayload, mimeType: 'audio/pcm;rate=16000' }
            : {
                data: audioPayload.data,
                mimeType: audioPayload.mimeType || 'audio/pcm;rate=16000',
              };

        if (liveSession) {
          liveSession.sendRealtimeInput({ audio: formattedAudio });
        } else {
          pendingAudioPayloads.push(formattedAudio);
        }
      } catch (err) {
        console.error('Error processing client WebSocket message:', err);
      }
    });

    clientWs.on('close', () => {
      if (liveSession) {
        try {
          liveSession.close();
        } catch (e) {
          console.error('Error closing Gemini live session:', e);
        }
        liveSession = null;
      }
    });

    try {
      const google = settings.connections.find(c => c.id === 'google' && c.provider === 'google');
      const ai = googleClient(google?.apiKey);
      const session = await ai.live.connect({
        model: settings.googleLiveModel,
        config: {
          systemInstruction,
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'open' }));
            }
          },
          onmessage: (msg: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            for (const part of msg.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    audioData: part.inlineData.data,
                    transcriptUpdate: null,
                  })
                );
              }
            }

            if (msg.serverContent?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  audioData: null,
                  transcriptUpdate: {
                    role: 'model',
                    text: msg.serverContent.outputTranscription.text,
                    isFinal: false,
                  },
                })
              );
            }

            if (msg.serverContent?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  audioData: null,
                  transcriptUpdate: {
                    role: 'user',
                    text: msg.serverContent.inputTranscription.text,
                    isFinal: false,
                  },
                })
              );
            }

            if (msg.serverContent?.turnComplete) {
              clientWs.send(
                JSON.stringify({
                  audioData: null,
                  transcriptUpdate: {
                    role: 'turn_complete',
                    text: '',
                    isFinal: true,
                  },
                })
              );
            }

            if (msg.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
          onerror: (err: unknown) => {
            console.error('Gemini Live error:', err);
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  message: err instanceof Error ? err.message : 'Live session error',
                })
              );
              clientWs.close();
            }
          },
        },
      });

      if (clientWs.readyState !== WebSocket.OPEN) { session.close(); return; }
      liveSession = session;

      while (pendingAudioPayloads.length > 0) {
        const nextAudio = pendingAudioPayloads.shift();
        if (nextAudio) {
          liveSession.sendRealtimeInput({ audio: nextAudio });
        }
      }
    } catch (error: unknown) {
      console.error('Failed to initialize Gemini Live session:', error);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            message: error instanceof Error ? error.message : 'Failed to connect to Live API',
          })
        );
        clientWs.close();
      }
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', port: PORT });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
