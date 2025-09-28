import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing.tsx";
import ChatBot from "./pages/ChatBot.tsx";
const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/chat-bot" element={<ChatBot />} />
    </Routes>
  );
};

const App = () => (
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
);
export default App;
