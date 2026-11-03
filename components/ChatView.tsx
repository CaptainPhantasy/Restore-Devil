import React, { useState, useRef, useEffect } from 'react';
import { sendChatMessage } from '../services/geminiService';
import { ChatMessage, StandardConfig } from '../types';
import ReactMarkdown from 'react-markdown';
import { Send, User, Loader2 } from 'lucide-react';

interface ChatViewProps {
  config?: StandardConfig;
}

const SUGGESTED_QUESTIONS = [
  'How do I justify 4 days of LGR dehumidifier runtime under ANSI/IICRC S500 when an adjuster tries to cap at 3 days?',
  'What is the difference between Condition 2 and Condition 3 in ANSI/IICRC S520 mold remediation?',
  'Which Xactimate line items apply to a Category 3 sewage backup in a finished basement?',
  'How does Indiana Code IC 27-4-1.5 protect emergency water mitigation and 2-foot drywall flood cuts?',
];

const ChatView: React.FC<ChatViewProps> = ({ config }) => {
  const activeStandard = config?.standard || 'S500';
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'model',
      text: `Welcome to the **RESTORE & RENEW IICRC Compliance Consultant** (Active Focus: **ANSI/IICRC ${activeStandard}**). Ask me about S500 water categories/classes, S520 mold containment protocols, S700 smoke remediation, Xactimate line-item justifications, or Indiana homeowner insurance policy compliance.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (customText?: string) => {
    const messageText = (customText ?? input).trim();
    if (!messageText || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: messageText,
    };
    setMessages(prev => [...prev, userMsg]);
    if (!customText) setInput('');
    setIsLoading(true);

    const botMsgId = (Date.now() + 1).toString();

    try {
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      let createdBotMessage = false;
      const response = await sendChatMessage(
        history,
        userMsg.text,
        streamedText => {
          if (!streamedText) return;
          if (!createdBotMessage) {
            createdBotMessage = true;
            setIsLoading(false);
            setMessages(prev => [
              ...prev,
              { id: botMsgId, role: 'model', text: streamedText },
            ]);
          } else {
            setMessages(prev =>
              prev.map(m => (m.id === botMsgId ? { ...m, text: streamedText } : m))
            );
          }
        },
        config
      );

      let finalText = response.text;
      if (response.groundingChunks && response.groundingChunks.length > 0) {
        const sourcesMd =
          '\n\n**Verified Industry Sources:**\n' +
          response.groundingChunks
            .map(c => (c.web ? `- [${c.web.title}](${c.web.uri})` : ''))
            .filter(s => s)
            .join('\n');
        if (sourcesMd.trim() !== '**Verified Industry Sources:**') {
          finalText += sourcesMd;
        }
      }

      if (!createdBotMessage) {
        setMessages(prev => [
          ...prev,
          { id: botMsgId, role: 'model', text: finalText },
        ]);
      } else {
        setMessages(prev =>
          prev.map(m => (m.id === botMsgId ? { ...m, text: finalText } : m))
        );
      }
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'model',
          text: 'Unable to reach the IICRC compliance engine. Please verify your connection and try again.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col h-[calc(100vh-160px)] bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Header Bar */}
      <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
            alt="Restore & Renew"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded object-contain bg-white border border-slate-200 p-0.5"
          />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              IICRC &amp; Homeowner Policy Compliance Chat
            </h2>
            <p className="text-xs text-slate-500">
              Active Standard Focus: ANSI/IICRC {activeStandard} · Indiana &amp; ISO HO-3 Claims
            </p>
          </div>
        </div>
      </div>

      {/* Messages Viewport */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 ${
              msg.role === 'user' ? 'flex-row-reverse' : ''
            }`}
          >
            {msg.role === 'user' ? (
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
            ) : (
              <img
                src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
                alt="Restore & Renew Assistant"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
              />
            )}

            <div
              className={`max-w-[80%] rounded-xl px-4 py-3 text-sm ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-50 border border-slate-200 text-slate-800'
              }`}
            >
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              </div>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start gap-3">
            <img
              src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
              alt="Restore & Renew Assistant"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
              <span className="text-xs text-slate-600">
                Cross-referencing ANSI/IICRC {activeStandard} &amp; carrier policy guidelines...
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts */}
      {messages.length <= 2 && (
        <div className="px-6 py-2.5 bg-slate-50/60 border-t border-slate-100 flex gap-2 overflow-x-auto scrollbar-hide">
          {SUGGESTED_QUESTIONS.map((q, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleSend(q)}
              className="text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-md px-3 py-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <div className="p-4 bg-slate-50 border-t border-slate-200">
        <div className="flex gap-2">
          <input
            type="text"
            className="flex-1 bg-white border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            placeholder="Ask about S500 water categories, S520 mold containment, Xactimate codes, or adjuster rebuttals..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
            className="bg-slate-900 text-white px-4 py-2.5 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 text-xs font-semibold shrink-0"
          >
            <Send className="w-4 h-4 text-amber-400" />
            <span>Send</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatView;