import { useActionBar } from "@/hooks/useActionBar";
import { Icon } from "@/components/ui/Icon";
import { copyText } from "@/lib/dom";
import { useRouter } from "@/lib/router";
import { toast } from "@/lib/toast";

function CodeBlock({ text }: { text: string }) {
  return (
    <div className="cmd">
      <pre>
        <code>{text}</code>
      </pre>
      <button
        type="button"
        className="mini"
        onClick={async () => toast((await copyText(text)) ? "Copied" : "Copy failed")}
      >
        <Icon name="copy" size={13} />
        copy
      </button>
    </div>
  );
}

function Endpoint({ verb, path, desc }: { verb: string; path: string; desc: string }) {
  return (
    <div className="endpoint">
      <span className="verb">{verb}</span>
      <span>{path}</span>
      <span className="desc">{desc}</span>
    </div>
  );
}

export function DocsPage() {
  const { navigate } = useRouter();
  const origin = location.origin;
  useActionBar([{ label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") }], []);

  return (
    <div className="page docs">
      <h1>
        <Icon name="book" size={22} />
        API &amp; CLI
      </h1>
      <section className="card">
        <h2>Create a paste</h2>
        <CodeBlock
          text={`curl -X POST ${origin}/api/v1/paste \\\n  -H "Content-Type: application/json" \\\n  -d '{"content":"hello world","title":"Hello","language":"auto","expire":"1d"}'`}
        />
        <p className="muted small">
          The response carries url, raw_url and a delete_token. The delete token is the only way to edit or remove the
          paste, so keep it.
        </p>
        <h3>Discussion and attachment</h3>
        <CodeBlock
          text={`# create with open discussion and a file attachment (base64, max 10 MB)
curl -X POST ${origin}/api/v1/paste -H "Content-Type: application/json" \\
  -d '{"content":"hello","discussion":true,"attachment":{"filename":"notes.txt","mime":"text/plain","data":"aGVsbG8="}}'
curl ${origin}/api/v1/paste/<id>/comments
curl -X POST ${origin}/api/v1/paste/<id>/comments -H "Content-Type: application/json" -d '{"content":"nice paste"}'
curl ${origin}/api/v1/paste/<id>/attachment -o notes.txt`}
        />
        <p className="muted small">
          Burn-after-read pastes cannot have a discussion. On encrypted pastes, comments and the attachment are
          encrypted in the browser with the paste key; the server stores opaque ciphertext and no filename.
          Password-protected pastes need the password for comments and attachment too (X-Paste-Password header or
          password field).
        </p>
        <h3>Read it back</h3>
        <CodeBlock
          text={`curl ${origin}/raw/<id>\ncurl -X POST ${origin}/api/v1/paste/<id>/view -H "Content-Type: application/json" -d '{"password":"..."}'`}
        />
        <h3>Edit, fork and delete</h3>
        <CodeBlock
          text={`curl -X PUT ${origin}/api/v1/paste/<id> -H "X-Delete-Token: <token>" -H "Content-Type: application/json" -d '{"content":"updated"}'
curl -X POST ${origin}/api/v1/paste/<id>/fork -H "Content-Type: application/json" -d '{}'
curl -X DELETE ${origin}/api/v1/paste/<id> -H "X-Delete-Token: <token>"`}
        />
      </section>
      <section className="card">
        <h2>Endpoints</h2>
        <Endpoint verb="POST" path="/api/v1/paste" desc="create (discussion?, attachment?)" />
        <Endpoint verb="POST" path="/api/v1/paste/import" desc="import from pastebin.com" />
        <Endpoint verb="GET" path="/api/v1/paste" desc="list and search public pastes" />
        <Endpoint verb="GET" path="/api/v1/paste/:id/meta" desc="metadata only" />
        <Endpoint verb="POST" path="/api/v1/paste/:id/view" desc="content, password aware" />
        <Endpoint verb="GET" path="/api/v1/paste/:id/comments" desc="list discussion comments" />
        <Endpoint verb="POST" path="/api/v1/paste/:id/comments" desc="post a comment" />
        <Endpoint verb="GET" path="/api/v1/paste/:id/attachment" desc="download the attachment" />
        <Endpoint verb="GET" path="/raw/:id  /dl/:id" desc="plain text and download" />
        <Endpoint verb="PUT" path="/api/v1/paste/:id" desc="edit with delete token" />
        <Endpoint verb="POST" path="/api/v1/paste/:id/fork" desc="copy into a new paste" />
        <Endpoint verb="GET" path="/api/v1/paste/:id/revisions" desc="owner revision history" />
        <Endpoint verb="DELETE" path="/api/v1/paste/:id" desc="delete with delete token" />
        <Endpoint verb="POST" path="/api/v1/detect" desc="language detection" />
        <Endpoint verb="GET" path="/api/v1/languages  /expiry" desc="dropdown data" />
        <Endpoint verb="GET" path="/api/v1/system/status" desc="limits and statistics" />
        <Endpoint verb="POST" path="/api/v1/bridge/pastebin/*" desc="paste, login, pastes, user, delete, raw, trends" />
      </section>
      <section className="card">
        <h2>Command line</h2>
        <CodeBlock
          text={`npm i -g pastebin\npastebin config set server ${origin}\necho "hello" | pastebin new -t Hello -x 1d\npastebin new -f ./notes.md --encrypt\npastebin get <id> --key <key>\npastebin ui`}
        />
        <p className="muted small">
          Run pastebin help for every command. Run pastebin ui for the interactive menu.
        </p>
      </section>
      <section className="card">
        <h2>End-to-end encryption</h2>
        <p className="muted">
          Encrypted pastes use AES-256-GCM with a PBKDF2 key derived in your browser or CLI. The server only stores
          the ciphertext, and the key travels in the URL fragment (#key=…), which browsers never send to servers.
          Discussion comments and the attachment use the same key.
        </p>
      </section>
    </div>
  );
}
