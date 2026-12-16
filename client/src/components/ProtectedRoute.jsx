import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function SessionLoader() {
  return (
    <div className="page-loader page-loader-full">
      <span className="spinner" aria-hidden="true" />
      Checking your session…
    </div>
  );
}

/** Pages for logged-in users only. Sends others to /login. */
export function ProtectedRoute({ children }) {
  const { token, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <SessionLoader />;
  if (!token) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

/** Login and register pages. Logged-in users go to the dashboard instead. */
export function PublicOnlyRoute({ children }) {
  const { token, ready } = useAuth();

  if (!ready) return <SessionLoader />;
  if (token) return <Navigate to="/" replace />;
  return children;
}
