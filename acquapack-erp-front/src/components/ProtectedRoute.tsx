import { Navigate } from "react-router-dom";
import { clearAuthSession, hasValidSession } from "@/lib/auth";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  // Verificar que existan token JWT y usuario válido en localStorage
  if (!hasValidSession()) {
    clearAuthSession();
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;

