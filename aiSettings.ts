/** Public configuration contains no server credentials. User keys stay in page memory. */
export type ModelRole = 'reasoning' | 'vision' | 'stt' | 'tts';
export interface AIConnection {
  id: string;
  name: string;
  provider: 'google' | 'openai-compatible';
  baseUrl: string;
  apiKey?: string;
}
export interface ModelSelection {
  connectionId: string;
  model: string;
}
export interface AISettings {
  connections: AIConnection[];
  models: Record<ModelRole, ModelSelection>;
  voiceMode: 'google-live' | 'speech-pipeline';
  googleLiveModel: string;
  ttsVoice: string;
}
export const MODEL_ROLES: Record<ModelRole, { label: string; description: string }> = {
  reasoning: { label: 'Text & reasoning', description: 'Translation, batch processing, estimates, audits, compliance, playbooks, chat, and voice answers. Must follow instructions and return valid JSON.' },
  vision: { label: 'Vision & documents', description: 'Room photos, image-assisted translation, and carrier documents. Must accept images and return valid JSON. PDF support depends on the provider.' },
  stt: { label: 'Speech-to-text', description: 'Transcribes voice input in the speech pipeline. Requires /audio/transcriptions with WAV input.' },
  tts: { label: 'Text-to-speech', description: 'Speaks answers in the speech pipeline. Requires /audio/speech with 24 kHz signed 16-bit PCM output.' },
};
export const DEFAULT_AI_SETTINGS: AISettings = {
  connections: [{ id: 'google', name: 'Google (server default)', provider: 'google', baseUrl: '' }],
  models: {
    reasoning: { connectionId: 'google', model: 'gemini-3.8-flash' },
    vision: { connectionId: 'google', model: 'gemini-3.8-flash' },
    stt: { connectionId: '', model: '' },
    tts: { connectionId: '', model: '' },
  },
  voiceMode: 'google-live',
  googleLiveModel: 'gemini-3.8-live',
  ttsVoice: 'alloy',
};
export function roleForFeature(feature: string, body: Record<string, any>): ModelRole {
  if (feature === 'learn-document' || feature === 'analyze-room-damage' || (feature === 'translate' && body.image)) return 'vision';
  return 'reasoning';
}
