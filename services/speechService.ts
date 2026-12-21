import { aiFetch, currentAISettings } from './aiSettingsService';

export function createUtterance(text: string): SpeechSynthesisUtterance {
  return typeof SpeechSynthesisUtterance !== 'undefined' ? new SpeechSynthesisUtterance(text) : { text } as SpeechSynthesisUtterance;
}
let audio: HTMLAudioElement | undefined;
let objectUrl: string | undefined;
let generation = 0;
let abort: AbortController | undefined;
function releaseAudio() {
  audio?.pause(); audio = undefined;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = undefined;
}
export const appSpeech = {
  cancel() {
    generation++; abort?.abort(); abort = undefined;
    releaseAudio(); window.speechSynthesis?.cancel();
  },
  speak(utterance: SpeechSynthesisUtterance) {
    if (!currentAISettings()?.models.tts.connectionId) { window.speechSynthesis?.speak(utterance); return; }
    appSpeech.cancel();
    const request = generation;
    abort = new AbortController();
    void (async () => {
      try {
        const response = await aiFetch('/api/ai/speak', { method: 'POST', signal: abort!.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: utterance.text }) });
        if (!response.ok) throw new Error((await response.json()).error || 'Speech failed.');
        const blob = await response.blob();
        if (generation !== request) return;
        objectUrl = URL.createObjectURL(blob);
        audio = new Audio(objectUrl);
        audio.onended = () => { releaseAudio(); utterance.onend?.call(utterance, new Event('end') as SpeechSynthesisEvent); };
        audio.onerror = () => { releaseAudio(); utterance.onerror?.call(utterance, new Event('error') as SpeechSynthesisErrorEvent); };
        await audio.play();
      } catch (error) {
        if (generation !== request) return;
        releaseAudio();
        window.dispatchEvent(new CustomEvent('ai-error', { detail: error instanceof Error ? error.message : 'Speech failed.' }));
        utterance.onerror?.call(utterance, new Event('error') as SpeechSynthesisErrorEvent);
      }
    })();
  },
};

/** Selects configured STT at start time, so changing settings needs no remount. */
export class AppSpeechRecognition {
  continuous = true;
  interimResults = true;
  onresult?: (event: any) => void;
  onerror?: (event: any) => void;
  onend?: () => void;
  private recorder?: MediaRecorder;
  private stream?: MediaStream;
  private native: any;
  private recording = false;
  private timer?: ReturnType<typeof setTimeout>;
  private disposed = false;
  private generation = 0;
  async start() {
    if (this.recording || this.native) return;
    const session = ++this.generation;
    this.disposed = false;
    if (!currentAISettings()?.models.stt.connectionId) {
      const Native = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!Native) { this.fail(new Error('Configure a speech-to-text model in AI settings, or use a browser with dictation support.')); return; }
      this.native = new Native();
      Object.assign(this.native, { continuous: this.continuous, interimResults: this.interimResults, onresult: this.onresult, onerror: this.onerror, onend: this.onend });
      this.native.start(); return;
    }
    this.recording = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.recording || session !== this.generation) { stream.getTracks().forEach(t => t.stop()); return; }
      this.stream = stream;
      const recorder = this.recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      this.recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      this.recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        if (this.disposed || session !== this.generation) return;
        clearTimeout(this.timer);
        this.recording = false;
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType });
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let binary = '';
          for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
          const response = await aiFetch('/api/ai/transcribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: btoa(binary), mimeType: blob.type }) });
          if (!response.ok) throw new Error((await response.json()).error || 'Transcription failed.');
          const { text } = await response.json();
          if (this.disposed || session !== this.generation) return;
          const result: any = [{ transcript: text }]; result.isFinal = true;
          this.onresult?.({ resultIndex: 0, results: [result] });
          this.onend?.();
        } catch (e) { if (!this.disposed && session === this.generation) this.fail(e); }
      };
      this.recorder.start();
      this.timer = setTimeout(() => this.stop(), 60000);
    } catch (e) { if (!this.disposed && session === this.generation) this.fail(e); }
  }
  stop() {
    this.recording = false;
    clearTimeout(this.timer);
    if (this.native) { this.native.stop(); this.native = undefined; }
    if (this.recorder?.state === 'recording') this.recorder.stop();
  }
  abort() { this.disposed = true; this.stop(); this.stream?.getTracks().forEach(t => t.stop()); }
  private fail(error: unknown) {
    this.recording = false;
    this.stream?.getTracks().forEach(t => t.stop());
    window.dispatchEvent(new CustomEvent('ai-error', { detail: error instanceof Error ? error.message : 'Dictation failed.' }));
    this.onerror?.(error); this.onend?.();
  }
}
