import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { FirebaseProvider } from './context/FirebaseContext.jsx';
import { CartProvider } from './context/CartContext.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <FirebaseProvider>
          <CartProvider>
            <App />
          </CartProvider>
        </FirebaseProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
