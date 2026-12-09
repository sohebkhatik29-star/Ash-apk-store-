import React, { useEffect, useRef } from 'react';

interface AdSlotProps {
  /** Raw HTML / script from ad network (Adsterra, PropellerAds, AdSense, etc.) */
  html?: string | null;
  /** Optional label shown only when empty (admin preview) */
  label?: string;
  className?: string;
  /** Hide completely when no html */
  hideWhenEmpty?: boolean;
}

/**
 * Renders third-party ad HTML safely in a container.
 * Scripts inside the HTML are re-executed after inject (required by most ad networks).
 */
export const AdSlot: React.FC<AdSlotProps> = ({
  html,
  label = 'Advertisement',
  className = '',
  hideWhenEmpty = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const code = (html || '').trim();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !code) {
      if (el) el.innerHTML = '';
      return;
    }

    el.innerHTML = code;

    // Re-run scripts (innerHTML does not execute <script> tags)
    const scripts = el.querySelectorAll('script');
    scripts.forEach((oldScript) => {
      const newScript = document.createElement('script');
      (Array.from(oldScript.attributes) as Attr[]).forEach((attr) => {
        newScript.setAttribute(attr.name, attr.value);
      });
      if (oldScript.src) {
        newScript.src = oldScript.src;
      } else {
        newScript.textContent = oldScript.textContent;
      }
      oldScript.parentNode?.replaceChild(newScript, oldScript);
    });
  }, [code]);

  if (!code && hideWhenEmpty) return null;

  return (
    <div className={`ad-slot w-full overflow-hidden ${className}`}>
      {!code ? (
        <div className="flex items-center justify-center min-h-[50px] rounded-xl border border-dashed border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </div>
      ) : (
        <>
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1 px-0.5">
            Ad
          </div>
          <div
            ref={containerRef}
            className="ad-slot-inner flex justify-center items-center min-h-[50px]"
          />
        </>
      )}
    </div>
  );
};

export default AdSlot;
