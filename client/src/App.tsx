import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import Page from "./pages/Page";
import Landing from "./pages/Landing";
import { AuthProvider } from "./components/AuthProvider";
import AuthPage from "./pages/AuthPage";
import UserAnalytics from "./pages/UserAnalytics";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";
import PageTransition from "./components/PageTransition";

const AppRoutes = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route 
          path="/landing" 
          element={
            <PublicRoute>
              <PageTransition>
                <Landing />
              </PageTransition>
            </PublicRoute>
          } 
        />
        <Route 
          path="/auth" 
          element={
            <PublicRoute>
              <PageTransition>
                <AuthPage />
              </PageTransition>
            </PublicRoute>
          } 
        />
        <Route 
          path="/" 
          element={
            <ProtectedRoute>
              <PageTransition>
                <Page />
              </PageTransition>
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/chat-bot" 
          element={
            <ProtectedRoute>
              <PageTransition>
                <Page />
              </PageTransition>
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/user-analytics" 
          element={
            <ProtectedRoute>
              <PageTransition>
                <UserAnalytics />
              </PageTransition>
            </ProtectedRoute>
          } 
        />
      </Routes>
    </AnimatePresence>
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
