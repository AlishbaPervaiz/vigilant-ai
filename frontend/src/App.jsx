// Purpose: Root React component. Wraps the route table in AuthProvider (session state).
// Connects to: main.jsx (BrowserRouter parent), AppRoutes, AuthContext.
import AppRoutes from './routes/AppRoutes.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
