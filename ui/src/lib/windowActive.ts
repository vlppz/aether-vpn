// Whether the user can currently see and is using the window. Continuous
// animations pause otherwise, so a backgrounded Aether costs ~0 CPU.
// A plain module (not React state) so render loops can read it per frame.
//
// Two levels: "active" (visible and focused) gates idle motion and the graph;
// "visible" (merely on screen) gates the connect button, whose connecting
// animation must keep running while the user is in another app.

type Listener = (on: boolean) => void;

function signal(compute: () => boolean) {
  const listeners = new Set<Listener>();
  let value = compute();
  return {
    get: () => value,
    update() {
      const next = compute();
      if (next === value) return;
      value = next;
      listeners.forEach((l) => l(value));
    },
    subscribe(listener: Listener): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const visible = signal(() => document.visibilityState === "visible");
const active = signal(() => document.visibilityState === "visible" && document.hasFocus());

function update() {
  visible.update();
  active.update();
}

window.addEventListener("focus", update);
window.addEventListener("blur", update);
document.addEventListener("visibilitychange", update);

export const isWindowActive = active.get;
export const onWindowActiveChange = active.subscribe;
export const isWindowVisible = visible.get;
export const onWindowVisibleChange = visible.subscribe;
