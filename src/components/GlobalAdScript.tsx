import React, { useEffect } from 'react';

interface GlobalAdScriptProps {
  code?: string;
  enabled?: boolean;
}

export const GlobalAdScript: React.FC<GlobalAdScriptProps> = ({ code, enabled = true }) => {
  useEffect(() => {
    if (!enabled || !code || !code.trim()) return;

    const injectedElements: HTMLElement[] = [];

    try {
      const parser = new DOMParser();
      const parsedDoc = parser.parseFromString(code, 'text/html');
      const nodes = Array.from(parsedDoc.body.childNodes);

      nodes.forEach((node) => {
        if (node.nodeName.toLowerCase() === 'script') {
          const oldScript = node as HTMLScriptElement;
          const newScript = document.createElement('script');

          Array.from(oldScript.attributes).forEach((attr) => {
            newScript.setAttribute(attr.name, attr.value);
          });

          if (oldScript.textContent) {
            newScript.textContent = oldScript.textContent;
          }

          document.body.appendChild(newScript);
          injectedElements.push(newScript);
        }
      });
    } catch (err) {
      console.error('Error injecting global ad script:', err);
    }

    return () => {
      injectedElements.forEach((el) => {
        if (el && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      });
    };
  }, [code, enabled]);

  return null;
};
