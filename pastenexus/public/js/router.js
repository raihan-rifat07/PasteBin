const routes = [];
let notFound = null;
let outlet = null;
let afterEach = null;
let cleanup = null;
let token = 0;

export function route(pattern, loader) {
  const keys = [];
  const source = pattern.replace(/:([A-Za-z]+)/g, (_, key) => {
    keys.push(key);
    return "([^/]+)";
  });
  routes.push({ regex: new RegExp(`^${source}/?$`), keys, loader });
}

export function setNotFound(loader) {
  notFound = loader;
}

export function init(element, hook) {
  outlet = element;
  afterEach = hook;
  window.addEventListener("popstate", render);
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest && event.target.closest("a[href]");
    if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
    const url = new URL(anchor.href, location.origin);
    if (url.origin !== location.origin || /^\/(raw|dl|api)\//.test(url.pathname)) return;
    event.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });
  return render();
}

export function navigate(path, replace) {
  if (path === location.pathname + location.search + location.hash) return render();
  history[replace ? "replaceState" : "pushState"]({}, "", path);
  return render();
}

export function currentQuery() {
  return new URLSearchParams(location.search);
}

async function render() {
  const mine = ++token;
  const path = location.pathname.replace(/\/+$/, "") || "/";
  let match = null;
  for (const r of routes) {
    const m = r.regex.exec(path);
    if (m) {
      const params = {};
      r.keys.forEach((key, i) => (params[key] = decodeURIComponent(m[i + 1])));
      match = { loader: r.loader, params };
      break;
    }
  }
  if (cleanup) {
    try {
      cleanup();
    } catch {
      cleanup = null;
    }
    cleanup = null;
  }
  outlet.replaceChildren();
  window.scrollTo(0, 0);
  if (afterEach) afterEach(path);
  const view = match ? match.loader : notFound;
  const result = await view(outlet, match ? match.params : {});
  if (mine === token && typeof result === "function") cleanup = result;
  else if (typeof result === "function") result();
  if (location.hash && !location.hash.startsWith("#key=")) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}
