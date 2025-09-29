import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import ChatBot from "./pages/ChatBot";
import { AuthProvider, useAuthContext } from "./components/AuthProvider";
import Login from "./components/Login";
import { features } from "./config/features";

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuthContext();
  if (loading) return <div>Loading...</div>;
  return user ? <>{children}</> : <Login />;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/chat-bot"
        element={
          <ProtectedRoute>
            <ChatBot />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
};

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <AppRoutes />
      {/* Example feature toggle usage: */}
      {features.enableProfile && <div>Profile Feature Enabled</div>}
      {features.enableDashboard && <div>Dashboard Feature Enabled</div>}
    </BrowserRouter>
  </AuthProvider>
);
export default App;
