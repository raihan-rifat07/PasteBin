import { h, clear } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

let openInstance = null;

document.addEventListener("click", (event) => {
  if (openInstance && !openInstance.root.contains(event.target)) openInstance.close();
});

export function dropdown({ options, value, onChange, iconName, searchable, up, placeholder }) {
  let current = value;
  let items = options;
  let hover = -1;

  const label = h("span", { class: "dd-value" });
  const button = h("button", { type: "button", class: "dd-btn", "aria-haspopup": "listbox", "aria-expanded": "false" },
    iconName ? icon(iconName, 15) : null, label, icon("chevron", 14, "chev"));
  const root = h("div", { class: `dd${up ? " up" : ""}` }, button);
  let menu = null;
  let search = null;
  let list = null;

  function selectedOption() {
    return items.find((o) => o.value === current);
  }

  function refreshLabel() {
    const opt = selectedOption();
    label.textContent = opt ? opt.label : placeholder || "Select";
  }

  function visible(query) {
    const q = (query || "").trim().toLowerCase();
    return q ? items.filter((o) => o.label.toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q)) : items;
  }

  function renderList() {
    clear(list);
    const shown = visible(search ? search.value : "");
    if (!shown.length) list.append(h("div", { class: "dd-empty" }, "No matches"));
    shown.forEach((opt, index) => {
      list.append(h("button", {
        type: "button",
        role: "option",
        class: `dd-opt${opt.value === current ? " selected" : ""}${index === hover ? " hover" : ""}`,
        "data-value": opt.value,
        onclick: () => choose(opt.value),
      }, opt.label, opt.hint ? h("span", { class: "opt-hint" }, opt.hint) : null));
    });
    return shown;
  }

  function choose(next) {
    current = next;
    refreshLabel();
    close();
    if (onChange) onChange(next);
  }

  function open() {
    if (openInstance && openInstance !== api) openInstance.close();
    openInstance = api;
    hover = -1;
    search = searchable && items.length > 8
      ? h("input", {
        class: "dd-search",
        type: "text",
        placeholder: "Search…",
        autocomplete: "off",
        spellcheck: "false",
        oninput: () => {
          hover = 0;
          renderList();
        },
      })
      : null;
    list = h("div", { class: "dd-list" });
    menu = h("div", { class: "dd-menu" }, search, list);
    root.append(menu);
    root.classList.add("open");
    button.setAttribute("aria-expanded", "true");
    renderList();
    const selected = list.querySelector(".selected");
    if (selected) selected.scrollIntoView({ block: "nearest" });
    if (search) search.focus();
  }

  function close() {
    if (menu) menu.remove();
    menu = null;
    root.classList.remove("open");
    button.setAttribute("aria-expanded", "false");
    if (openInstance === api) openInstance = null;
  }

  function onKey(event) {
    if (!menu) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key) && document.activeElement === button) {
        event.preventDefault();
        open();
      }
      return;
    }
    const shown = visible(search ? search.value : "");
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      button.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      hover = Math.min(shown.length - 1, hover + 1);
      renderList();
      list.querySelector(".hover")?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      hover = Math.max(0, hover - 1);
      renderList();
      list.querySelector(".hover")?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && hover >= 0 && shown[hover]) {
      event.preventDefault();
      choose(shown[hover].value);
    }
  }

  button.addEventListener("click", () => (menu ? close() : open()));
  root.addEventListener("keydown", onKey);
  refreshLabel();

  const api = {
    root,
    close,
    get value() {
      return current;
    },
    set(next) {
      current = next;
      refreshLabel();
    },
    setOptions(next) {
      items = next;
      refreshLabel();
    },
  };
  return api;
}
