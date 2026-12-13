// Purpose: 404 page for unknown routes.
// Connects to: AppRoutes (catch-all route).
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container py-5 text-center">
      <h1 className="display-6">404 - Page not found</h1>
      <p className="text-muted">The page you are looking for does not exist in Vigilant AI.</p>
      <Link className="btn btn-primary" to="/dashboard">Go to dashboard</Link>
    </div>
  );
}
