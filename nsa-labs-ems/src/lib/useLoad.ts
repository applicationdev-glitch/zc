import { useEffect, useState } from "react";
import { ApiError, api } from "./api";

export function useLoad<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let cancel = false;
    api
      .get<T>(url)
      .then((row) => {
        if (!cancel) {
          setData(row);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof ApiError ? err.code : "server_error");
      });
    return () => {
      cancel = true;
    };
  }, [url, tick]);
  return { data, error, reload: () => setTick((value) => value + 1) };
}
