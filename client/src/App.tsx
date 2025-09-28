import { useState, useRef, useEffect } from "react";
import { sendRequest } from "./utils/api.ts";

type Message = {
  role: "user" | "agent";
  text: string;
};

function App() {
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
      <div className="bg-gray-900 text-white w-screen h-screen flex flex-col justify-center items-center p-6 space-y-8">
        <div className="text-5xl font-normal">Macrowise</div>

        <div className="flex flex-col items-center space-y-4">
          <label className="text-lg font-normal">Select Mode:</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="bg-gray-800 text-white border border-gray-600 rounded-md px-3 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          className="w-full max-w-2xl text-lg font-normal p-4 rounded-md bg-gray-800 border border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          disabled={loading}
        />

        <button
          onClick={handleSubmit}
          className="bg-blue-600 hover:bg-blue-700 text-white font-normal font-bold px-6 py-3 rounded-lg transition-all duration-200 hover:cursor-pointer"
          disabled={loading}
        >
          {loading ? "Submitting..." : "Submit"}
        </button>
      </div>
    );
  }

  // ================================
  // PHASE 2 — Chat Layout (GPT Style)
  // ================================
  return (
    <div className="bg-gray-900 text-white w-screen h-screen flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-700 flex justify-between items-center">
        <div
          className="text-2xl font-bold font-normal hover:cursor-pointer"
          onClick={() => {
            setChatMode(false);
            setMessages([]);
          }}
        >
          Investing Agent Prototype
        </div>
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="bg-gray-800 text-white border border-gray-600 rounded-md px-3 py-2 font-normal focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="news">News</option>
          <option value="query">Query</option>
        </select>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`px-4 py-2 rounded-2xl font-normal text-base max-w-[80%] whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-800 text-green-300 border border-gray-700"
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="px-4 py-2 rounded-lg bg-gray-800 text-yellow-300 font-normal animate-pulse">
              Thinking...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-gray-700 bg-gray-900">
        <div className="flex items-end space-x-2">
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
            className="flex-1 text-lg font-normal p-3 rounded-md bg-gray-800 border border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none overflow-hidden"
            disabled={loading}
          />
          <button
            onClick={handleSubmit}
            className={`bg-blue-600 hover:bg-blue-700 text-white font-normal font-bold px-6 py-3 rounded-lg transition-all duration-200 ${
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

export default App;
