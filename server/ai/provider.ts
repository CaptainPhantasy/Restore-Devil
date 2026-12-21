import Ajv from 'ajv';
import { GoogleGenAI } from '@google/genai';
import { AISettings, DEFAULT_AI_SETTINGS, ModelRole, roleForFeature } from '../../aiSettings';

export function defaults(): AISettings {
  const result = structuredClone(DEFAULT_AI_SETTINGS);
  result.models.reasoning.model = process.env.GEMINI_TEXT_MODEL || result.models.reasoning.model;
  result.models.vision.model = process.env.GEMINI_VISION_MODEL || result.models.reasoning.model;
  result.googleLiveModel = process.env.GEMINI_LIVE_MODEL || result.googleLiveModel;
  if (process.env.OPENAI_BASE_URL) {
    result.connections.push({ id: 'compatible', name: 'Compatible API (server)', provider: 'openai-compatible', baseUrl: process.env.OPENAI_BASE_URL });
  }
  return result;
}

export function validateSettings(value: unknown): AISettings {
  if (value === undefined) return defaults();
  const s = value as AISettings;
  if (!s || !Array.isArray(s.connections) || !s.connections.length || s.connections.length > 20 || !s.models) throw new Error('Invalid AI settings.');
  const ids = new Set<string>();
  for (const c of s.connections) {
    if (!c.id || ids.has(c.id) || typeof c.name !== 'string' || !['google', 'openai-compatible'].includes(c.provider)) throw new Error('Connections need unique IDs and a supported provider.');
    ids.add(c.id);
    if (c.apiKey !== undefined && typeof c.apiKey !== 'string') throw new Error('Invalid API key.');
    if (c.provider === 'openai-compatible') {
      const url = new URL(c.baseUrl);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('Use an HTTP(S) API base URL without credentials, query, or fragment.');
    }
  }
  for (const role of ['reasoning', 'vision', 'stt', 'tts'] as ModelRole[]) {
    const m = s.models[role];
    if (!m || typeof m.model !== 'string' || typeof m.connectionId !== 'string') throw new Error(`Invalid ${role} model selection.`);
    if (Boolean(m.model.trim()) !== Boolean(m.connectionId)) throw new Error(`Choose both a connection and model for ${role}, or leave both empty.`);
    if (m.connectionId && !ids.has(m.connectionId)) throw new Error(`Unknown connection for ${role}.`);
    if ((role === 'reasoning' || role === 'vision' || s.voiceMode === 'speech-pipeline') && (!m.model.trim() || !ids.has(m.connectionId))) throw new Error(`Choose a connection and model for ${role}.`);
    if (s.voiceMode === 'speech-pipeline' && (role === 'stt' || role === 'tts') && s.connections.find(c => c.id === m.connectionId)?.provider !== 'openai-compatible') throw new Error(`${role} needs an OpenAI-compatible audio endpoint. Google Live handles speech directly in Google voice mode.`);
  }
  if (!['google-live', 'speech-pipeline'].includes(s.voiceMode) || !s.googleLiveModel?.trim() || !s.ttsVoice?.trim()) throw new Error('Invalid voice settings.');
  return structuredClone(s);
}

export function resolve(settings: AISettings, role: ModelRole) {
  const selection = settings.models[role];
  const connection = settings.connections.find(c => c.id === selection.connectionId);
  if (!connection || !selection.model) throw new Error(`Configure the ${role} model in AI settings.`);
  // Server credentials may only be used with the server-configured destination.
  const serverKey = connection.provider === 'google' ? process.env.GEMINI_API_KEY :
    connection.baseUrl.replace(/\/$/, '') === process.env.OPENAI_BASE_URL?.replace(/\/$/, '') ? process.env.OPENAI_API_KEY : undefined;
  return { ...connection, model: selection.model, apiKey: connection.apiKey || serverKey || '' };
}

export function googleClient(key?: string) {
  const apiKey = key || process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Set GEMINI_API_KEY on the server or enter a Google API key in AI settings.');
  return new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
}

export function normalizeSchema(schema: any): any {
  if (Array.isArray(schema)) return schema.map(normalizeSchema);
  if (!schema || typeof schema !== 'object') return schema;
  return Object.fromEntries(Object.entries(schema).map(([key, value]) => [key, key === 'type' && typeof value === 'string' ? value.toLowerCase() : normalizeSchema(value)]));
}

