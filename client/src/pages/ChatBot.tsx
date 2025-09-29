import React, { useState, useRef, useEffect } from "react";
import { useAuthContext } from "../components/AuthProvider";
import Header from "../components/Header";
import { useNavigate } from "react-router-dom";
import { sendRequest } from "../utils/api";

// ======================
// SidebarProfile Component
// ======================
function SidebarProfile() {
  const { user, logout } = useAuthContext();
  const [dropupOpen, setDropupOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setDropupOpen(false);
      }
    }

    if (dropupOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dropupOpen]);

  const email = user?.email || "";

  return (
    <div className="relative" ref={ref}>
      <button
        className="flex items-center justify-center w-9 h-9 rounded-full bg-gray-300 focus:outline-none"
        onClick={() => setDropupOpen((open) => !open)}
        aria-label="Profile"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="w-6 h-6 text-gray-700"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.75 9A3.75 3.75 0 1 1 8.25 9a3.75 3.75 0 0 1 7.5 0zM4.5 19.5a7.5 7.5 0 0 1 15 0v.75A2.25 2.25 0 0 1 17.25 22.5h-10.5A2.25 2.25 0 0 1 4.5 20.25v-.75z"
          />
        </svg>
      </button>

      <span
        className="ml-2 text-gray-800 font-medium max-w-[140px] truncate"
        title={email}
      >
        {email}
      </span>

      {dropupOpen && (
        <div
          className="absolute bottom-12 left-0 w-48 bg-white border border-gray-300 rounded shadow-lg z-50 p-4 text-gray-900"
          style={{ wordBreak: "break-all" }}
        >
          <div className="font-semibold mb-2">Profile</div>
          <div
            className="text-sm break-all max-h-16 overflow-auto"
            title={email}
          >
            {email}
          </div>
          <button
            className="mt-4 w-full bg-gray-800 hover:bg-gray-900 text-white font-semibold py-2 rounded transition-all duration-200"
            onClick={logout}
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
}

// ======================
// ChatBot Component
// ======================
type Message = {
  role: "user" | "agent";
  text: string;
};

function ChatBot() {
  const { user } = useAuthContext();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navigate = useNavigate();

  const [mode, setMode] = useState("news"); // 'news' or 'query'
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatMode, setChatMode] = useState(false); // false = old layout, true = chat layout

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Scroll to bottom when chat updates
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  };

  const handleSubmit = async () => {
    if (!input.trim()) return;

    if (!chatMode) setChatMode(true);

    setMessages((prev) => [...prev, { role: "user", text: input }]);
    setLoading(true);

    try {
      const res = await sendRequest(mode as "news" | "query", { input });
      setMessages((prev) => [
        ...prev,
        { role: "agent", text: res?.response || res },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "agent", text: `Error: ${err}` },
      ]);
    } finally {
      setLoading(false);
      setInput("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    }
  };

  // ================================
  // If user not logged in
  // ================================
  if (!user) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-gray-100">
        <div className="p-8 bg-white rounded shadow text-center">
          <h2 className="text-2xl font-bold mb-4">Sign in required</h2>
          <p className="mb-4">Please sign in to access the chatbot.</p>
          <button
            className="bg-blue-600 text-white px-6 py-2 rounded"
            onClick={() => navigate("/")}
          >
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  // ================================
  // PHASE 1 — Old Layout
  // ================================
  if (!chatMode) {
    return (
      <div className="w-screen h-screen flex flex-col">
        <Header />
        <div className="flex flex-col justify-center items-center p-6 space-y-10 flex-1 bg-gradient-to-br from-gray-200 via-gray-400 to-gray-700">
          <div
            className="text-5xl font-bold text-gray-900 drop-shadow-lg hover:cursor-pointer"
            onClick={() => navigate("/")}
          >
            Macrowise
          </div>
          <div className="flex flex-row items-center space-x-4">
            <label className="text-lg font-semibold text-gray-800">
              Select Mode:
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="bg-gray-100 text-gray-900 border border-gray-400 rounded-md px-4 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-gray-500 shadow"
            >
              <option value="news">News</option>
              <option value="query">Query</option>
            </select>
          </div>
          <textarea
            value={input}
            onChange={handleInputChange}
            rows={6}
            placeholder={
              mode === "news"
                ? "Paste or write financial news here to analyze its impact..."
                : "Ask an investing question (e.g., Should I invest in IT stocks now?)"
            }
            className="w-full max-w-2xl text-lg font-normal p-4 rounded-xl bg-gray-100 border border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500 resize-none shadow"
            disabled={loading}
          />
          <button
            onClick={handleSubmit}
            className="bg-gray-800 hover:bg-gray-900 text-white font-semibold px-8 py-3 rounded-xl transition-all duration-200 shadow-lg hover:cursor-pointer"
            disabled={loading}
          >
            {loading ? "Submitting..." : "Get Analysis"}
          </button>
        </div>
      </div>
    );
  }

  // ================================
  // PHASE 2 — Chat Layout (GPT Style)
  // ================================
  return (
    <div className="w-screen h-screen flex flex-col bg-gradient-to-br from-gray-200 via-gray-400 to-gray-700">
      <Header />
      <div className="flex flex-row flex-1 h-full relative">
        {/* Sidebar */}
        <div
          className={`transition-all duration-300 bg-gray-100/90 border-r border-gray-300 shadow-lg h-full flex flex-col ${
            sidebarOpen ? "w-80" : "w-0"
          }`}
          style={{
            minWidth: sidebarOpen ? "20rem" : "0",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {sidebarOpen && (
            <button
              className="absolute top-4 right-4 z-30 bg-gray-800 text-white rounded-full p-2 shadow-lg hover:bg-gray-900 transition-all duration-200 cursor-pointer"
              style={{ outline: "none" }}
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-6 h-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}

          <div className="flex flex-col h-full">
            <div className="p-4 font-bold text-lg text-gray-800 border-b border-gray-300">
              Chats
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className="p-4 text-gray-700 hover:bg-gray-200 cursor-pointer rounded-md">
                Current Chat
              </div>
            </div>
            <div className="p-4 border-t border-gray-300 flex items-center gap-3 relative">
              <SidebarProfile />
            </div>
          </div>
        </div>

        {!sidebarOpen && (
          <button
            className="absolute top-4 left-2 z-30 bg-gray-800 text-white rounded-full p-2 shadow-lg hover:bg-gray-900 transition-all duration-200 cursor-pointer"
            style={{ outline: "none" }}
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className="w-6 h-6"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        )}

        {/* Main Chat Area */}
        <div className="flex flex-col flex-1 h-full relative">
          {/* Chat Area */}
          <div className="flex-1 overflow-y-auto p-8 space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`px-6 py-3 rounded-2xl font-normal text-base max-w-[70%] whitespace-pre-wrap shadow-lg ${
                    msg.role === "user"
                      ? "bg-gray-800 text-white"
                      : "bg-gray-100 text-gray-900 border border-gray-300"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="px-6 py-3 rounded-xl bg-gray-100 text-yellow-600 font-semibold animate-pulse shadow">
                  Thinking...
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-6 border-t border-gray-300 bg-gray-100/80 shadow-md">
            <div className="flex items-end space-x-3">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleInputChange}
                rows={1}
                placeholder={
                  mode === "news"
                    ? "Paste or write financial news here..."
                    : "Ask your investing question..."
                }
                className="flex-1 text-lg font-normal p-3 rounded-xl bg-gray-100 border border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500 resize-none overflow-hidden shadow"
                disabled={loading}
              />
              <button
                onClick={handleSubmit}
                className={`bg-gray-800 hover:bg-gray-900 text-white font-semibold px-8 py-3 rounded-xl transition-all duration-200 shadow-lg ${
                  loading ? "opacity-50 cursor-not-allowed" : ""
                }`}
                disabled={loading}
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ChatBot;
