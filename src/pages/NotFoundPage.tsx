import { useActionBar } from "@/hooks/useActionBar";
import { Icon } from "@/components/ui/Icon";

export function NotFoundPage() {
  useActionBar(null, []);
  return (
    <div className="page">
      <section className="card empty-state">
        <Icon name="search" size={28} />
        <h1>Page not found</h1>
        <p className="muted">That page does not exist.</p>
        <a className="primary" href="/">
          <Icon name="back" size={15} />
          Back home
        </a>
      </section>
    </div>
  );
}
