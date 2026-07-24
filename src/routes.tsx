import ComptaApp from './pages/ComptaApp';
import type { ReactNode } from 'react';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
  public?: boolean;
}

export const routes: RouteConfig[] = [
  {
    name: 'Compta Pro',
    path: '/',
    element: <ComptaApp />,
    public: true,
  },
];
