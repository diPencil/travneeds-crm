import { createContext } from 'react';
import type { PortalOverview, PortalSession } from '../../../shared/portal/portal.contracts';

export interface PortalFetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal | null;
}

export interface PortalContextValue {
  session: PortalSession | null;
  overview: PortalOverview | null;
  loading: boolean;
  error: string | null;
  isPreview: boolean;
  previewCustomerId: string | null;
  refreshOverview: () => Promise<void>;
  portalFetch: <T>(path: string, options?: PortalFetchOptions) => Promise<T>;
  logout: () => Promise<void>;
}

export const PortalContext = createContext<PortalContextValue | null>(null);
