import React, { useEffect, useRef } from 'react';

interface AdBannerProps {
  code?: string;
  position?: 'header' | 'in-content' | 'download' | 'footer';
  className?: string;
  showLabel?: boolean;
}

export const AdBanner: React.FC<AdBannerProps> = ({
  code,
  position = 'in-content',
  className = '',
  showLabel = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !code || !code.trim()) return;

    // Clear previous ad contents
    container.innerHTML = '';

    try {
      // Parse the HTML code
      const parser = new DOMParser();
      const parsedDoc = parser.parseFromString(code, 'text/html');

      // Append all non-script nodes and re-create script nodes so browser executes them
      const nodes = Array.from(parsedDoc.body.childNodes);

      nodes.forEach((node) => {
        if (node.nodeName.toLowerCase() === 'script') {
          const oldScript = node as HTMLScriptElement;
          const newScript = document.createElement('script');

          // Copy attributes
          Array.from(oldScript.attributes).forEach((attr) => {
            newScript.setAttribute(attr.name, attr.value);
          });

          // Copy inline script content
          if (oldScript.textContent) {
            newScript.textContent = oldScript.textContent;
          }

          container.appendChild(newScript);
        } else {
          // Clone and append non-script HTML elements
          container.appendChild(node.cloneNode(true));
        }
      });
    } catch (err) {
      console.error('Error injecting ad banner:', err);
    }

    return () => {
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [code]);

  if (!code || !code.trim()) {
    return null;
  }

  return (
    <div
      className={`w-full flex flex-col items-center justify-center my-3 transition-opacity duration-200 ${
        position === 'header'
          ? 'py-2 px-1'
          : position === 'download'
          ? 'py-2 my-2'
          : position === 'footer'
          ? 'py-3'
          : 'py-2.5'
      } ${className}`}
    >
      {showLabel && (
        <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500 mb-1 select-none">
          Advertisement
        </span>
      )}
      <div
        ref={containerRef}
        className="w-full flex items-center justify-center overflow-hidden min-h-[50px] max-w-full"
      />
    </div>
  );
};
