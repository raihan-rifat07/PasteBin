import { h, copyText } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { setActionBar } from "../components/actionbar.js";
import { toast } from "../components/toast.js";
import { navigate } from "../router.js";

function code(text) {
  return h("div", { class: "cmd" }, h("pre", null, h("code", null, text)),
    h("button", { type: "button", class: "mini", onclick: async () => toast((await copyText(text)) ? "Copied" : "Copy failed") }, icon("copy", 13), "copy"));
}

function endpoint(verb, path, desc) {
  return h("div", { class: "endpoint" }, h("span", { class: "verb" }, verb), h("span", null, path), h("span", { class: "desc" }, desc));
}

export async function docsView(outlet) {
  const origin = location.origin;
  const page = h("div", { class: "page docs" });
  outlet.append(page);

  page.append(
    h("h1", null, icon("book", 22), "API & CLI"),
    h("section", { class: "card" },
      h("h2", null, "Create a paste"),
      code(`curl -X POST ${origin}/api/v1/paste \\\n  -H "Content-Type: application/json" \\\n  -d '{"content":"hello world","title":"Hello","language":"auto","expire":"1d"}'`),
      h("p", { class: "muted small" }, "The response carries url, raw_url and a delete_token. The delete token is the only way to edit or remove the paste, so keep it."),
      h("h3", null, "Read it back"),
      code(`curl ${origin}/raw/<id>\ncurl -X POST ${origin}/api/v1/paste/<id>/view -H "Content-Type: application/json" -d '{"password":"..."}'`),
      h("h3", null, "Edit, fork and delete"),
      code(`curl -X PUT ${origin}/api/v1/paste/<id> -H "X-Delete-Token: <token>" -H "Content-Type: application/json" -d '{"content":"new text"}'\ncurl -X POST ${origin}/api/v1/paste/<id>/fork\ncurl -X DELETE ${origin}/api/v1/paste/<id> -H "X-Delete-Token: <token>"`)),
    h("section", { class: "card" },
      h("h2", null, "Endpoints"),
      endpoint("POST", "/api/v1/paste", "create"),
      endpoint("POST", "/api/v1/paste/import", "import from pastebin.com"),
      endpoint("GET", "/api/v1/paste", "list and search public pastes"),
      endpoint("GET", "/api/v1/paste/:id/meta", "metadata only"),
      endpoint("POST", "/api/v1/paste/:id/view", "content, password aware"),
      endpoint("GET", "/raw/:id  /dl/:id", "plain text and download"),
      endpoint("PUT", "/api/v1/paste/:id", "edit with delete token"),
      endpoint("POST", "/api/v1/paste/:id/fork", "copy into a new paste"),
      endpoint("GET", "/api/v1/paste/:id/revisions", "owner revision history"),
      endpoint("DELETE", "/api/v1/paste/:id", "delete with delete token"),
      endpoint("POST", "/api/v1/detect", "language detection"),
      endpoint("GET", "/api/v1/languages  /expiry", "dropdown data"),
      endpoint("GET", "/api/v1/system/status", "limits and statistics"),
      endpoint("POST", "/api/v1/bridge/pastebin/*", "paste, login, pastes, user, delete, raw, trends")),
    h("section", { class: "card" },
      h("h2", null, "Command line"),
      code(`npm i -g pastenexus\npastenexus config set server ${origin}\necho "hello" | pastenexus new -t Hello -x 1d\npastenexus new -f ./notes.md --encrypt\npastenexus get <id> --key <key>\npastenexus ui`),
      h("p", { class: "muted small" }, "Run pastenexus help for every command. Run pastenexus ui for the interactive menu.")),
    h("section", { class: "card" },
      h("h2", null, "End-to-end encryption"),
      h("p", { class: "muted" }, "Encrypted pastes use AES-256-GCM with a PBKDF2 key derived in your browser or CLI. The server only stores the ciphertext, and the key travels in the URL fragment (#key=…), which browsers never send to servers.")));

  setActionBar([{ label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") }]);
  return () => setActionBar(null);
}
