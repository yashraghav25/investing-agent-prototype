import { useState, useRef, useEffect } from "react";
import { sendRequest } from "../utils/api.ts";

type Message = {
  role: "user" | "agent";
  text: string;
};

function ChatBot() {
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
  // PHASE 1 — Old Layout (Before first submit)
  // ================================
  if (!chatMode) {
    return (
      <div className="w-screen h-screen flex flex-col justify-center items-center p-6 space-y-10 bg-gradient-to-br from-gray-200 via-gray-400 to-gray-700">
        <div className="text-5xl font-bold text-gray-900 drop-shadow-lg">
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
    );
  }

  // ================================
  // PHASE 2 — Chat Layout (GPT Style)
  // ================================
  return (
    <div className="w-screen h-screen flex flex-col bg-gradient-to-br from-gray-200 via-gray-400 to-gray-700">
      {/* Header */}
      <div className="p-6 border-b border-gray-300 flex justify-between items-center bg-gray-100/80 shadow-md">
        <div
          className="text-3xl font-bold text-gray-900 hover:cursor-pointer drop-shadow"
          onClick={() => {
            setChatMode(false);
            setMessages([]);
          }}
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
      </div>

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
  );
}

export default ChatBot;
