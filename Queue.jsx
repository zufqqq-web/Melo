import React, { useState, useLayoutEffect, useRef } from "react";
import { windowRange } from "./libraryState";
export const VirtualRows = React.memo(function VirtualRows({
  items,
  children,
}) {
  const ref = useRef();
  const [top, scroll] = useState(0);
  const [height, resize] = useState(500);
  useLayoutEffect(() => {
    const node = ref.current;
    const observer = new ResizeObserver(() => resize(node.clientHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const [start, end] = windowRange(items.length, top, height + 72);
  return (
    <div
      ref={ref}
      className="virtual-rows"
      onScroll={(e) => scroll(Math.floor(e.currentTarget.scrollTop / 72) * 72)}
    >
      <div style={{ height: items.length * 72 }}>
        <div style={{ transform: "translateY(" + start * 72 + "px)" }}>
          {items.slice(start, end).map(children)}
        </div>
      </div>
    </div>
  );
});
