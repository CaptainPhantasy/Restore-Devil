import { aiFetch, currentAISettings } from './aiSettingsService';
import {
  GroundingChunk,
  TranslationResult,
  MockAuditResult,
  ImageAttachment,
  StandardConfig,
  LearnedCarrierDocument,
  HomeownerQuote,
  CarrierApprovalScore,
  DevilsAdvocatePlaybook,
  RoomIntakeItem,
} from "../types";

/**
 * Helper to consume Server-Sent Events (SSE) streams from the backend.
 */
async function consumeSseStream(
  response: Response,
  onChunk?: (accumulatedText: string, groundingChunks?: GroundingChunk[]) => void
): Promise<{ text: string; groundingChunks?: GroundingChunk[] }> {
  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson.error) errorMessage = errJson.error;
    } catch {
      // Ignore JSON parse error
    }
    throw new Error(errorMessage);
  }

  if (!response.body) {
    throw new Error("ReadableStream not supported in this browser.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulatedText = "";
  let latestGroundingChunks: GroundingChunk[] | undefined = undefined;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";

    for (const event of events) {
      const lines = event.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const dataStr = line.slice(6).trim();
          if (!dataStr) continue;

          const parsed = JSON.parse(dataStr);
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.done) {
            continue;
          }
          if (typeof parsed.text === "string" && parsed.text.length > 0) {
            accumulatedText += parsed.text;
          }
          if (Array.isArray(parsed.groundingChunks) && parsed.groundingChunks.length > 0) {
            latestGroundingChunks = parsed.groundingChunks;
          }
          if (onChunk) {
            onChunk(accumulatedText, latestGroundingChunks);
          }
        }
      }
    }
  }

  return {
    text: accumulatedText || "No response generated.",
    groundingChunks: latestGroundingChunks,
  };
}

/**
 * Translates technician field notes into IICRC & Homeowner Insurance compliant narratives via server-side streaming Gemini API.
 */
export const translateClinicalNotes = async (
  input: string,
  image?: ImageAttachment,
  evvMetadata?: { latitude: number; longitude: number; timestamp: string; duration: number },
  onStreamChunk?: (text: string, groundingChunks?: GroundingChunk[]) => void,
  standardConfig?: StandardConfig,
  learnedRules?: string[]
): Promise<TranslationResult> => {
  try {
    const response = await aiFetch("/api/gemini/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input,
        image: image ? { mimeType: image.mimeType, data: image.data } : undefined,
        evvMetadata,
        standardConfig,
        learnedRules,
      }),
    });

    const res = await consumeSseStream(response, onStreamChunk);
    return {
      ...res,
      standardUsed: standardConfig?.standard || 'S500',
    };
  } catch (error) {
    console.error("Translation error:", error);
    throw error;
  }
};

/**
 * Runs a Carrier Desk Adjuster Mock Audit on the generated restoration scope via the server.
 */
export const runMockAudit = async (
  clinicalNote: string,
  standardConfig?: StandardConfig,
  learnedRules?: string[]
): Promise<MockAuditResult> => {
  try {
    const response = await aiFetch("/api/gemini/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clinicalNote, standardConfig, learnedRules }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || `Audit failed with status ${response.status}`);
    }

    return (await response.json()) as MockAuditResult;
  } catch (error) {
    console.error("Audit error:", error);
    throw {
      riskScore: "HIGH",
      auditorFeedback: error instanceof Error ? error.message : "System error during carrier audit. Verify moisture baselines and IICRC citations manually.",
      missingCriteria: ["Manual verification required"],
    };
  }
};

/**
 * Fetches real-time IICRC & Homeowner Insurance Guidelines using server-side Search Grounding.
 */
export const fetchDMEGuidelines = async (dmeKeyword: string, standard?: string): Promise<string[]> => {
  try {
    const response = await aiFetch("/api/gemini/guidelines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dmeKeyword, standard }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `Guidelines request failed with status ${response.status}`);
    }

    return (await response.json()) as string[];
  } catch (error) {
    console.error("Guideline fetch error:", error);
    return [error instanceof Error ? error.message : "Unable to load live IICRC guidelines. Please verify manually."];
  }
};

/**
 * Analyzes an uploaded carrier acceptance or rejection document (PDF, TXT, DOCX, MD, Image) for recursive learning.
 */
