import { AISettings, DEFAULT_AI_SETTINGS } from '../aiSettings';
const PREFERENCES_KEY = 'restore_devil_ai_preferences_v1';
let settings: AISettings | undefined;
try {
  const stored = localStorage.getItem(PREFERENCES_KEY);
  if (stored) {
    settings = JSON.parse(stored);
    // Never restore credentials from persisted preferences.
    settings?.connections.forEach(c => { delete c.apiKey; });
  }
} catch { settings = undefined; }
export async function loadAISettings(): Promise<AISettings> {
  if (!settings) {
    const response = await fetch('/api/ai/defaults');
    if (!response.ok) throw new Error('Unable to load AI settings.');
    settings = await response.json();
  }
  return structuredClone(settings!);
}
export function saveAISettings(value: AISettings) {
  const preferences = structuredClone(value);
  preferences.connections.forEach(c => { delete c.apiKey; });
  localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  settings = structuredClone(value);
}
export function currentAISettings(): AISettings | undefined {
  return settings ? structuredClone(settings) : undefined;
}
export async function aiFetch(url: string, init: RequestInit): Promise<Response> {
  const body = JSON.parse(String(init.body || '{}'));
  return fetch(url, { ...init, body: JSON.stringify({ ...body, aiSettings: settings }) });
}
export { DEFAULT_AI_SETTINGS };
