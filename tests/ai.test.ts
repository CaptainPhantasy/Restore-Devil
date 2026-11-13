import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import { AISettings, DEFAULT_AI_SETTINGS, roleForFeature } from '../aiSettings';
import { defaults, getFeatureClient, messagesFor, parseChatStream, resolve, validateSettings } from '../server/ai/provider';
import { transcribe, synthesize, wavFromPCM } from '../server/ai/speech';

let server: http.Server;
let baseUrl: string;
const requests: { url: string; headers: http.IncomingHttpHeaders; body: string }[] = [];
before(async () => {
  server = http.createServer(async (req, res) => {
    const buffers = [];
    for await (const chunk of req) buffers.push(chunk);
    const body = Buffer.concat(buffers).toString();
    requests.push({ url: req.url!, headers: req.headers, body });
    if (req.url === '/v1/audio/transcriptions') { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ text: 'Kitchen has water damage.' })); return; }
    if (req.url === '/v1/audio/speech') { res.setHeader('Content-Type', 'application/octet-stream'); res.end(Buffer.from([0, 0, 1, 0])); return; }
    const parsed = JSON.parse(body);
    if (parsed.model === 'unauthorized') { res.statusCode = 401; res.end('secret-provider-response'); return; }
    if (parsed.stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.write('data: {"choices":[{"delta":{"content":"Hello "}}]}\r\n\r\n');
      res.end('data: {"choices":[{"delta":{"content":"world"}}]}\n\ndata: [DONE]\n\n');
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: parsed.model === 'bad-json' ? 'not json' : parsed.model === 'bad-schema' ? '{"wrong":true}' : '{"riskScore":"LOW"}' } }] }));
  });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
});
after(() => new Promise<void>(r => server.close(() => r())));
function settings(): AISettings {
  const s = structuredClone(DEFAULT_AI_SETTINGS);
  s.connections.push({ id: 'custom', name: 'Test provider', provider: 'openai-compatible', baseUrl, apiKey: 'user-key' });
  for (const role of ['reasoning', 'vision', 'stt', 'tts'] as const) s.models[role] = { connectionId: 'custom', model: role };
  return s;
}
const schema = { type: 'OBJECT', properties: { riskScore: { type: 'STRING', enum: ['LOW', 'HIGH'] } }, required: ['riskScore'] };

test('Google defaults are preserved and do not disclose keys', () => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'private-google-key';
  const s = defaults();
  assert.equal(s.models.reasoning.connectionId, 'google');
  assert.equal(s.models.vision.connectionId, 'google');
  assert.equal(s.voiceMode, 'google-live');
  assert.ok(!JSON.stringify(s).includes('private-google-key'));
  if (previous === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previous;
});

test('feature routing reuses four roles across the whole app', () => {
  for (const feature of ['translate', 'audit', 'guidelines', 'chat', 'onsite-quote', 'carrier-approval-probability', 'adjuster-playbook', 'devils-advocate-chat']) assert.equal(roleForFeature(feature, {}), 'reasoning');
  for (const feature of ['learn-document', 'analyze-room-damage']) assert.equal(roleForFeature(feature, {}), 'vision');
  assert.equal(roleForFeature('translate', { image: {} }), 'vision');
});

test('configuration supports a shared provider and validates partial/invalid selections', () => {
  const s = settings(); s.voiceMode = 'speech-pipeline';
  assert.deepEqual(validateSettings(s), s);
  s.models.tts.model = '';
  assert.throws(() => validateSettings(s), /both a connection and model/);
  s.models.tts.model = 'tts'; s.connections[1].baseUrl = 'file:///etc/passwd';
  assert.throws(() => validateSettings(s), /HTTP/);
});

