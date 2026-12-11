import { useContext, useEffect } from "react";
import { ActionBarContext, type BarItem } from "@/components/layout/ActionBar";

/** Pages declare their floating action bar; it clears on unmount. */
export function useActionBar(actions: BarItem[] | null, deps: unknown[]): void {
  const { setActions } = useContext(ActionBarContext);
  useEffect(() => {
    setActions(actions);
    return () => setActions(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
