import { h } from "./lib/dom.js";
import { initTheme } from "./lib/theme.js";
import { init, route, setNotFound, navigate } from "./router.js";
import { mountNavbar } from "./components/navbar.js";
import { initToasts } from "./components/toast.js";
import { openPalette, closePalette } from "./components/palette.js";
import { homeView } from "./views/home.js";
import { pasteView } from "./views/paste.js";
import { editView } from "./views/edit.js";
import { exploreView } from "./views/explore.js";
import { accountView } from "./views/account.js";
import { bridgeView } from "./views/bridge.js";
import { docsView } from "./views/docs.js";
import { notFoundView } from "./views/notfound.js";

initTheme();
initToasts();

const app = document.getElementById("app");
const nav = h("nav", { class: "fnav", "aria-label": "Primary" });
const main = h("main", { class: "app-main" });

app.append(h("div", { class: "app-shell" }, nav, main));

const navbar = mountNavbar(nav);

route("/", homeView);
route("/p/:id", pasteView);
route("/edit/:id", editView);
route("/explore", exploreView);
route("/account", accountView);
route("/bridge", bridgeView);
route("/docs", docsView);

route("/:id", (outlet, params) =>
  /^[A-Za-z0-9_-]{3,40}$/.test(params.id)
    ? navigate(`/p/${params.id}${location.hash}`, true)
    : notFoundView(outlet)
);

setNotFound(notFoundView);

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openPalette();
  } else if (event.key === "Escape") {
    closePalette();
  }
});

init(main, (path) => navbar.setActive(path));