export const analyzeCarrierDocument = async (payload: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  outcomeHint?: 'ACCEPTANCE' | 'REJECTION' | 'AUTO';
}): Promise<Omit<LearnedCarrierDocument, 'id' | 'timestamp' | 'fileName' | 'fileType'>> => {
  const response = await aiFetch("/api/gemini/learn-document", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let errMsg = `Document analysis failed (${response.status})`;
    try {
      const errData = await response.json();
      if (errData.error) errMsg = errData.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return await response.json();
};

/**
 * Sends a message to the IICRC & Insurance Compliance Assistant via server-side streaming.
 */
export const sendChatMessage = async (
  history: { role: string; parts: { text: string }[] }[],
  newMessage: string,
  onStreamChunk?: (text: string, groundingChunks?: GroundingChunk[]) => void,
  standardConfig?: StandardConfig
) => {
  try {
    const response = await aiFetch("/api/gemini/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history, newMessage, standardConfig }),
    });

    return await consumeSseStream(response, onStreamChunk);
  } catch (error) {
    console.error("Chat error:", error);
    throw error;
  }
};

export interface LiveSessionController {
  sendRealtimeInput: (input: {
    audio?: { data: string; mimeType: string };
    media?: { data: string; mimeType: string };
  }) => void;
  close: () => void;
}

/**
 * Connects to the server-side Live API WebSocket bridge for real-time voice consultation.
 */
export const connectLiveSession = async (
  onOpen: () => void,
  onMessage: (
    audioData: string | null,
    transcript: { role: 'user' | 'model'; text: string; isFinal: boolean } | null
  ) => void,
  onClose: () => void,
  onError: (e: Error) => void,
  topic?: string
): Promise<LiveSessionController> => {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const query = topic ? `?topic=${encodeURIComponent(topic)}` : "";
  const wsUrl = `${protocol}//${window.location.host}/api/live${query}`;

  return new Promise<LiveSessionController>((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let resolved = false;
    ws.onopen = () => ws.send(JSON.stringify({ type: 'configure', aiSettings: currentAISettings() }));

    const controller: LiveSessionController = {
      sendRealtimeInput: (input) => {
        if (ws.readyState === WebSocket.OPEN) {
          const audio = input.audio || input.media;
          if (audio) {
            ws.send(JSON.stringify({ audio }));
          }
        }
      },
      close: () => {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      },
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        if (msg.type === "open") {
          if (!resolved) {
            resolved = true;
            resolve(controller);
          }
          onOpen();
          return;
        }

        if (msg.type === "error") {
          const err = new Error(msg.message || "Live session error");
          if (!resolved) {
            resolved = true;
            reject(err);
          }
          onError(err);
          return;
        }

        if (msg.audioData || msg.transcriptUpdate) {
          onMessage(msg.audioData || null, msg.transcriptUpdate || null);
        }
      } catch (e) {
        console.error("Failed to parse WebSocket message:", e);
      }
    };

    ws.onclose = () => {
      if (!resolved) { resolved = true; reject(new Error('Voice connection closed before initialization.')); }
      onClose();
    };

    ws.onerror = () => {
      const err = new Error("WebSocket connection error");
      if (!resolved) {
        resolved = true;
        reject(err);
      }
      onError(err);
    };
  });
};

// Helper for audio processing (Blob creation for Live API input)
export function createPcmBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }

  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);

  return {
    data: base64,
    mimeType: 'audio/pcm;rate=16000',
  };
}

/**
 * 1. Generates an immediate on-site emergency Homeowner Quote with Xactimate price benchmarks and plain English explanation.
 */
export const generateOnSiteQuote = async (payload: {
  customerName?: string;
  propertyAddress?: string;
  claimTitle?: string;
  deductibleAmount?: number;
  standardConfig?: StandardConfig;
  notes?: string;
  rooms?: any[];
  learnedRules?: string[];
}): Promise<HomeownerQuote> => {
  const response = await aiFetch('/api/gemini/onsite-quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let errMsg = `Quote generation failed (${response.status})`;
    try {
      const err = await response.json();
      if (err.error) errMsg = err.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return await response.json();
};

/**
 * 2. Predicts Carrier Approval Probability Index (0-100%) and provides hardened defensive arguments.
 */
export const predictCarrierApprovalProbability = async (
  quoteOrScopeText: string,
  standardConfig?: StandardConfig,
  learnedRules?: string[]
): Promise<CarrierApprovalScore> => {
  const response = await aiFetch('/api/gemini/carrier-approval-probability', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quoteOrScopeText, standardConfig, learnedRules }),
  });

  if (!response.ok) {
    let errMsg = `Carrier probability scoring failed (${response.status})`;
    try {
      const err = await response.json();
      if (err.error) errMsg = err.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return await response.json();
};

/**
 * 3. Generates the Adjuster Objection Playbook with Top 5 challenges & exact contractor phone scripts.
 */
export const generateAdjusterPlaybook = async (
  quoteOrScopeText: string,
  standardConfig?: StandardConfig,
  learnedRules?: string[]
): Promise<DevilsAdvocatePlaybook> => {
  const response = await aiFetch('/api/gemini/adjuster-playbook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quoteOrScopeText, standardConfig, learnedRules }),
  });

  if (!response.ok) {
    let errMsg = `Playbook generation failed (${response.status})`;
    try {
      const err = await response.json();
      if (err.error) errMsg = err.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return await response.json();
};

/**
 * 4. Sends a message to the Devil's Advocate Adjuster Roleplay via server-side streaming.
 */
export const sendDevilsAdvocateMessage = async (
  history: { role: string; parts: { text: string }[] }[],
  newMessage: string,
  quoteSummary?: string,
  onStreamChunk?: (text: string) => void,
  standardConfig?: StandardConfig
) => {
  const response = await aiFetch('/api/gemini/devils-advocate-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ history, newMessage, quoteSummary, standardConfig }),
  });

  return await consumeSseStream(response, onStreamChunk ? (accumulated) => onStreamChunk(accumulated) : undefined);
};

/**
 * 5. Analyzes room-by-room damage using vision and field notes for rapid intake.
 */
export const analyzeRoomDamage = async (payload: {
  roomName: string;
  fieldNotes?: string;
  image?: ImageAttachment;
  standardConfig?: StandardConfig;
}): Promise<Partial<RoomIntakeItem>> => {
  const response = await aiFetch('/api/gemini/analyze-room-damage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      roomName: payload.roomName,
      fieldNotes: payload.fieldNotes,
      image: payload.image ? { mimeType: payload.image.mimeType, data: payload.image.data } : undefined,
      standardConfig: payload.standardConfig,
    }),
  });

  if (!response.ok) {
    let errMsg = `Room damage analysis failed (${response.status})`;
    try {
      const err = await response.json();
      if (err.error) errMsg = err.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return await response.json();
};