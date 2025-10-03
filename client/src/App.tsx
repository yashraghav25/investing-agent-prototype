import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Page from "./pages/Page";
import Landing from "./pages/Landing";
import { AuthProvider, useAuthContext } from "./components/AuthProvider";
import AuthPage from "./pages/AuthPage";
import UserAnalytics from "./pages/UserAnalytics";

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuthContext();
  if (loading) return <div>Loading...</div>;
  return user ? <>{children}</> : <Navigate to="/landing" replace />;
};

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuthContext();
  if (loading) return <div>Loading...</div>;
  return user ? <Navigate to="/" replace /> : <>{children}</>;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/landing" element={<PublicRoute><Landing /></PublicRoute>} />
      <Route path="/auth" element={<PublicRoute><AuthPage /></PublicRoute>} />
      <Route path="/" element={<ProtectedRoute><Page /></ProtectedRoute>} />
      <Route path="/chat-bot" element={<ProtectedRoute><Page /></ProtectedRoute>} />
      <Route path="/user-analytics" element={<ProtectedRoute><UserAnalytics /></ProtectedRoute>} />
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
