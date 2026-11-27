import { useState, useRef, type Ref } from 'react';

export function QuotationFrame({
  html,
  title,
  printFrame,
}: {
  html: string;
  title: string;
  printFrame?: Ref<HTMLIFrameElement>;
}) {
  const [height, setHeight] = useState(1200);
  const observerRef = useRef<ResizeObserver | null>(null);

  return (
    <iframe
      ref={printFrame}
      title={title}
      srcDoc={html}
      sandbox={
        printFrame
          ? 'allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-modals'
          : 'allow-same-origin allow-popups allow-popups-to-escape-sandbox'
      }
      referrerPolicy="no-referrer"
      className="w-full rounded-2xl border-0 bg-transparent transition-all duration-300"
      style={{ height, minHeight: 800 }}
      onLoad={(event) => {
        const iframe = event.currentTarget;
        const doc = iframe.contentDocument;
        const body = doc?.body;
        if (body && doc) {
          const updateHeight = () => {
            const h = Math.max(800, body.scrollHeight + 32);
            setHeight(h);
          };
          updateHeight();

          observerRef.current?.disconnect();
          if (typeof ResizeObserver !== 'undefined') {
            observerRef.current = new ResizeObserver(() => {
              updateHeight();
            });
            observerRef.current.observe(body);
          }

          // Handle in-iframe clicks:
          // 1. Anchor hashes: smoothly scroll the parent window with header offset
          // 2. External links: safely open from the parent window context to prevent sandbox blocking
          const handleAnchorClick = (e: MouseEvent) => {
            const anchor = (e.target as HTMLElement)?.closest('a');
            if (!anchor) return;
            const href = anchor.getAttribute('href');
            if (!href) return;

            // Anchor section hash navigation
            if (href.startsWith('#') && href.length > 1) {
              const targetId = href.slice(1);
              const targetEl = doc.getElementById(targetId);
              if (targetEl) {
                e.preventDefault();
                const iframeRect = iframe.getBoundingClientRect();
                const targetRect = targetEl.getBoundingClientRect();
                const scrollY = window.scrollY || window.pageYOffset;
                const targetOffset = scrollY + iframeRect.top + targetRect.top - 80;
                window.scrollTo({
                  top: Math.max(0, targetOffset),
                  behavior: 'smooth',
                });
              }
              return;
            }

            // External links (e.g. Google Maps, videos, public links)
            if (href.startsWith('http://') || href.startsWith('https://')) {
              e.preventDefault();
              window.open(href, '_blank', 'noopener,noreferrer');
              return;
            }
          };

          doc.removeEventListener('click', handleAnchorClick);
          doc.addEventListener('click', handleAnchorClick);
        }
      }}
    />
  );
}
