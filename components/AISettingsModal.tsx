import React, { useEffect, useRef, useState } from 'react';
import { AISettings, MODEL_ROLES, ModelRole } from '../aiSettings';
import { loadAISettings, saveAISettings } from '../services/aiSettingsService';

export default function AISettingsModal({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [settings, setSettings] = useState<AISettings>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    loadAISettings().then(setSettings).catch(e => setError(e.message));
  }, []);
  const update = (fn: (draft: AISettings) => void) => setSettings(old => { const next = structuredClone(old!); fn(next); return next; });
  const save = async () => {
    setSaving(true); setError('');
    try {
      const response = await fetch('/api/ai/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aiSettings: settings }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save settings.');
      saveAISettings(settings!); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save settings.'); }
    finally { setSaving(false); }
  };
  const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900';
  return <dialog ref={dialog} onCancel={onClose} className="w-full max-w-3xl rounded-2xl p-0 shadow-xl backdrop:bg-slate-900/50" aria-labelledby="ai-settings-title">
    <div className="p-6 space-y-6">
      <header className="flex justify-between gap-4"><div><h2 id="ai-settings-title" className="text-xl font-bold">AI connections & models</h2><p className="mt-2 text-sm text-slate-600">Connect a provider once. Assign its models to roles used throughout the application.</p></div><button onClick={onClose} aria-label="Close AI settings" className="self-start p-2">✕</button></header>
      <p className="text-sm text-slate-600">Google is the default. Model choices and endpoints are saved on this browser. API keys stay in page memory and must be entered again after reload, unless configured on the server.</p>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
      {!settings && !error && <p role="status">Loading settings…</p>}
      {settings && <>
        <section aria-labelledby="connections-heading" className="space-y-3">
          <h3 id="connections-heading" className="font-semibold">Provider connections</h3>
          {settings.connections.map((connection, i) => <fieldset key={connection.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
            <legend className="px-1 text-sm font-medium">{connection.name}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Connection name<input className={field} value={connection.name} onChange={e => update(s => { s.connections[i].name = e.target.value; })} /></label>
              <label className="text-sm">API type<select className={field} value={connection.provider} disabled={connection.id === 'google'} onChange={e => update(s => { s.connections[i].provider = e.target.value as typeof connection.provider; })}><option value="google">Google Gemini</option><option value="openai-compatible">OpenAI-compatible</option></select></label>
              {connection.provider === 'openai-compatible' && <label className="text-sm sm:col-span-2">API base URL<input type="url" placeholder="https://api.example.com/v1" className={field} value={connection.baseUrl} onChange={e => update(s => { s.connections[i].baseUrl = e.target.value; })} /><span className="text-xs text-slate-500">Include the API prefix (usually /v1), not /chat/completions. Local endpoints are reached from the server.</span></label>}
              <label className="text-sm sm:col-span-2">API key<input type="password" autoComplete="off" className={field} placeholder="Server key if configured; optional for unauthenticated local APIs" value={connection.apiKey || ''} onChange={e => update(s => { s.connections[i].apiKey = e.target.value; })} /></label>
            </div>
            {connection.id !== 'google' && <button className="text-sm text-red-700" onClick={() => update(s => { s.connections.splice(i, 1); for (const role of Object.keys(MODEL_ROLES) as ModelRole[]) if (s.models[role].connectionId === connection.id) s.models[role] = { connectionId: '', model: '' }; })}>Remove connection</button>}
          </fieldset>)}
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => update(s => { s.connections.push({ id: crypto.randomUUID(), name: 'My provider', provider: 'openai-compatible', baseUrl: '' }); })}>Add connection</button>
        </section>
        <section aria-labelledby="models-heading" className="space-y-4">
          <h3 id="models-heading" className="font-semibold">Application-wide model roles</h3>
          {(Object.entries(MODEL_ROLES) as [ModelRole, typeof MODEL_ROLES.reasoning][]).map(([role, info]) => <fieldset key={role} className="space-y-2"><legend className="font-medium text-sm">{info.label}</legend><p className="text-xs text-slate-600">{info.description}</p><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs">Connection<select className={field} value={settings.models[role].connectionId} onChange={e => update(s => { s.models[role].connectionId = e.target.value; })}><option value="">{role === 'stt' || role === 'tts' ? 'Use built-in speech defaults' : 'Select connection'}</option>{settings.connections.filter(c => role !== 'stt' && role !== 'tts' || c.provider === 'openai-compatible').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="text-xs">Model ID<input className={field} placeholder="Exact model ID from your provider" value={settings.models[role].model} onChange={e => update(s => { s.models[role].model = e.target.value; })} /></label></div></fieldset>)}
        </section>
        <section className="space-y-3" aria-labelledby="voice-heading"><h3 id="voice-heading" className="font-semibold">Voice conversation</h3>
          <label className="block text-sm">Voice mode<select className={field} value={settings.voiceMode} onChange={e => update(s => { s.voiceMode = e.target.value as AISettings['voiceMode']; })}><option value="google-live">Google Live (default, realtime audio)</option><option value="speech-pipeline">Speech-to-text → reasoning → text-to-speech</option></select></label>
          {settings.voiceMode === 'google-live' ? <label className="block text-sm">Google Live model<input className={field} value={settings.googleLiveModel} onChange={e => update(s => { s.googleLiveModel = e.target.value; })} /><span className="text-xs text-slate-600">Uses the default Google connection. No separate STT or TTS model is needed for live conversations.</span></label> : <p className="text-xs text-slate-600">Uses the three roles above. Pause after speaking; this is turn-based voice, without interruption during replies. Audio endpoints must support transcription and PCM speech output.</p>}
          <label className="block text-sm">Compatible TTS voice ID<input className={field} value={settings.ttsVoice} onChange={e => update(s => { s.ttsVoice = e.target.value; })} /></label>
        </section>
        <p className="text-xs text-slate-600">Compatible APIs need chat completions, SSE streaming, and instruction-following JSON output. Vision needs image inputs. Live guideline search requires Google; binary PDFs use Google or must be supplied as text/page images. Saving validates configuration, not provider availability.</p>
        <footer className="flex justify-end gap-3"><button className="rounded-lg border px-4 py-2" onClick={onClose}>Cancel</button><button disabled={saving} className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50" onClick={save}>{saving ? 'Saving…' : 'Save settings'}</button></footer>
      </>}
    </div>
  </dialog>;
}
