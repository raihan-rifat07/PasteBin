import { useEffect, useState } from "react";
import { ActionBarProvider } from "@/components/layout/ActionBar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Navbar } from "@/components/layout/Navbar";
import { RouterProvider, navigateTo, useRouter } from "@/lib/router";
import { AccountPage } from "@/pages/AccountPage";
import { BridgePage } from "@/pages/BridgePage";
import { DocsPage } from "@/pages/DocsPage";
import { EditPage } from "@/pages/EditPage";
import { ExplorePage } from "@/pages/ExplorePage";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PastePage } from "@/pages/PastePage";

function Routes() {
  const { path } = useRouter();
  const clean = path.replace(/\/+$/, "") || "/";

  if (clean === "/") return <HomePage />;
  if (clean === "/explore") return <ExplorePage />;
  if (clean === "/account") return <AccountPage />;
  if (clean === "/bridge") return <BridgePage />;
  if (clean === "/docs") return <DocsPage />;

  const pasteMatch = /^\/p\/([^/]+)$/.exec(clean);
  if (pasteMatch) return <PastePage key={pasteMatch[1]} id={decodeURIComponent(pasteMatch[1])} />;
  const editMatch = /^\/edit\/([^/]+)$/.exec(clean);
  if (editMatch) return <EditPage key={editMatch[1]} id={decodeURIComponent(editMatch[1])} />;

  // Bare paste IDs and slugs redirect to the canonical /p/:id route,
  // preserving the #key= fragment.
  const bareMatch = /^\/([A-Za-z0-9_-]{3,40})$/.exec(clean);
  if (bareMatch) return <BareRedirect id={bareMatch[1]} />;

  return <NotFoundPage />;
}

function BareRedirect({ id }: { id: string }) {
  useEffect(() => {
    navigateTo(`/p/${id}${location.hash}`, true);
  }, [id]);
  return null;
}

export function App() {
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (event.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <RouterProvider>
      <ActionBarProvider>
        <div className="app-shell">
          <Navbar onPalette={() => setPaletteOpen(true)} />
          <main className="app-main">
            <Routes />
          </main>
        </div>
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      </ActionBarProvider>
    </RouterProvider>
  );
}
