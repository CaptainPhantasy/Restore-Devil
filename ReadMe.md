# RestoreDevil

Restoration field notes, room intake, estimates, carrier-document analysis, compliance review, and voice assistance. The existing Google Gemini integration remains the default. You can also use OpenAI-compatible providers, including self-hosted servers, with different models for different capabilities.

## Run locally

Requires Node.js 22.18+ (Node 24 recommended).

```sh
npm install
cp .env.example .env.local
# Set GEMINI_API_KEY in .env.local, then:
npm run dev
```

Open http://localhost:3000. The Express server proxies AI requests; do not expose provider keys in Vite environment variables. The server loads `.env.local` and `.env`; actual environment variables take precedence.

```sh
npm run lint
npm test
# Optional browser UI checks:
npx playwright install chromium
npm run test:browser
npm run build
NODE_ENV=production npm start
```

`vite preview` previews static assets only; use the Express server for AI endpoints. Camera and microphone access require HTTPS outside localhost.

## Configure once, use everywhere

Open **AI settings** in the application header:

1. Add a named provider connection, its API base URL (such as `https://api.example.com/v1`), and optionally its API key. A connection can serve multiple model roles. Unauthenticated local servers can leave the key empty.
2. Assign model IDs to **Text & reasoning**, **Vision & documents**, and, optionally, **Speech-to-text** and **Text-to-speech**. These are application-wide roles, not individual feature configurations. You may assign the same model and connection to several roles.
3. Keep **Google Live** for the existing realtime voice experience, or choose the **speech pipeline** to combine your STT, reasoning, and TTS selections.
4. Save. Configuration validation does not make a billable model request and does not prove that a model exists or supports a capability.

For example, one compatible connection can provide a reasoning model and a vision model, while a second local connection supplies both STT and TTS. Twenty features still use those four role selections; no feature needs its own key or endpoint.

Preferences persist in this browser. User-entered keys remain in page memory and are cleared by reload; server-configured credentials do not need re-entry. Keys are never written to browser storage or sent in WebSocket URLs. Changes apply to new requests and new voice sessions; reconnect an active voice session after changing settings. Canceling the settings dialog leaves the active configuration unchanged.

Base URLs are reached **from the Express server**, not from the browser. Include `/v1` if your provider requires it, but do not append `/chat/completions`, queries, or credentials. A local endpoint such as `http://localhost:1234/v1` refers to the server machine. Use HTTPS for remote services.

### Default Google models

The application preserves the repository's existing IDs:

| Setting | Default | Required capability |
| --- | --- | --- |
| `GEMINI_TEXT_MODEL` | `gemini-3.8-flash` | Instruction-following text/reasoning, streaming, structured JSON; Google Search for grounded features |
| `GEMINI_VISION_MODEL` | Same as text model | Image input, document/PDF input, structured JSON |
| `GEMINI_LIVE_MODEL` | `gemini-3.8-live` | Gemini Live bidirectional audio, input/output transcription, PCM audio output |

**These inherited model IDs have not been verified against your Google account.** Use exact IDs available to your account; availability, quotas, and tool support vary. Override them through server environment variables or the settings screen. A text-only Gemini model cannot replace a Live model.

Google Live uses the default Google connection and the Kore voice, preserving the original integration. It does not require separate STT or TTS configuration. With no speech roles selected, ordinary read-aloud and dictation controls retain browser speech defaults, which may use browser/OS services and are not guaranteed to work offline.

## Model requirements by feature

| Feature | Shared role | Required model/API capabilities |
| --- | --- | --- |
| Scope translation without images; batch translation | Text & reasoning | Text instructions, chat-completion SSE streaming |
| Scope translation with an image | Vision & documents | Image input plus streaming text |
| Compliance audit; batch audit; carrier assessment | Text & reasoning | Reasoning over supplied evidence; valid JSON matching the requested schema |
| AI on-site quote; adjuster playbook | Text & reasoning | Numerical/text reasoning and structured JSON |
| Assistant chat; adjuster roleplay | Text & reasoning | Multi-turn messages and SSE streaming |
| Room damage analysis | Vision & documents | Image input, text instructions, structured JSON |
| Carrier document learning | Vision & documents | Text/image understanding and structured JSON; binary PDFs require the Google adapter |
| Live guideline lookup | Text & reasoning, **Google only** | Google Search grounding; plain chat APIs cannot perform this lookup |
| Dictation | Speech-to-text if selected | Multipart `/audio/transcriptions`, JSON `{ "text": "…" }`; browser-recorded WebM/MP4/Ogg input as supported by the browser |
| Read aloud throughout the application | Text-to-speech if selected | `/audio/speech`, requested MP3 output, a valid voice ID |
| Voice conversation: Google mode | Google Live model | Gemini Live protocol, realtime audio and transcription |
| Voice conversation: compatible mode | STT → Text & reasoning → TTS | WAV transcription, text reasoning, 24 kHz mono signed 16-bit little-endian PCM speech output |
| Manual intake, measurements, local quote calculation, signatures, history | None | No model required for the local operation |

