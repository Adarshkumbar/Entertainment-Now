import { useEffect, useState } from "react";
import { fetchDataFromApi } from '../utils/api';


const useFetch = (url) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!url) {
      setLoading(false);
      setData(null);
      setError(null);
      return undefined;
    }
    let active = true;
    setLoading("loading...");
    setData(null);
    setError(null);

    fetchDataFromApi(url)
      .then((res) => {
        if (!active) return;
        setLoading(false);
        setData(res);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
        setError("Something went wrong!");
      });

    return () => {
      active = false;
    };
  }, [url]);

  return { data, loading, error };
};

export default useFetch;
