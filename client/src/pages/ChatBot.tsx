import { useState, useRef, useEffect } from "react";
import { useAuthContext } from "../components/AuthProvider";
import { useNavigate } from "react-router-dom";
import Header from "../components/Header";
import { sendRequest } from "../utils/api.ts";

type Message = {
  role: "user" | "agent";
  text: string;
};

function ChatBot() {
  const { user } = useAuthContext();
  // Sidebar state: open by default in phase 2
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // Placeholder for user name
  const userName = "Your Name";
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

    // When user sends first message → switch to chat mode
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
  // Block access if not signed in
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

  // PHASE 1 — Old Layout (Before first submit)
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
  // Only allow phase 2 if user is signed in
  if (!user) {
    return null;
  }
  return (
    <div className="w-screen h-screen flex flex-col bg-gradient-to-br from-gray-200 via-gray-400 to-gray-700">
      <Header />
      <div className="flex flex-row flex-1 h-full relative">
        {/* ...existing code... */}
        {/* Sidebar and main chat area unchanged */}
        {/* ...existing code... */}
      </div>
    </div>
  );
}

export default ChatBot;
