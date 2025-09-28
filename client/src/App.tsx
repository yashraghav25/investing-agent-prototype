import { useState } from "react";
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

  const handleSubmit = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setMessages((prev) => [...prev, { role: "user", text: input }]);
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
    }
    setLoading(false);
    setInput("");
  };

  return (
    <div className="bg-gray-900 text-white w-screen h-screen flex flex-col justify-center items-center p-6 space-y-6">
      {/* Title */}
      <div className="text-5xl font-bold font-mono">
        Investing Agent Prototype
      </div>

      {/* Dropdown */}
      <div>
        <label className="text-lg mr-2 font-mono">Select Mode:</label>
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="bg-gray-800 text-white border border-gray-600 rounded-md px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="news">News</option>
          <option value="query">Query</option>
        </select>
      </div>

      {/* Chatbox */}
      <div className="w-full max-w-2xl h-64 overflow-y-auto bg-gray-800 rounded-md border border-gray-700 p-4 mb-2 flex flex-col space-y-2">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`px-4 py-2 rounded-lg max-w-[80%] font-mono text-base ${
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-700 text-green-300"
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="px-4 py-2 rounded-lg bg-gray-700 text-yellow-300 font-mono animate-pulse">
              Loading...
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Input Area */}
      <div className="w-full max-w-2xl">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={5}
          placeholder={
            mode === "news"
              ? "Paste or write financial news here to analyze its impact..."
              : "Ask an investing question (e.g., Should I invest in IT stocks now?)"
          }
          className="w-full text-lg font-mono p-4 rounded-md bg-gray-800 border border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          disabled={loading}
        />
      </div>

      {/* Submit Button */}
      <button
        onClick={handleSubmit}
        className="bg-blue-600 hover:bg-blue-700 text-white font-mono font-bold px-6 py-3 rounded-lg transition-all duration-200 hover:cursor-pointer"
        disabled={loading}
      >
        {loading ? "Submitting..." : "Submit"}
      </button>
    </div>
  );
}

export default App;