test('server credentials cannot be forwarded to a different custom endpoint', () => {
  const previous = { url: process.env.OPENAI_BASE_URL, key: process.env.OPENAI_API_KEY };
  process.env.OPENAI_BASE_URL = `${baseUrl}/server-only`;
  process.env.OPENAI_API_KEY = 'server-secret';
  const s = settings(); delete s.connections[1].apiKey;
  assert.equal(resolve(s, 'reasoning').apiKey, '');
  s.connections[1].baseUrl = process.env.OPENAI_BASE_URL;
  assert.equal(resolve(s, 'reasoning').apiKey, 'server-secret');
  s.connections[1].apiKey = 'override';
  assert.equal(resolve(s, 'reasoning').apiKey, 'override');
  if (previous.url === undefined) delete process.env.OPENAI_BASE_URL; else process.env.OPENAI_BASE_URL = previous.url;
  if (previous.key === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous.key;
});

test('chat preserves roles and streams text using the shared reasoning model', async () => {
  const client = getFeatureClient('chat', { aiSettings: settings() });
  const stream = await client.chats.create({ history: [{ role: 'user', parts: [{ text: 'Before' }] }, { role: 'model', parts: [{ text: 'Reply' }] }], config: { systemInstruction: 'Be helpful', tools: [{ googleSearch: {} }] } }).sendMessageStream({ message: 'Next' });
  let output = '';
  for await (const chunk of stream) output += chunk.text;
  assert.equal(output, 'Hello world');
  const request = requests.at(-1)!;
  assert.equal(request.headers.authorization, 'Bearer user-key');
  const body = JSON.parse(request.body);
  assert.equal(body.model, 'reasoning');
  assert.deepEqual(body.messages.map((m: any) => m.role), ['system', 'user', 'assistant', 'user']);
  assert.match(body.messages[0].content, /No live web search/);
  assert.equal(body.tools, undefined);
});

test('vision sends the selected model and inline image without dropping it', async () => {
  const client = getFeatureClient('translate', { image: {}, aiSettings: settings() });
  const stream = await client.models.generateContentStream({ model: 'ignored-google-default', contents: { parts: [{ inlineData: { mimeType: 'image/png', data: 'YWJj' } }, { text: 'Inspect' }] } });
  for await (const _ of stream) { /* drain */ }
  const body = JSON.parse(requests.at(-1)!.body);
  assert.equal(body.model, 'vision');
  assert.equal(body.messages[0].content[0].image_url.url, 'data:image/png;base64,YWJj');
});

test('structured output validates JSON and schema', async () => {
  const s = settings();
  const params = { contents: 'Audit', config: { responseSchema: schema } };
  assert.equal((await getFeatureClient('audit', { aiSettings: s }).models.generateContent(params)).text, '{"riskScore":"LOW"}');
  s.models.reasoning.model = 'bad-json';
  await assert.rejects(() => getFeatureClient('audit', { aiSettings: s }).models.generateContent(params));
  s.models.reasoning.model = 'bad-schema';
  await assert.rejects(() => getFeatureClient('audit', { aiSettings: s }).models.generateContent(params), /required response fields/);
});

test('PDF and grounded lookup fail explicitly with compatible APIs', () => {
  assert.throws(() => messagesFor({ contents: { parts: [{ inlineData: { mimeType: 'application/pdf', data: 'abc' } }] } }), /not binary PDFs/);
  assert.throws(() => getFeatureClient('guidelines', { aiSettings: settings() }), /Google Search grounding/);
});

test('provider errors do not disclose raw response content', async () => {
  const s = settings(); s.models.reasoning.model = 'unauthorized';
  await assert.rejects(() => getFeatureClient('audit', { aiSettings: s }).models.generateContent({ contents: 'Hello' }), error => {
    assert.match(String(error), /401/); assert.doesNotMatch(String(error), /secret-provider-response/); return true;
  });
});

test('SSE parser handles fragmented UTF-8, final line, and provider errors', async () => {
  const bytes = new TextEncoder().encode('data: {"choices":[{"delta":{"content":"café"}}]}');
  const stream = new ReadableStream({ start(controller) { for (const byte of bytes) controller.enqueue(new Uint8Array([byte])); controller.close(); } });
  const results = [];
  for await (const part of parseChatStream(stream)) results.push(part.text);
  assert.equal(results.join(''), 'café');
  const bad = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: {"error":{"message":"bad"}}\n\n')); c.close(); } });
  await assert.rejects(async () => { for await (const _ of parseChatStream(bad)) {} }, /Provider returned an error/);
});

test('speech roles reuse one endpoint and preserve the required audio contracts', async () => {
  const s = settings();
  const wav = wavFromPCM(Buffer.alloc(320));
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(24), 16000);
  assert.equal(await transcribe(s, wav), 'Kitchen has water damage.');
  const stt = requests.at(-1)!;
  assert.match(stt.headers['content-type']!, /multipart\/form-data/);
  assert.match(stt.body, /name="model"\r\n\r\nstt/);
  assert.deepEqual(await synthesize(s, 'Hello'), Buffer.from([0, 0, 1, 0]));
  assert.deepEqual(JSON.parse(requests.at(-1)!.body), { model: 'tts', input: 'Hello', voice: 'alloy', response_format: 'pcm' });
  await synthesize(s, 'Hello', 'mp3');
  assert.equal(JSON.parse(requests.at(-1)!.body).response_format, 'mp3');
});