export function messagesFor(params: any): any[] {
  const messages: any[] = [];
  let instruction = params.config?.systemInstruction || '';
  if (params.config?.tools?.length) instruction += '\nNo live web search is available for this request. Do not claim to have searched or verified current sources.';
  if (params.config?.responseSchema) instruction += `\nReturn ONLY valid JSON matching this schema, without markdown fences: ${JSON.stringify(normalizeSchema(params.config.responseSchema))}`;
  if (instruction) messages.push({ role: 'system', content: instruction });
  const contents = typeof params.contents === 'string' ? [{ parts: [{ text: params.contents }] }] : Array.isArray(params.contents) ? params.contents : [params.contents];
  for (const entry of contents) {
    const content = (entry.parts || []).map((part: any) => {
      if (typeof part.text === 'string') return { type: 'text', text: part.text };
      if (part.inlineData?.mimeType?.startsWith('image/')) return { type: 'image_url', image_url: { url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` } };
      if (part.inlineData) throw new Error('This compatible chat adapter supports images and text, not binary PDFs. Upload extracted text or page images, or select Google for Vision & documents.');
      throw new Error('Unsupported input content.');
    });
    messages.push({ role: entry.role === 'model' ? 'assistant' : 'user', content });
  }
  return messages;
}

export async function compatibleFetch(config: ReturnType<typeof resolve>, route: string, body: BodyInit, contentType?: string) {
  const response = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/${route}`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120_000),
    headers: { ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}), ...(contentType ? { 'Content-Type': contentType } : {}) }, body,
  });
  if (!response.ok) throw new Error(`${config.name}: API request failed (${response.status}). Check the endpoint, model, credentials, and required capabilities.`);
  return response;
}

export async function* parseChatStream(body: ReadableStream<Uint8Array>): AsyncGenerator<{ text: string }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        const event = JSON.parse(data);
        if (event.error) throw new Error('Provider returned an error while generating the response.');
        const choice = event.choices?.[0];
        if (choice?.finish_reason === 'length') throw new Error('Model output was truncated. Choose a model with a larger output limit.');
        if (choice?.finish_reason === 'content_filter') throw new Error('Provider declined this request.');
        if (typeof choice?.delta?.content === 'string') yield { text: choice.delta.content };
      }
      if (done) break;
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

export function getFeatureClient(feature: string, body: Record<string, any>): any {
  const settings = validateSettings(body.aiSettings);
  const config = resolve(settings, roleForFeature(feature, body));
  if (config.provider === 'google') {
    const client = googleClient(config.apiKey);
    return {
      models: {
        generateContent: (p: any) => client.models.generateContent({ ...p, model: config.model }),
        generateContentStream: (p: any) => client.models.generateContentStream({ ...p, model: config.model }),
      },
      chats: { create: (p: any) => client.chats.create({ ...p, model: config.model }) },
    };
  }
  if (feature === 'guidelines') throw new Error('Live guideline lookup requires Google Search grounding. Select Google for Text & reasoning to use live lookup. Compatible chat endpoints do not provide a standard web-search protocol.');
  const generate = async (params: any, stream: boolean) => {
    const response = await compatibleFetch(config, 'chat/completions', JSON.stringify({ model: config.model, messages: messagesFor(params), stream }), 'application/json');
    if (stream) {
      if (!response.body) throw new Error('Provider returned no response stream.');
      return parseChatStream(response.body);
    }
    const data = await response.json();
    const choice = data.choices?.[0];
    if (choice?.finish_reason === 'length') throw new Error('Model output was truncated.');
    const text = choice?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw new Error('Provider returned no text response.');
    if (params.config?.responseSchema) {
      const parsed = JSON.parse(text);
      const validator = new Ajv({ strict: false }).compile(normalizeSchema(params.config.responseSchema));
      if (!validator(parsed)) throw new Error('Model returned JSON that does not match the required response fields. Choose a model with reliable structured output.');
    }
    return { text };
  };
  return {
    models: { generateContent: (p: any) => generate(p, false), generateContentStream: (p: any) => generate(p, true) },
    chats: { create: (p: any) => ({ sendMessageStream: ({ message }: any) => generate({ ...p, contents: [...(p.history || []), { role: 'user', parts: [{ text: message }] }] }, true) }) },
  };
}
