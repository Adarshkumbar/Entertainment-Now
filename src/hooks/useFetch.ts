import { useEffect, useState } from "react";
import { fetchDataFromApi } from "../utils/api";
import { useI18n } from "../i18n";

export type UseFetchResult<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

const useFetch = <T = unknown>(
  url: string | null | undefined
): UseFetchResult<T> => {
  const { locale, t } = useI18n();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setLoading(false);
      setData(null);
      setError(null);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setData(null);
    setError(null);

    fetchDataFromApi<T>(url)
      .then((res) => {
        if (!active) return;
        setLoading(false);
        setData(res);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
        setError(t("common.somethingWentWrong"));
      });

    return () => {
      active = false;
    };
  }, [url, locale, t]);

  return { data, loading, error };
};

export default useFetch;
