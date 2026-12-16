import { Outlet, ScrollRestoration } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';

/** Root route: providers that need the router (navigation) live here. */
export function RootLayout() {
  return (
    <AuthProvider>
      <Outlet />
      <ScrollRestoration />
    </AuthProvider>
  );
}
