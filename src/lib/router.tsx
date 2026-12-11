import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

interface RouterState {
  path: string;
  navigate: (path: string, replace?: boolean) => void;
}

const RouterContext = createContext<RouterState>({ path: "/", navigate: () => {} });

export function useRouter(): RouterState {
  return useContext(RouterContext);
}

export function navigateTo(path: string, replace = false): void {
  if (path === location.pathname + location.search + location.hash) {
    window.dispatchEvent(new PopStateEvent("popstate"));
    return;
  }
  history[replace ? "replaceState" : "pushState"]({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(location.pathname);

  useEffect(() => {
    const onPop = () => {
      setPath(location.pathname);
      window.scrollTo(0, 0);
      if (location.hash && !location.hash.startsWith("#key=")) {
        const target = document.getElementById(location.hash.slice(1));
        if (target) target.scrollIntoView();
      }
    };
    window.addEventListener("popstate", onPop);
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, location.origin);
      if (url.origin !== location.origin || /^\/(raw|dl|api)\//.test(url.pathname)) return;
      event.preventDefault();
      navigateTo(url.pathname + url.search + url.hash);
    };
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const navigate = useCallback((next: string, replace = false) => navigateTo(next, replace), []);
  return <RouterContext.Provider value={{ path, navigate }}>{children}</RouterContext.Provider>;
}

export function currentQuery(): URLSearchParams {
  return new URLSearchParams(location.search);
}