test('HTTP and voice routes use the same application-wide roles end to end', { timeout: 20000 }, async () => {
  const { spawn } = await import('node:child_process');
  const { WebSocket } = await import('ws');
  const probe = http.createServer();
  await new Promise<void>(r => probe.listen(0, '127.0.0.1', r));
  const port = (probe.address() as AddressInfo).port;
  await new Promise<void>(r => probe.close(() => r()));
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: process.cwd(), env: { ...process.env, PORT: String(port), NODE_ENV: 'production', GEMINI_API_KEY: 'server-only-google-secret' }, stdio: 'ignore' });
  let ws: InstanceType<typeof WebSocket> | undefined;
  try {
    let started = false;
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) { started = true; break; } } catch {}
      await new Promise(r => setTimeout(r, 50));
    }
    assert.ok(started, 'application server starts');
    const root = `http://127.0.0.1:${port}`;
    const defaultsResponse = await (await fetch(`${root}/api/ai/defaults`)).text();
    assert.ok(!defaultsResponse.includes('server-only-google-secret'));
    const s = settings();
    const post = (path: string, body: any) => fetch(`${root}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, aiSettings: s }) });
    const chat = await post('/api/gemini/chat', { newMessage: 'What is missing?', history: [] });
    assert.equal(chat.status, 200);
    assert.match(await chat.text(), /Hello/);
    const guidelines = await post('/api/gemini/guidelines', { dmeKeyword: 'drying' });
    assert.equal(guidelines.status, 400);
    assert.match((await guidelines.json()).error, /Google Search grounding/);
    const stt = await post('/api/ai/transcribe', { audio: wavFromPCM(Buffer.alloc(320)).toString('base64'), mimeType: 'audio/wav' });
    assert.equal((await stt.json()).text, 'Kitchen has water damage.');
    const tts = await post('/api/ai/speak', { text: 'Read this' });
    assert.equal(tts.headers.get('content-type'), 'audio/mpeg');
    assert.equal((await tts.arrayBuffer()).byteLength, 4);
    s.voiceMode = 'speech-pipeline';
    ws = new WebSocket(`ws://127.0.0.1:${port}/api/live`);
    const events: any[] = [];
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Voice pipeline timed out')), 5000);
      ws!.on('error', reject);
      ws!.on('open', () => ws!.send(JSON.stringify({ type: 'configure', aiSettings: s })));
      ws!.on('message', raw => {
        const event = JSON.parse(raw.toString()); events.push(event);
        if (event.type === 'error') { clearTimeout(timer); reject(new Error(event.message)); }
        if (event.type === 'open') {
          const speech = Buffer.alloc(16000);
          for (let i = 0; i < speech.length; i += 2) speech.writeInt16LE(12000, i);
          for (const frame of [speech, Buffer.alloc(32000)]) ws!.send(JSON.stringify({ audio: { data: frame.toString('base64'), mimeType: 'audio/pcm;rate=16000' } }));
        }
        if (event.transcriptUpdate?.role === 'turn_complete') { clearTimeout(timer); resolve(); }
      });
    });
    assert.ok(events.some(e => e.audioData === Buffer.from([0, 0, 1, 0]).toString('base64')));
    assert.ok(events.some(e => e.transcriptUpdate?.role === 'user'));
    assert.ok(events.some(e => e.transcriptUpdate?.role === 'model'));
  } finally { ws?.terminate(); child.kill(); }
});

test('Google adapter preserves grounding and applies the selected model', async () => {
  const originalFetch = globalThis.fetch;
  let url = '';
  let payload: any;
  globalThis.fetch = async (input, init) => {
    url = String(input);
    payload = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: 'Google answer' }] } }] }), { headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const s = structuredClone(DEFAULT_AI_SETTINGS);
    s.connections[0].apiKey = 'fake-google-test-key';
    s.models.reasoning.model = 'selected-google-model';
    const answer = await getFeatureClient('translate', { aiSettings: s }).models.generateContent({ contents: 'Inspect this', config: { tools: [{ googleSearch: {} }] } });
    assert.equal(answer.text, 'Google answer');
    assert.match(url, /selected-google-model/);
    assert.deepEqual(payload.tools, [{ googleSearch: {} }]);
  } finally { globalThis.fetch = originalFetch; }
});
