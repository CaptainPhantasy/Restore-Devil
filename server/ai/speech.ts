import { WebSocket } from 'ws';
import { AISettings } from '../../aiSettings';
import { compatibleFetch, getFeatureClient, resolve } from './provider';

export function wavFromPCM(pcm: Buffer): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(16000, 24); header.writeUInt32LE(32000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
export async function transcribe(settings: AISettings, audio: Buffer, mimeType = 'audio/wav') {
  const config = resolve(settings, 'stt');
  if (config.provider !== 'openai-compatible') throw new Error('Select an OpenAI-compatible STT model.');
  const form = new FormData();
  const extension = mimeType.includes('webm') ? 'webm' : mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'wav';
  form.append('file', new Blob([new Uint8Array(audio)], { type: mimeType }), `speech.${extension}`);
  form.append('model', config.model);
  form.append('response_format', 'json');
  const response = await compatibleFetch(config, 'audio/transcriptions', form);
  const data = await response.json();
  if (typeof data.text !== 'string') throw new Error('STT provider must return a JSON text field.');
  return data.text;
}
export async function synthesize(settings: AISettings, text: string, format: 'pcm' | 'mp3' = 'pcm') {
  const config = resolve(settings, 'tts');
  if (config.provider !== 'openai-compatible') throw new Error('Select an OpenAI-compatible TTS model.');
  const response = await compatibleFetch(config, 'audio/speech', JSON.stringify({ model: config.model, input: text, voice: settings.ttsVoice, response_format: format }), 'application/json');
  return Buffer.from(await response.arrayBuffer());
}

/** Turn-based alternative to Gemini Live. 16 kHz mono input, 24 kHz mono output. */
export function startSpeechPipeline(ws: WebSocket, settings: AISettings, instruction: string) {
  resolve(settings, 'stt'); resolve(settings, 'tts');
  let frames: Buffer[] = [];
  let size = 0;
  let silentBytes = 0;
  let busy = false;
  let closed = false;
  let mutedUntil = 0;
  const history: any[] = [];
  const send = (data: any) => { if (!closed && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
  const processTurn = async () => {
    const pcm = Buffer.concat(frames);
    frames = []; size = 0; silentBytes = 0;
    if (pcm.length < 6400 || busy) return;
    busy = true;
    try {
      const text = await transcribe(settings, wavFromPCM(pcm));
      if (closed || !text.trim()) return;
      send({ transcriptUpdate: { role: 'user', text, isFinal: true } });
      const ai = getFeatureClient('chat', { aiSettings: settings });
      const result = await ai.models.generateContent({ contents: [...history, { role: 'user', parts: [{ text }] }], config: { systemInstruction: `${instruction}\nKeep spoken replies under 150 words.` } });
      if (closed) return;
      const answer = result.text || '';
      send({ transcriptUpdate: { role: 'model', text: answer, isFinal: true } });
      history.push({ role: 'user', parts: [{ text }] }, { role: 'model', parts: [{ text: answer }] });
      if (history.length > 20) history.splice(0, history.length - 20);
      const audio = await synthesize(settings, answer);
      if (audio.length % 2) throw new Error('TTS returned invalid PCM audio. Select a provider supporting 24 kHz mono PCM16.');
      // Avoid treating the synthesized reply as a new microphone turn.
      mutedUntil = Date.now() + audio.length / 48 + 250;
      send({ audioData: audio.toString('base64') });
      send({ transcriptUpdate: { role: 'turn_complete', text: '', isFinal: true } });
    } catch (error) {
      send({ type: 'error', message: error instanceof Error ? error.message : 'Speech pipeline failed.' });
      ws.close();
    } finally { busy = false; }
  };
  ws.on('message', raw => {
    if (busy || closed || Date.now() < mutedUntil) return;
    try {
      const payload = JSON.parse(raw.toString()).audio;
      if (!payload?.data) return;
      if (payload.mimeType !== 'audio/pcm;rate=16000') throw new Error('Voice input must be 16 kHz PCM.');
      const frame = Buffer.from(payload.data, 'base64');
      if (frame.length > 64000 || frame.length % 2) throw new Error('Invalid audio frame.');
      let energy = 0;
      for (let i = 0; i < frame.length; i += 2) energy += (frame.readInt16LE(i) / 32768) ** 2;
      const silent = Math.sqrt(energy / Math.max(1, frame.length / 2)) < 0.012;
      if (silent && !size) return;
      frames.push(frame); size += frame.length;
      silentBytes = silent ? silentBytes + frame.length : 0;
      if (silentBytes >= 28800 || size >= 960000) void processTurn();
    } catch { send({ type: 'error', message: 'Invalid voice audio frame.' }); ws.close(); }
  });
  ws.on('close', () => { closed = true; frames = []; });
  send({ type: 'open' });
}
