import { useState } from "react";

function App() {
  const [mode, setMode] = useState("news"); // 'news' or 'query'
  const [input, setInput] = useState("");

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
        />
      </div>

      {/* Submit Button */}
      <button
        onClick={() => alert(`Mode: ${mode}\nInput: ${input}`)}
        className="bg-blue-600 hover:bg-blue-700 text-white font-mono font-bold px-6 py-3 rounded-lg transition-all duration-200 hover:cursor-pointer"
      >
        Submit
      </button>
    </div>
  );
}

export default App;
