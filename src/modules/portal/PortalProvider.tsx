import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import type { PortalOverview, PortalSession } from '../../../shared/portal/portal.contracts';
import { apiRequest } from '../../lib/http/api';
import { PortalContext, type PortalFetchOptions } from './PortalContext';

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const previewCustomerId = searchParams.get('previewCustomerId');
  const isPreview = Boolean(previewCustomerId);

  const [session, setSession] = useState<PortalSession | null>(null);
  const [overview, setOverview] = useState<PortalOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const csrfToken = session?.csrfToken;

  const portalFetch = useCallback(
    async <T,>(path: string, options: PortalFetchOptions = {}): Promise<T> => {
      const customHeaders: Record<string, string> = {};
      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((v, k) => {
            customHeaders[k] = v;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            customHeaders[k] = v;
          });
        } else {
          Object.assign(customHeaders, options.headers);
        }
      }
      if (previewCustomerId) {
        customHeaders['X-Portal-Preview-Customer'] = previewCustomerId;
      }
      if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(options.method || 'GET')) {
        customHeaders['X-CSRF-Token'] = csrfToken;
      }
      return apiRequest<T>(`/portal${path}`, {
        method: options.method as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | undefined,
        body: options.body,
        headers: customHeaders,
        signal: options.signal ?? undefined,
      });
    },
    [previewCustomerId, csrfToken],
  );

  useEffect(() => {
    let active = true;

    async function initializePortal() {
      try {
        const sessionData = await portalFetch<PortalSession>('/session');
        if (!active) return;
        setSession(sessionData);

        const overviewData = await portalFetch<PortalOverview>('/overview');
        if (!active) return;
        setOverview(overviewData);
      } catch (err: unknown) {
        if (!active) return;
        const message = err instanceof Error ? err.message : 'Authentication required';
        setError(message);
        if (!isPreview) {
          navigate('/portal/login', { replace: true });
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void initializePortal();

    return () => {
      active = false;
    };
  }, [portalFetch, isPreview, navigate]);

  const refreshOverview = useCallback(async () => {
    try {
      const overviewData = await portalFetch<PortalOverview>('/overview');
      setOverview(overviewData);
    } catch {
      // ignore
    }
  }, [portalFetch]);

  const logout = useCallback(async () => {
    try {
      await portalFetch('/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setSession(null);
    setOverview(null);
    navigate('/portal/login', { replace: true });
  }, [portalFetch, navigate]);

  return (
    <PortalContext.Provider
      value={{
        session,
        overview,
        loading,
        error,
        isPreview,
        previewCustomerId,
        refreshOverview,
        portalFetch,
        logout,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};
