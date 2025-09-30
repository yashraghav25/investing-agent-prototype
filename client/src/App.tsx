import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import ChatBot from "./pages/ChatBot";
import { AuthProvider, useAuthContext } from "./components/AuthProvider";
import AuthPage from "./pages/AuthPage";
import UserAnalytics from "./pages/UserAnalytics";
// import { features } from "./config/features";

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuthContext();
  if (loading) return <div>Loading...</div>;
  return user ? <>{children}</> : <AuthPage />;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route
        path="/chat-bot"
        element={
          <ProtectedRoute>
            <ChatBot />
          </ProtectedRoute>
        }
      />
      <Route
        path="/user-analytics"
        element={
          <ProtectedRoute>
            <UserAnalytics />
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
    </BrowserRouter>
  </AuthProvider>
);
export default App;
