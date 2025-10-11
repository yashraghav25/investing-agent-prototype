import { useState, useRef, useEffect } from "react";
import { useAuthContext } from "../components/AuthProvider";
import { useNavigate } from "react-router-dom";
import { sendRequest } from "../utils/api";
import { motion } from "framer-motion";
import MarkdownRenderer from "../components/MarkdownRenderer";
import SectorAnalysis from "../components/SectorAnalysis";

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
  const [mode, setMode] = useState<"news" | "query">("query");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [typingDots, setTypingDots] = useState<string>(".");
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
      setTypingDots(".");
      return;
    }
    const id = setInterval(() => {
      setTypingDots((prev) => (prev === "..." ? "." : prev + "."));
    }, 400);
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

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // No height adjustment - let the textarea handle scrolling internally
  };

  const handleSubmit = async () => {
    if (!input.trim() || loading) return;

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

      if (mode === "news") {
        const summary = await sendRequest(
          "news",
          { text: input },
          sessionId || undefined
        );
        agentMsg = summary;
      } else {
        // query mode: get full response structure
        const response = await sendRequest(
          "query",
          { text: input },
          sessionId || undefined
        );

        if (response && response.success) {
          agentMsg = response.summary || "";
          analysisData = response.analysis;
        } else {
          agentMsg = response || "No response received";
        }
      }

      console.log(`Received response: "${agentMsg?.substring(0, 100)}..."`);
      const agentMessage: Message = {
        role: "agent",
        text: agentMsg,
        timestamp: new Date(),
        analysis: analysisData,
      };
      setMessages((prev) => [...prev, agentMessage]);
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
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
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
            onChange={(e) => setMode(e.target.value as "news" | "query")}
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-gray-400 transition-all cursor-pointer"
          >
            <option value="query">Investment Query</option>
            <option value="news">News Analysis</option>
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
                            ? "bg-blue-600 text-white"
                            : "bg-gray-200 text-gray-600"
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
                              ? "bg-blue-600 text-white rounded-br-md"
                              : "bg-gray-100 text-gray-900 rounded-bl-md"
                          }`}
                        >
                          {msg.role === "user" ? (
                            <div className="whitespace-pre-wrap leading-relaxed text-sm">
                              {msg.text}
                            </div>
                          ) : (
                            <MarkdownRenderer content={msg.text} />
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
                        Macrowise is typing{typingDots}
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