A dedicated “reasoning” API is not required: the selected text model must be capable of the reasoning tasks and reliable structured output. Model labels alone do not establish suitability. Verify calculations and insurance/standards claims before use. Existing prompts and pricing calculations have not been substantively changed by the provider integration.

### OpenAI-compatible contract

This adapter targets **Chat Completions**, not the Responses API:

- `POST {baseURL}/chat/completions` accepts `model`, `messages`, and `stream`. System instructions and user/assistant history must be supported.
- Streaming returns SSE `data:` records with `choices[0].delta.content`, optionally ending with `[DONE]`.
- Non-streaming returns `choices[0].message.content` as a string.
- Vision requests use `image_url` content parts with base64 data URLs.
- Structured responses are requested through explicit JSON-schema instructions and validated on the server. This avoids requiring vendor-specific `response_format`, reasoning parameters, or tool extensions. Malformed or schema-invalid JSON is an error, not a successful result.
- Compatible endpoints do not receive Google search tools or Google thinking settings. Translation/chat prompts explicitly state that live search is unavailable. The dedicated live guideline lookup reports that Google grounding is required rather than silently returning ungrounded results.
- Binary PDF transport is not standardized across compatible providers. Upload extracted text or page images, or select Google for Vision & documents. The adapter rejects binary PDF requests explicitly; it does not silently discard attachments.
- Provider HTTP errors are reported with status and configuration guidance without echoing raw provider responses or credentials. Requests time out after 120 seconds; redirects are rejected.

“OpenAI-compatible” is not a guarantee that all providers support images, speech, streaming, or structured results. Only select roles that the endpoint and model actually support. There is no automatic fallback to a different provider, avoiding unexpected data transfer or charges.

### Speech behavior

In compatible voice mode, the server groups 16 kHz microphone PCM into turns after approximately 0.9 seconds of silence, capped at 30 seconds. It transcribes WAV audio, sends the transcript and recent conversation to the reasoning model, then synthesizes 24 kHz PCM. This is a **turn-based pipeline**, not a low-latency realtime protocol replacement. Microphone frames are ignored while a reply is processing/playing; interruption is not supported in this mode. Use headphones for best results.

Speech models can share a connection or use separate providers. `/audio/transcriptions` must accept multipart `file`, `model`, and `response_format=json`; `/audio/speech` must accept `model`, `input`, `voice`, and `response_format` (`pcm` for conversation, `mp3` for read-aloud). A chat-only model cannot substitute for STT/TTS. Configure a voice supported by your provider. Dictation is transcribed when stopped (or at the 60-second recording limit).

Google realtime sessions continue to use the original Google protocol. The `/api/live` application bridge now requires an initial JSON `{ "type": "configure", "aiSettings": ... }` message before microphone frames; omit `aiSettings` to use server defaults. API keys are transmitted only in request bodies or the initial WebSocket message over your application connection.

## Server configuration

```dotenv
GEMINI_API_KEY=your-google-key
# Optional model overrides:
GEMINI_TEXT_MODEL=gemini-3.8-flash
GEMINI_VISION_MODEL=gemini-3.8-flash
GEMINI_LIVE_MODEL=gemini-3.8-live

# Optional reusable compatible connection (does not change Google defaults):
OPENAI_BASE_URL=https://api.example.com/v1
OPENAI_API_KEY=your-compatible-key
PORT=3000
```

Server-compatible credentials are used only when a connection's base URL matches `OPENAI_BASE_URL`; they are not forwarded to arbitrary user-supplied destinations. A user-entered key takes precedence for its connection. `/api/ai/defaults` returns connection metadata and model defaults, never server keys.

This application currently assumes a trusted local/single-user server. It has no multi-user authentication or account-level secret store. Before public hosting, add authentication, authorization, and a deployment-specific outbound endpoint policy; provider configuration must not be exposed as an anonymous proxy. Do not commit `.env` files.

## Verification

`npm test` uses local mock providers, without cloud keys or billable calls, to check role routing, credential boundaries, streamed chat, vision transport, JSON validation, unsupported PDF/search behavior, and speech contracts. Build/type checks do not verify cloud model availability, microphone quality, or provider-specific compatibility; exercise configured models with your own account before relying on them.

## Broader suite work

The repository currently retains the existing web UI plus the new shared AI settings. The planned five-workspace redesign, supplied RestoreDevil artwork integration, WatermelonDB migration, and native iOS/Android applications are separate outstanding implementation work. This provider layer is designed to give those workspaces the same shared model roles; it does not claim those migrations are already complete.
