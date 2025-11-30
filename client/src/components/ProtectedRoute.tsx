import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from './AuthProvider';
import AnimatedLoader from './AnimatedLoader';

interface ProtectedRouteProps {
  children: ReactNode;
}

/**
 * ProtectedRoute component that handles authentication-based routing
 * 
 * - If user is authenticated: renders the children (protected content)
 * - If user is not authenticated: redirects to /landing
 * - Shows animated loading state while authentication is being checked
 */
export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuthContext();

  // Show animated loading state while authentication is being checked
  if (loading) {
    return <AnimatedLoader message="Checking authentication..." />;
  }

  // If user is not authenticated, redirect to landing page
  if (!user) {
    return <Navigate to="/landing" replace />;
  }

  // If user is authenticated, render the protected content
  return <>{children}</>;
}
