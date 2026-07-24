import React from 'react';
import type { ReactNode } from 'react';
import Layout from '@/components/layouts/Layout';
import DashboardPage from '@/pages/DashboardPage';
import LedgerPage from '@/pages/LedgerPage';
import ReconciliationPage from '@/pages/ReconciliationPage';
import OrgPage from '@/pages/OrgPage';
import NotFound from '@/pages/NotFound';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
  public?: boolean;
}

// Top-level routes — each page wrapped in Layout so the sidebar and PWA button persist
export const routes: RouteConfig[] = [
  { name: 'Dashboard', path: '/', element: <Layout><DashboardPage /></Layout>, public: true },
  { name: 'Registre', path: '/registre', element: <Layout><LedgerPage /></Layout>, public: true },
  { name: 'Rapprochement', path: '/rapprochement', element: <Layout><ReconciliationPage /></Layout>, public: true },
  { name: 'Organisme', path: '/organisme', element: <Layout><OrgPage /></Layout>, public: true },
  { name: 'NotFound', path: '*', element: <Layout><NotFound /></Layout>, public: true },
];
