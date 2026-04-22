import { useEffect, useRef, useState } from "react";
import { Code2 } from "lucide-react";

/**
 * Shows a small floating signature that follows the cursor ONLY while the user
 * is actively scrolling the page. Fades out a moment after scrolling stops.
 * Signature text: "تمت برمجته من قبل زيد احمد كامل"
 */
export default function SignatureCursor() {
  const [pos, setPos] = useState({ x: -9999, y: -9999 });
  const [visible, setVisible] = useState(false);
  const hideTimer = useRef(null);

  useEffect(() => {
    const onMove = (e) => setPos({ x: e.clientX, y: e.clientY });
    const onScroll = () => {
      setVisible(true);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setVisible(false), 900);
    };
    const onWheel = () => onScroll();
    const onTouchMove = () => onScroll();
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchmove", onTouchMove);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="signature-cursor"
      className="pointer-events-none fixed z-[9999] select-none transition-opacity duration-300"
      style={{
        top: pos.y + 18,
        left: pos.x + 18,
        opacity: visible ? 1 : 0,
      }}
    >
      <div className="flex items-center gap-2 rounded-full bg-[#2C5545] text-white px-3 py-1.5 text-xs shadow-lg backdrop-blur-sm border border-white/10">
        <Code2 size={12} className="opacity-80" />
        <span className="font-display whitespace-nowrap">
          تمت برمجته من قبل <b>زيد احمد كامل</b>
        </span>
      </div>
    </div>
  );
}
