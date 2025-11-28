import { useState, useRef, useEffect } from "react";
import { useAuthContext } from "../components/AuthProvider";
import { useNavigate } from "react-router-dom";
import { sendRequest, followUpChatReq, followUpNewsReq } from "../utils/api";
import { motion } from "framer-motion";
import MarkdownRenderer from "../components/MarkdownRenderer";
import SectorAnalysis from "../components/SectorAnalysis";
import {
  loadSessions,
  loadMessages,
  saveMessages,
  upsertSessionMeta,
  removeSession,
} from "../utils/localChat";

type Message = {
  role: "user" | "agent";
  text: string;
  timestamp?: Date;
  analysis?: any; // For storing the full analysis data
};

function Page() {
  const { user, loading: authLoading, logout } = useAuthContext();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [savedSessions, setSavedSessions] = useState<any[]>([]);
  const [mode, setMode] = useState<"news" | "query">("query");
  const [preferredLanguage, setPreferredLanguage] = useState<string>("auto");
  const [modeSelected, setModeSelected] = useState<boolean>(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [showScrollButton, setShowScrollButton] = useState(false);
  // phased typing indicator state
  // const [typingDots, setTypingDots] = useState<string>(".");
  const [phaseIndex, setPhaseIndex] = useState<number>(0);
  const phases = [
    'Macrowise is typing',
    'Generating analysis report',
    'Generating sector-wise analysis',
    'Generating Real Estate insights',
    'Generating Bond Interest Rates insights',
    'Generating IT Sector insights',
    'Generating Energy (Oil & Gas) insights',
    'Genrating Silver & Gold insights',
    'Genrating Foreign Exchange insights',
    'Generating recommendations',
    'Generating insights',
    'Generating summary',
  ];
  const [sessionId, setSessionId] = useState<string | null>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Helper function to format timestamps
  const formatTimestamp = (timestamp: Date) => {
    return timestamp.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    } else {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Show/hide scroll-to-bottom button based on scroll position
  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const nearBottom = scrollHeight - (scrollTop + clientHeight) < 120;
      setShowScrollButton(!nearBottom);
    };
    el.addEventListener("scroll", onScroll);
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Typing dots animation when loading
  useEffect(() => {
    if (!loading) {
      setPhaseIndex(0);
      return;
    }

    // cycle phases every 900ms
    const id = setInterval(() => {
      setPhaseIndex((p) => Math.min(p + 1, phases.length - 1));
    }, 3000);
    return () => clearInterval(id);
  }, [loading]);

  useEffect(() => {
    // When user logs in, fetch sessionId from backend if available
    // If user object has session_id, use it
    if (user && (user as any).session_id) {
      setSessionId((user as any).session_id);
    } else if (user && !sessionId) {
      // Generate a new session ID if user is logged in but no session ID exists
      const newSessionId = crypto.randomUUID();
      setSessionId(newSessionId);
    }
    // load saved sessions
    try {
      setSavedSessions(loadSessions());
    } catch (e) {
      console.error('loading sessions', e);
    }
  }, [user, sessionId]);

  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    } else {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Helper to find a nested key in an object
  const findKey = (obj: any, key: string): any => {
    if (!obj || typeof obj !== 'object') return undefined;
    if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
    for (const k of Object.keys(obj)) {
      const val = obj[k];
      if (typeof val === 'object') {
        const found = findKey(val, key);
        if (found !== undefined) return found;
      }
    }
    return undefined;
  };

  // Normalize API response to { summary: string, analysis: { analysis: Record, final_response: string, confidence_scores, weights } }
  const normalizeResponse = (resp: any) => {
    if (!resp) return { summary: '', analysis: null };
    // resp might be an object where actual payload is nested under data
    const root = resp.data || resp;
    let summary = root.summary || root.text_report || root.text || findKey(root, 'summary') || '';

    let analysisRaw = root.analysis || findKey(root, 'analysis') || root.sector_analyses || findKey(root, 'sector_analyses') || null;

    // If analysisRaw is null, maybe the root itself contains sector keys; use root
    if (!analysisRaw && typeof root === 'object') {
      analysisRaw = root;
    }

    // If analysisRaw is a JSON string, try parse
    if (typeof analysisRaw === 'string') {
      try {
        analysisRaw = JSON.parse(analysisRaw);
      } catch (e) {
        // leave as string
      }
    }

    // Extract final_response
    let finalResp = findKey(analysisRaw, 'final_response') || findKey(root, 'final_response') || '';
    if (finalResp && typeof finalResp !== 'string') {
      // If there's a nested summary inside finalResp
      if (finalResp.summary && typeof finalResp.summary === 'string') finalResp = finalResp.summary;
      else finalResp = JSON.stringify(finalResp);
    }

    const normalizedAnalysis = {
      analysis: (analysisRaw && (analysisRaw.analysis || analysisRaw.sector_analyses)) ? (analysisRaw.analysis || analysisRaw.sector_analyses) : (typeof analysisRaw === 'object' ? analysisRaw : {}),
      final_response: finalResp || '',
      confidence_scores: analysisRaw?.confidence_scores || analysisRaw?.confidences || {},
      weights: analysisRaw?.weights || analysisRaw?.sector_weights || {},
    };

    // If summary is empty but final_response has content, use it as summary
    if ((!summary || summary.length === 0) && normalizedAnalysis.final_response) {
      summary = normalizedAnalysis.final_response;
    }

    return { summary, analysis: normalizedAnalysis };
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // No height adjustment - let the textarea handle scrolling internally
  };

  const handleSubmit = async () => {
    if (!input.trim() || loading) return;

    if (!modeSelected) {
      // require explicit selection before opening chat
      setModeSelected(true);
    }
    if (showWelcome) setShowWelcome(false);

    const userMessage: Message = {
      role: "user",
      text: input,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    // Reset textarea height to default after submit
    if (textareaRef.current) {
      textareaRef.current.style.height = "40px";
    }

    try {
      let agentMsg = "";
      let analysisData = null;
      console.log(`Sending request with sessionId: ${sessionId}, mode: ${mode}, text: "${input}"`);

      // Determine whether this is the initial paste/submit or a follow-up
      const isInitial = messages.length === 0 || !modeSelected || (messages.length > 0 && messages.find(m => m.role === 'agent') == null);

      if (isInitial) {
        // initial submission goes to summarize endpoints
        if (mode === "news") {
          const response = await sendRequest(
            "news",
            { text: input },
            sessionId || undefined,
            preferredLanguage
          );
          const normalized = normalizeResponse(response);
          agentMsg = normalized.summary || "";
          analysisData = normalized.analysis;
        } else {
          // query mode: get full response structure
          const response = await sendRequest(
            "query",
            { text: input },
            sessionId || undefined,
            preferredLanguage
          );
          const normalized = normalizeResponse(response);
          agentMsg = normalized.summary || "";
          analysisData = normalized.analysis;
        }
      } else {
        // follow-up routing
        if (mode === 'news') {
          const res = await followUpNewsReq(input, sessionId || '', preferredLanguage);
          agentMsg = res.answer;
        } else {
          // follow-up chats: include preferred language so server translates answer back
          const res = await followUpChatReq(input, sessionId || '', preferredLanguage);
          agentMsg = res.answer;
        }
      }

      console.log(`Received response: "${agentMsg?.substring(0, 100)}..."`);
      const agentMessage: Message = {
        role: "agent",
        text: agentMsg,
        timestamp: new Date(),
        analysis: analysisData,
      };
      setMessages((prev) => {
        const newMsgs = [...prev, agentMessage];
        try {
          if (sessionId) {
            saveMessages(sessionId, newMsgs.map((m) => ({ ...m, timestamp: m.timestamp ? (m.timestamp as Date).toISOString() : new Date().toISOString() })));
            upsertSessionMeta({ sessionId, title: newMsgs.find(m=>m.role==='user')?.text?.slice(0,60) || 'Chat', preview: agentMsg?.slice(0,100), updatedAt: new Date().toISOString() });
            setSavedSessions(loadSessions());
          }
        } catch (e) {
          console.error('persist messages', e);
        }
        return newMsgs;
      });
    } catch (err: any) {
      const errorMessage: Message = {
        role: "agent",
        text: `I apologize, but I encountered an error: ${err.message}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate("/landing");
  };

  const handleNewChat = () => {
    // Generate a new session ID
    const newSessionId = crypto.randomUUID();
    setSessionId(newSessionId);
    setMessages([]);
    setShowWelcome(true);
    setInput("");
    // persist session meta
    try {
      upsertSessionMeta({ sessionId: newSessionId, title: 'New Chat', updatedAt: new Date().toISOString() });
      setSavedSessions(loadSessions());
    } catch (e) {
      console.error('upsert session', e);
    }
  };

  const loadSession = (id: string) => {
    if (!id) return;
    try {
      const msgs = loadMessages(id).map((m) => ({ ...m, timestamp: m.timestamp ? new Date(m.timestamp) : new Date() }));
      setSessionId(id);
      setMessages(msgs as any);
      setShowWelcome(false);
    } catch (e) {
      console.error('loadSession error', e);
    }
  };

  if (authLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-white to-gray-100">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  // This component is only for authenticated users
  if (!user) {
    return null; // Will be handled by routing logic
  }

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-gray-50 via-white to-gray-100">
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            {sidebarOpen ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            )}
          </button>
          <div className="flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-6 h-6 text-gray-900"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
              />
            </svg>
            <h1 className="text-xl font-bold text-gray-900">Macrowise</h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={handleNewChat}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
              />
            </svg>
            New Chat
          </button>
          <select
            value={mode}
            onChange={(e) => {
              // When user switches mode, treat next submit as an initial summarize
              setMode(e.target.value as "news" | "query");
              setModeSelected(false);
            }}
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-gray-400 transition-all cursor-pointer"
          >
            <option value="query">Investment Query</option>
            <option value="news">News Analysis</option>
          </select>

          {/* Language selector: Auto, Hindi (hi), Marathi (mr), Gujarati (gu) */}
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-gray-400 transition-all cursor-pointer"
            title="Preferred response language"
          >
            <option value="auto">Auto-detect</option>
            <option value="hi">Hindi</option>
            <option value="mr">Marathi</option>
            <option value="gu">Gujarati</option>
          </select>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4 text-gray-600"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 9A3.75 3.75 0 1 1 8.25 9a3.75 3.75 0 0 1 7.5 0zM4.5 19.5a7.5 7.5 0 0 1 15 0v.75A2.25 2.25 0 0 1 17.25 22.5h-10.5A2.25 2.25 0 0 1 4.5 20.25v-.75z"
                />
              </svg>
              <span className="text-sm text-gray-700 max-w-[150px] truncate">
                {user.email}
              </span>
            </div>
            <button
              onClick={handleSignOut}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600 hover:text-gray-900"
              title="Sign out"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75"
                />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside
          className={`${
            sidebarOpen ? "w-80" : "w-0"
          } transition-all duration-300 bg-white border-r border-gray-200 flex flex-col overflow-hidden`}
        >
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              Conversations
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="space-y-2">
              <button
                onClick={handleNewChat}
                className="w-full text-left px-4 py-3 rounded-lg hover:bg-gray-50 transition-colors text-gray-700 border-2 border-dashed border-gray-300 hover:border-gray-400 flex items-center gap-2"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-4 h-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 4.5v15m7.5-7.5h-15"
                  />
                </svg>
                New Chat
              </button>
              <div className="px-4 py-2 text-sm text-gray-500 bg-gray-50 rounded-lg">
                Current Session: {sessionId ? sessionId.slice(0, 8) + '...' : 'None'}
              </div>

              {/* Saved sessions list */}
              <div className="mt-4 space-y-2">
                {savedSessions.length === 0 ? (
                  <div className="text-xs text-gray-400">No saved conversations</div>
                ) : (
                  savedSessions.map((s: any) => (
                    <div key={s.sessionId} className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => loadSession(s.sessionId)}
                        className="text-left truncate w-full px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors"
                        title={s.title || s.preview || s.sessionId}
                      >
                        <div className="text-sm font-medium text-gray-800">{s.title || 'Chat'}</div>
                        <div className="text-xs text-gray-500 truncate">{s.preview || ''}</div>
                      </button>
                      <button
                        onClick={() => { removeSession(s.sessionId); setSavedSessions(loadSessions()); }}
                        className="p-2 text-gray-400 hover:text-red-500"
                        title="Delete"
                      >
                        &times;
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden min-h-0">
          <div
            ref={chatContainerRef}
            className="flex-1 overflow-y-auto px-6 py-8 min-h-0"
          >
            {showWelcome ? (
              <div className="max-w-3xl mx-auto h-full flex flex-col justify-center items-center text-center space-y-6">
                <div className="w-20 h-20 bg-gradient-to-br from-gray-900 to-gray-700 rounded-2xl flex items-center justify-center shadow-lg">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-10 h-10 text-white"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
                    />
                  </svg>
                </div>
                <h2 className="text-4xl font-bold text-gray-900">
                  Welcome to Macrowise
                </h2>
                <p className="text-lg text-gray-600 max-w-2xl">
                  Your AI-powered investing companion. Get real-time analysis,
                  expert insights, and personalized recommendations to make
                  informed investment decisions.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl mt-8">
                  <button
                    onClick={() => {
                      setInput("What are the current market trends?");
                      textareaRef.current?.focus();
                    }}
                    className="p-4 bg-white border-2 border-gray-200 rounded-xl hover:border-gray-400 transition-all text-left"
                  >
                    <div className="font-medium text-gray-900 mb-1">
                      Market Analysis
                    </div>
                    <div className="text-sm text-gray-600">
                      Get insights on current market conditions
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      setInput("Should I invest in tech stocks?");
                      textareaRef.current?.focus();
                    }}
                    className="p-4 bg-white border-2 border-gray-200 rounded-xl hover:border-gray-400 transition-all text-left"
                  >
                    <div className="font-medium text-gray-900 mb-1">
                      Investment Advice
                    </div>
                    <div className="text-sm text-gray-600">
                      Get personalized investment recommendations
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      setInput("Analyze this news: Fed raises interest rates");
                      textareaRef.current?.focus();
                    }}
                    className="p-4 bg-white border-2 border-gray-200 rounded-xl hover:border-gray-400 transition-all text-left"
                  >
                    <div className="font-medium text-gray-900 mb-1">
                      News Impact
                    </div>
                    <div className="text-sm text-gray-600">
                      Understand how news affects markets
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      setInput("Help me diversify my portfolio");
                      textareaRef.current?.focus();
                    }}
                    className="p-4 bg-white border-2 border-gray-200 rounded-xl hover:border-gray-400 transition-all text-left"
                  >
                    <div className="font-medium text-gray-900 mb-1">
                      Portfolio Strategy
                    </div>
                    <div className="text-sm text-gray-600">
                      Build a balanced investment portfolio
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto space-y-4">
                {messages.map((msg, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.1 }}
                    className={`flex ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    } mb-4`}
                  >
                    <div
                      className={`flex items-start gap-3 max-w-[85%] ${
                        msg.role === "user" ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      {/* Avatar */}
                      <div
                        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                          msg.role === "user"
                            ? "bg-gray-700 text-white"
                            : "bg-white text-gray-600"
                        }`}
                      >
                        {msg.role === "user" ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={1.5}
                            stroke="currentColor"
                            className="w-5 h-5"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M15.75 9A3.75 3.75 0 1 1 8.25 9a3.75 3.75 0 0 1 7.5 0zM4.5 19.5a7.5 7.5 0 0 1 15 0v.75A2.25 2.25 0 0 1 17.25 22.5h-10.5A2.25 2.25 0 0 1 4.5 20.25v-.75z"
                            />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={1.5}
                            stroke="currentColor"
                            className="w-5 h-5"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
                            />
                          </svg>
                        )}
                      </div>

                        {/* Message bubble */}
                        <div className="flex flex-col">
                          <div
                            className={`px-4 py-3 rounded-2xl shadow-sm ${
                              msg.role === "user"
                                ? "bg-gray-700 text-white rounded-br-md"
                                : " text-gray-900 rounded-bl-md"
                            }`}
                          >
                            {msg.role === "user" ? (
                              <div className="whitespace-pre-wrap leading-relaxed text-sm">
                                {msg.text}
                              </div>
                            ) : (
                              // If agent message contains structured analysis, we skip rendering
                              // the full raw text here to avoid duplicate content. The
                              // `SectorAnalysis` UI will display the formatted report.
                              msg.analysis ? (
                                <div className="text-sm font-medium text-gray-800">Analysis attached</div>
                              ) : (
                                <MarkdownRenderer content={msg.text} />
                              )
                            )}
                          </div>

                          {/* Sector Analysis for agent messages with analysis data */}
                          {msg.role === "agent" && msg.analysis && (
                            <div className="mt-4 max-w-4xl">
                              <SectorAnalysis
                                analysis={msg.analysis}
                                summary={msg.text}
                              />
                            </div>
                          )}

                        {/* Timestamp */}
                        {msg.timestamp && (
                          <div
                            className={`text-xs text-gray-500 mt-1 ${
                              msg.role === "user" ? "text-right" : "text-left"
                            }`}
                          >
                            {formatTimestamp(msg.timestamp)}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}

                {loading && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex justify-start mb-3"
                  >
                    <div className="flex items-center space-x-2 text-sm text-gray-500 italic">
                      <div className="w-2 h-2 rounded-full bg-gray-300" />
                      <div className="animate-pulse">
                        {phases[phaseIndex]}
                      </div>
                    </div>
                  </motion.div>
                )}

                <div ref={chatEndRef} />
              </div>
            )}
          </div>

          {/* Scroll to bottom button */}
          {showScrollButton && (
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              onClick={scrollToBottom}
              className="fixed bottom-24 right-6 bg-gray-200 p-2 rounded-full shadow-md hover:scale-105 transition"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5 text-gray-700"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                />
              </svg>
            </motion.button>
          )}

          <div className="border-t border-gray-200 bg-white/80 backdrop-blur-md p-6">
            <div className="max-w-3xl mx-auto">
              <div className="flex items-end gap-3 bg-white rounded-2xl border-2 border-gray-200 focus-within:border-gray-400 transition-all shadow-lg hover:shadow-xl min-h-[60px] max-h-[400px] overflow-hidden">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    mode === "news"
                      ? "Paste or describe financial news to analyze..."
                      : "Ask me anything about investing..."
                  }
                  className="flex-1 px-6 py-4 bg-transparent resize-none focus:outline-none text-gray-900 placeholder-gray-400 overflow-y-auto"
                  style={{
                    maxHeight: "120px !important",
                    minHeight: "40px !important",
                    height: "40px !important",
                    lineHeight: "1.5",
                    boxSizing: "border-box",
                  }}
                  rows={1}
                  disabled={loading}
                />
                <button
                  onClick={handleSubmit}
                  disabled={loading || !input.trim()}
                  className="m-2 p-3 bg-gray-900 hover:bg-gray-800 text-white rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed hover:cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
                    />
                  </svg>
                </button>
              </div>
              <div className="flex justify-between items-center mt-3 px-2">
                <p className="text-xs text-gray-500 flex-shrink-0">
                  Press Enter to send, Shift + Enter for new line
                </p>
                <p className="text-xs text-gray-500 text-right flex-shrink-0">
                  Macrowise can make mistakes. Please verify important
                  information.
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Page;
