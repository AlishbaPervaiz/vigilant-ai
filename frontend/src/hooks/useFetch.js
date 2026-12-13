// Purpose: useFetch hook - standard { data, loading, error, refetch } for API reads.
// Connects to: Dashboard, NetworkEvents, ThreatAnalysis, Incidents, AuditLogs, Reports pages.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiErrorMessage } from '../services/api.js';

export function useFetch(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const refetch = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      if (requestId === requestIdRef.current) setData(result);
      return result;
    } catch (err) {
      if (requestId === requestIdRef.current) setError(apiErrorMessage(err));
      throw err;
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, refetch, setData };
}

export default useFetch;
