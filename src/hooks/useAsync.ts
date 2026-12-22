import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

interface State<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
}

/**
 * Loads data when `deps` change. Old data stays visible during a refetch, and an answer
 * that arrives after a newer request is ignored.
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<State<T>>({ data: undefined, error: undefined, loading: true });
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists the dependencies
  const run = useCallback(load, deps);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    try {
      const data = await run();
      if (id === latest.current) setState({ data, error: undefined, loading: false });
    } catch (e) {
      if (id === latest.current) setState((s) => ({ ...s, error: e as Error, loading: false }));
    }
  }, [run]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  const setData = useCallback((data: T) => setState((s) => ({ ...s, data })), []);
  return { ...state, reload, setData };
}
