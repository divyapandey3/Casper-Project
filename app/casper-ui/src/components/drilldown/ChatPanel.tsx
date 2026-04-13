import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2 } from 'lucide-react';
import type { ChatMessage, SuggestedPrompt } from '../../types';

interface ChatPanelProps {
  incidentId: string;
  suggestedPrompts: SuggestedPrompt[];
}

/* ------------------------------------------------------------------ */
/*  Mock response logic                                                */
/* ------------------------------------------------------------------ */

function getMockResponse(question: string): { message: string; agentId: string } {
  const q = question.toLowerCase();

  const agentId = 'Pricing Error Agent';

  if (q.includes('customer') || q.includes('affected')) {
    return {
      agentId,
      message:
        '12 customers are affected. The 3 strategic accounts are: ACME Corp (15 orders, €850K), GlobalTech (12 orders, €620K), and MegaRetail (8 orders, €430K). The remaining 9 accounts have smaller exposure totaling €400K.',
    };
  }

  if (q.includes('zpr2') || q.includes('new condition') || q.includes('alternative')) {
    return {
      agentId,
      message:
        'ZPR2 is a domestic-only pricing condition type. Your 45 stuck orders include 28 export orders that reference condition type ZPR1 specifically. Creating ZPR2 would not resolve these — you\'d need to manually update each order\'s condition reference. Extending ZPR1 validity is the recommended approach as it requires no order-level changes.',
    };
  }

  if (q.includes('reprice') || q.includes('auto') || q.includes('after the fix')) {
    return {
      agentId,
      message:
        "Yes. Once ZPR1 validity is extended in VK11, the 45 blocked orders will auto-reprice during the next billing run (scheduled daily at 02:00 UTC). No manual repricing needed. Orders will move from status 'blocked' to 'ready for delivery' within the billing cycle.",
    };
  }

  if (q.includes('risk')) {
    return {
      agentId,
      message:
        'The fix carries minimal risk:\n\n1. **Scope**: Only affects material group ELECTRONICS with condition type ZPR1\n2. **Reversibility**: Validity dates can be adjusted back in VK12 if needed\n3. **Side effects**: No impact on other condition types or material groups\n4. **Audit trail**: All changes logged in condition change documents\n\nRecommendation: Proceed with the fix. Set a calendar reminder to review ZPR1 validity before 2026-12-31.',
    };
  }

  if (q.includes('change request') || q.includes('generate')) {
    return {
      agentId,
      message:
        "Here's a draft change request:\n\n**CR Title**: Extend pricing condition ZPR1 validity\n**Category**: Standard Change | Low Risk\n**Description**: Extend validity period for pricing condition ZPR1 (material group ELECTRONICS) from 2026-04-09 to 2026-12-31 in transaction VK11.\n**Business Justification**: 45 sales orders (€2.3M) blocked due to expired condition.\n**Impact**: Pricing restored for ELECTRONICS material group. No other conditions affected.\n**Rollback**: Reduce validity date back to original in VK12.\n\nShall I submit this to ServiceNow as CHG0003456?",
    };
  }

  // Default fallback – rephrase contextually
  return {
    agentId,
    message: `Based on my analysis of the incident, I looked into your question about "${question.slice(0, 60).trim()}". The root cause is the expired pricing condition ZPR1. I recommend extending the validity in VK11 as the safest resolution path. Would you like me to elaborate on any specific aspect?`,
  };
}

/* ------------------------------------------------------------------ */
/*  Simple markdown-like renderer (bold + newlines)                    */
/* ------------------------------------------------------------------ */

function renderFormattedText(text: string) {
  // Split by newlines first, then handle bold within each line
  return text.split('\n').map((line, lineIdx) => {
    const parts: React.ReactNode[] = [];
    // Regex to find **bold** segments
    const boldRegex = /\*\*(.+?)\*\*/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = boldRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      parts.push(
        <span key={`${lineIdx}-${match.index}`} className="font-semibold">
          {match[1]}
        </span>
      );
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    // Empty line → spacing, otherwise normal line
    return (
      <span key={lineIdx}>
        {parts.length > 0 ? parts : '\u00A0'}
        {lineIdx < text.split('\n').length - 1 && <br />}
      </span>
    );
  });
}

/* ------------------------------------------------------------------ */
/*  Timestamp helper                                                   */
/* ------------------------------------------------------------------ */

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/* ------------------------------------------------------------------ */
/*  Typing indicator                                                   */
/* ------------------------------------------------------------------ */

function TypingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="flex items-start gap-2 max-w-[80%]">
        <div className="flex-shrink-0 mt-1 h-6 w-6 rounded-full bg-purple-100 flex items-center justify-center">
          <Bot className="h-3.5 w-3.5 text-purple-600" />
        </div>
        <div className="bg-gray-100 rounded-2xl rounded-tl-sm px-4 py-3">
          <div className="flex items-center gap-1">
            <span className="text-xs text-purple-600 font-medium mr-2">Pricing Error Agent</span>
            <span
              className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
              style={{ animationDelay: '0ms' }}
            />
            <span
              className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
              style={{ animationDelay: '150ms' }}
            />
            <span
              className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
              style={{ animationDelay: '300ms' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export function ChatPanel({ incidentId, suggestedPrompts }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  /* ---------- send handler (mock) ---------- */

  async function handleSend(messageText?: string) {
    const text = messageText || input;
    if (!text.trim() || loading) return;

    const engineerMsg: ChatMessage = {
      role: 'engineer',
      message: text.trim(),
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, engineerMsg]);
    setInput('');
    setLoading(true);

    // Simulate 1-2 s agent thinking time
    const delay = 1000 + Math.random() * 1000;

    await new Promise((resolve) => setTimeout(resolve, delay));

    const mock = getMockResponse(text);
    const agentMsg: ChatMessage = {
      role: 'agent',
      message: mock.message,
      agentId: mock.agentId,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, agentMsg]);
    setLoading(false);

    // Re-focus input
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  /* ---------- render ---------- */

  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden shadow-sm">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-3 bg-gradient-to-r from-[#1D1D1B] to-[#2d2d2a] hover:from-[#2d2d2a] hover:to-[#3d3d3a] transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="h-7 w-7 rounded-full bg-purple-600 flex items-center justify-center">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <div className="text-left">
            <span className="font-medium text-white text-sm">Casper Agent Chat</span>
            <span className="ml-2 text-[10px] bg-[#86BC25] text-[#1D1D1B] font-semibold px-2 py-0.5 rounded-full">
              LIVE
            </span>
          </div>
          {messages.length > 0 && (
            <span className="text-xs bg-white/20 text-white/80 px-2 py-0.5 rounded-full">
              {messages.length} messages
            </span>
          )}
        </div>
        <span className="text-white/60 text-xs font-mono">{expanded ? '▼' : '▶'}</span>
      </button>

      {expanded && (
        <div className="flex flex-col" style={{ height: 420 }}>
          {/* Messages area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-gray-50/50">
            {/* Welcome state */}
            {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <div className="h-12 w-12 rounded-full bg-purple-100 flex items-center justify-center mb-3">
                  <Bot className="h-6 w-6 text-purple-600" />
                </div>
                <p className="text-sm font-medium text-gray-700 mb-1">Pricing Error Agent</p>
                <p className="text-xs text-gray-400 mb-4">
                  Ask me anything about incident {incidentId}
                </p>
              </div>
            )}

            {/* Messages */}
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'engineer' ? 'justify-end' : 'justify-start'}`}
              >
                {/* Agent avatar */}
                {msg.role === 'agent' && (
                  <div className="flex-shrink-0 mt-1 mr-2 h-6 w-6 rounded-full bg-purple-100 flex items-center justify-center">
                    <Bot className="h-3.5 w-3.5 text-purple-600" />
                  </div>
                )}

                <div className="max-w-[80%] flex flex-col">
                  {/* Agent badge */}
                  {msg.role === 'agent' && msg.agentId && (
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-semibold text-purple-600">
                        {msg.agentId}
                      </span>
                      <span className="text-[9px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded font-medium">
                        AI
                      </span>
                    </div>
                  )}

                  {/* Bubble */}
                  <div
                    className={`rounded-2xl px-4 py-2.5 ${
                      msg.role === 'engineer'
                        ? 'bg-[#0076A8] text-white rounded-br-sm'
                        : msg.role === 'agent'
                        ? 'bg-white text-gray-800 border border-gray-200 rounded-tl-sm shadow-sm'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    <div className="text-sm leading-relaxed">
                      {msg.role === 'agent'
                        ? renderFormattedText(msg.message)
                        : msg.message}
                    </div>
                  </div>

                  {/* Timestamp */}
                  <span
                    className={`text-[10px] mt-1 ${
                      msg.role === 'engineer' ? 'text-gray-400 text-right' : 'text-gray-400'
                    }`}
                  >
                    {formatTime(msg.timestamp)}
                  </span>
                </div>

                {/* Engineer avatar */}
                {msg.role === 'engineer' && (
                  <div className="flex-shrink-0 mt-1 ml-2 h-6 w-6 rounded-full bg-[#0076A8] flex items-center justify-center">
                    <User className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {loading && <TypingIndicator />}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested prompts — always visible as chips above input */}
          {suggestedPrompts.length > 0 && (
            <div className="px-4 py-2 border-t border-gray-100 bg-white">
              <div className="flex flex-wrap gap-1.5">
                {suggestedPrompts.slice(0, 5).map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(prompt.prompt)}
                    disabled={loading}
                    className="text-[11px] px-3 py-1 bg-gray-50 border border-gray-200 rounded-full hover:border-[#0076A8] hover:bg-blue-50 hover:text-[#0076A8] transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-gray-600 truncate max-w-[200px]"
                    title={prompt.prompt}
                  >
                    {prompt.prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input area */}
          <div className="border-t border-gray-200 p-3 bg-white">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask the agent a question..."
                className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0076A8]/30 focus:border-[#0076A8] transition-all placeholder:text-gray-400"
                disabled={loading}
              />
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || loading}
                className="p-2.5 bg-[#0076A8] text-white rounded-xl hover:bg-[#005f87] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
