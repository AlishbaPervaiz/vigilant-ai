// Purpose: Frontend entry point. Mounts React with BrowserRouter and imports Bootstrap + app styles.
// Connects to: index.html (#root), App.jsx, styles/*.css.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles/global.css';
import './styles/layout.css';
import './styles/dashboard.css';
import './styles/auth.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
