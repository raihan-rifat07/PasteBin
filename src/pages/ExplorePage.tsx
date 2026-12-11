import { useCallback, useEffect, useRef, useState } from "react";
import { useActionBar } from "@/hooks/useActionBar";
import { Dropdown, type DropdownOption } from "@/components/ui/Dropdown";
import { Icon } from "@/components/ui/Icon";
import { PasteList } from "@/components/ui/PasteList";
import { api } from "@/services/api";
import { currentTheme, onThemeChange, resolvedTheme } from "@/lib/theme";
import { useRouter } from "@/lib/router";
import type { PasteListItem } from "@/types";

const PAGE = 20;

export function ExplorePage() {
  const { navigate } = useRouter();
  const params = new URLSearchParams(location.search);
  const [q, setQ] = useState(params.get("q") || "");
  const [language, setLanguage] = useState(params.get("language") || "");
  const [sort, setSort] = useState(params.get("sort") || "recent");
  const [items, setItems] = useState<PasteListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);
  const [languageOptions, setLanguageOptions] = useState<DropdownOption[]>([{ value: "", label: "All languages" }]);
  const [gooeyFailed, setGooeyFailed] = useState(false);

  const searchMountRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<{ destroy: () => void; setTheme: (theme: string) => void } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef({ q, language, sort, offset: 0 });
  stateRef.current = { q, language, sort, offset: stateRef.current.offset };

  const load = useCallback(async (offset: number) => {
    const s = stateRef.current;
    const query: Record<string, string | number> = { limit: PAGE, offset, sort: s.sort };
    if (s.q) query.q = s.q;
    if (s.language) query.language = s.language;
    const data = await api.list(query);
    setTotal(data.total);
    setItems((prev) => (offset === 0 ? data.items : prev.concat(data.items)));
    setError(false);
  }, []);

  const reload = useCallback(() => {
    stateRef.current.offset = 0;
    const s = stateRef.current;
    const next = new URLSearchParams();
    if (s.q) next.set("q", s.q);
    if (s.language) next.set("language", s.language);
    if (s.sort !== "recent") next.set("sort", s.sort);
    history.replaceState({}, "", `/explore${next.toString() ? `?${next}` : ""}`);
    load(0).catch(() => setError(true));
  }, [load]);

  // Keep the ref in sync, then reload whenever filters change (not on mount
  // of the gooey widget itself, which calls back through the same setters).
  const firstRun = useRef(true);
  useEffect(() => {
    stateRef.current = { q, language, sort, offset: 0 };
    if (firstRun.current) {
      firstRun.current = false;
      load(0).catch(() => setError(true));
      return;
    }
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, language, sort]);

  useEffect(() => {
    api.languages()
      .then((r) => setLanguageOptions([{ value: "", label: "All languages" }, ...r.languages.map((l) => ({ value: l.id, label: l.label }))]))
      .catch(() => {});
  }, []);

  // Gooey search bar + sort tabs (vendored library), with the plain
  // input + dropdown as fallback if it failed to load.
  useEffect(() => {
    const mount = searchMountRef.current;
    if (!mount) return;
    if (!window.GooeySearchTabs) {
      setGooeyFailed(true);
      return;
    }
    const search = window.GooeySearchTabs.mount(mount, {
      tabs: [
        { label: "Most recent", value: "recent" },
        { label: "Most viewed", value: "views" },
      ],
      defaultActiveTab: sort,
      defaultValue: q,
      defaultExpanded: q !== "",
      placeholder: "Search titles and public contents…",
      preset: "smooth",
      gooey: true,
      gooeyIntensity: 0.5,
      theme: resolvedTheme(currentTheme()),
      onChange: (value: string) => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setQ(value.trim()), 300);
      },
      onSearch: (value: string) => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setQ(value.trim());
      },
      onTabChange: (value: string) => setSort(value),
      onExpandedChange: (open: boolean) => {
        if (!open && stateRef.current.q) {
          if (timerRef.current) clearTimeout(timerRef.current);
          setQ("");
        }
      },
    });
    searchRef.current = search;
    const offTheme = onThemeChange(() => search.setTheme(resolvedTheme(currentTheme())));
    return () => {
      offTheme();
      if (timerRef.current) clearTimeout(timerRef.current);
      search.destroy();
      searchRef.current = null;
    };
    // Mount once; the widget owns its input state after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useActionBar(
    [
      { label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") },
      "sep",
      { label: "Refresh", icon: "refresh", onClick: reload },
    ],
    [reload],
  );

  return (
    <div className="page">
      <h1>
        <Icon name="compass" size={22} />
        Explore
      </h1>
      <div className="filters" style={gooeyFailed ? { gridTemplateColumns: "1fr 200px 170px" } : undefined}>
        {gooeyFailed ? (
          <>
            <div className="searchbox">
              <Icon name="search" size={15} />
              <input
                className="field-input"
                type="text"
                placeholder="Search titles and public contents…"
                aria-label="Search pastes"
                defaultValue={q}
                onChange={(e) => {
                  if (timerRef.current) clearTimeout(timerRef.current);
                  const value = e.target.value;
                  timerRef.current = setTimeout(() => setQ(value.trim()), 300);
                }}
              />
            </div>
            <Dropdown
              options={[
                { value: "recent", label: "Most recent" },
                { value: "views", label: "Most viewed" },
              ]}
              value={sort}
              iconName="bars"
              onChange={setSort}
            />
          </>
        ) : (
          <div className="explore-search" ref={searchMountRef} />
        )}
        <Dropdown options={languageOptions} value={language} iconName="code" searchable onChange={setLanguage} />
      </div>
      <span className="muted small">
        {total} public paste{total === 1 ? "" : "s"}
      </span>
      <div className="stack">
        {error ? (
          <p className="error">
            <Icon name="alert" size={14} />
            Could not load pastes.
          </p>
        ) : items.length === 0 ? (
          <p className="muted empty">
            <Icon name="search" size={14} />
            No pastes match. Try a different search or filter.
          </p>
        ) : (
          <>
            <PasteList items={items} />
            {items.length < total ? (
              <div className="pager">
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    stateRef.current.offset = items.length;
                    load(items.length).catch(() => {});
                  }}
                >
                  <Icon name="plus" size={14} />
                  Load more
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
