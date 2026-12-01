import { h, clear } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api } from "../lib/api.js";
import { dropdown } from "../components/dropdown.js";
import { pasteList } from "../components/pastelist.js";
import { setActionBar } from "../components/actionbar.js";
import { currentTheme, onThemeChange } from "../lib/theme.js";
import { navigate } from "../router.js";

const PAGE = 20;

function resolvedTheme(preference = currentTheme()) {
  return preference === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : preference;
}

export async function exploreView(outlet) {
  const page = h("div", { class: "page" });
  outlet.append(page);

  const params = new URLSearchParams(location.search);
  const state = { q: params.get("q") || "", language: params.get("language") || "", sort: params.get("sort") || "recent", offset: 0, total: 0, items: [] };

  const lang = dropdown({
    options: [{ value: "", label: "All languages" }],
    value: state.language,
    iconName: "code",
    searchable: true,
    onChange: (v) => {
      state.language = v;
      reload();
    },
  });

  // Gooey search bar + sort tabs (Most recent / Most viewed), wired to the
  // same state the old search input + sort dropdown used. Falls back to the
  // plain input + dropdown if the vendored library failed to load.
  const searchMount = h("div", { class: "explore-search" });
  let search = null;
  let timer = null;
  let alive = true;

  const results = h("div", { class: "stack" });
  const count = h("span", { class: "muted small" });

  page.append(
    h("h1", null, icon("compass", 22), "Explore"),
    h("div", { class: "filters" }, searchMount, lang.root),
    count,
    results);

  api.languages().then((r) => lang.setOptions([{ value: "", label: "All languages" }, ...r.languages.map((l) => ({ value: l.id, label: l.label }))])).catch(() => {});

  function applyQuery(value) {
    state.q = value.trim();
    reload();
  }

  if (window.GooeySearchTabs) {
    search = window.GooeySearchTabs.mount(searchMount, {
      tabs: [
        { label: "Most recent", value: "recent" },
        { label: "Most viewed", value: "views" },
      ],
      defaultActiveTab: state.sort,
      defaultValue: state.q,
      defaultExpanded: state.q !== "",
      placeholder: "Search titles and public contents…",
      preset: "smooth",
      gooey: true,
      gooeyIntensity: 0.5,
      theme: resolvedTheme(),
      onChange: (value) => {
        clearTimeout(timer);
        timer = setTimeout(() => applyQuery(value), 300);
      },
      onSearch: (value) => {
        clearTimeout(timer);
        applyQuery(value);
      },
      onTabChange: (value) => {
        state.sort = value;
        reload();
      },
      // Collapsing (Escape) clears the input, so drop the query too.
      onExpandedChange: (open) => {
        if (!open && state.q) {
          clearTimeout(timer);
          state.q = "";
          reload();
        }
      },
    });
    onThemeChange(() => {
      if (alive && search) search.setTheme(resolvedTheme());
    });
  } else {
    // Fallback: the plain search input + sort dropdown this page had before.
    const input = h("input", { class: "field-input", type: "text", placeholder: "Search titles and public contents…", value: state.q, "aria-label": "Search pastes" });
    const sort = dropdown({
      options: [{ value: "recent", label: "Most recent" }, { value: "views", label: "Most viewed" }],
      value: state.sort,
      iconName: "bars",
      onChange: (v) => {
        state.sort = v;
        reload();
      },
    });
    searchMount.parentElement.style.gridTemplateColumns = "1fr 200px 170px";
    searchMount.replaceWith(h("div", { class: "searchbox" }, icon("search", 15), input), sort.root);
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => applyQuery(input.value), 300);
    });
  }

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.q) next.set("q", state.q);
    if (state.language) next.set("language", state.language);
    if (state.sort !== "recent") next.set("sort", state.sort);
    history.replaceState({}, "", `/explore${next.toString() ? `?${next}` : ""}`);
  }

  async function load() {
    const query = { limit: PAGE, offset: state.offset, sort: state.sort };
    if (state.q) query.q = state.q;
    if (state.language) query.language = state.language;
    const data = await api.list(query);
    state.total = data.total;
    state.items = state.offset === 0 ? data.items : state.items.concat(data.items);
    paint();
  }

  function paint() {
    clear(results);
    count.textContent = `${state.total} public paste${state.total === 1 ? "" : "s"}`;
    if (!state.items.length) {
      results.append(h("p", { class: "muted empty" }, icon("search", 14), "No pastes match. Try a different search or filter."));
      return;
    }
    results.append(pasteList(state.items));
    if (state.items.length < state.total) {
      results.append(h("div", { class: "pager" }, h("button", {
        type: "button",
        class: "ghost",
        onclick: () => {
          state.offset = state.items.length;
          load().catch(() => {});
        },
      }, icon("plus", 14), "Load more")));
    }
  }

  function reload() {
    state.offset = 0;
    syncUrl();
    load().catch(() => {
      clear(results);
      results.append(h("p", { class: "error" }, icon("alert", 14), "Could not load pastes."));
    });
  }

  setActionBar([
    { label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") },
    "sep",
    { label: "Refresh", icon: "refresh", onClick: reload },
  ]);

  reload();
  return () => {
    alive = false;
    clearTimeout(timer);
    if (search) search.destroy();
    setActionBar(null);
  };
}
