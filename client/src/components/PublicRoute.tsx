import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from './AuthProvider';
import AnimatedLoader from './AnimatedLoader';

interface PublicRouteProps {
  children: ReactNode;
}

/**
 * PublicRoute component that handles public-only routing
 * 
 * - If user is not authenticated: renders the children (public content)
 * - If user is authenticated: redirects to / (main app)
 * - Shows animated loading state while authentication is being checked
 */
export default function PublicRoute({ children }: PublicRouteProps) {
  const { user, loading } = useAuthContext();

  // Show animated loading state while authentication is being checked
  if (loading) {
    return <AnimatedLoader message="Loading..." />;
  }

  // If user is authenticated, redirect to main app
  if (user) {
    return <Navigate to="/" replace />;
  }

  // If user is not authenticated, render the public content
  return <>{children}</>;
}
