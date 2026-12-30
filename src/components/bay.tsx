import { useEffect, useRef } from "react";
import type { BayInput } from "./bay-scene";

const bayReady = import("./bay-scene");

export function Bay({ get }: { get: () => BayInput }) {
  const ref = useRef<HTMLDivElement>(null);
  const getRef = useRef(get);
  getRef.current = get;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let dead = false;
    let cleanup = () => {};
    void bayReady.then((mod) => {
      if (dead || !ref.current) return;
      cleanup = mod.mountBay(ref.current, () => getRef.current());
    });
    return () => {
      dead = true;
      cleanup();
    };
  }, []);

  return (
    <div ref={ref} className="bay-host" aria-label="Swing bay">
      <canvas />
    </div>
  );
}