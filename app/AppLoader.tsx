'use client';
import {useEffect} from 'react';
export default function AppLoader({scriptSrc='/app.mjs'}:{scriptSrc?:string}) {
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'module'; script.src = scriptSrc;
    document.body.appendChild(script);
    return () => { script.remove(); };
  }, [scriptSrc]);
  return <><a className="skip-link" href="#main">رفتن به محتوای اصلی</a><div id="app"><div className="boot-screen" role="status">در حال آماده‌سازی maseera…</div></div><div id="toasts" aria-live="polite"/><div id="dialog-root"/></>;
}
