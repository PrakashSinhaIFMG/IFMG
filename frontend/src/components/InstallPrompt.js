import { useEffect, useState } from "react";

const KEY      = "ifmg_install_dismissed";
const HIDE_MS  = 3 * 24 * 60 * 60 * 1000; // after "Not now", wait 3 days

const isInstalled = () =>
  (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
  window.navigator.standalone === true;

// iPhone / iPad Safari cannot show an install button — it needs "Add to Home Screen"
const isIOS = () =>
  /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;

const recentlyDismissed = () => {
  try {
    const t = Number(localStorage.getItem(KEY) || 0);
    return t && Date.now() - t < HIDE_MS;
  } catch (e) { return false; }
};

// Pops up a small "Install app" card when the site is opened in a browser.
export default function InstallPrompt() {
  const [show, setShow]   = useState(false);
  const [ios, setIos]     = useState(false);
  const [ready, setReady] = useState(!!window.__ifmgInstallEvent);

  useEffect(() => {
    if (isInstalled()) return undefined;

    const onReady     = () => setReady(true);
    const onInstalled = () => setShow(false);
    window.addEventListener("ifmg-install-ready", onReady);
    window.addEventListener("ifmg-installed", onInstalled);

    // Wait a moment so the splash screen and login screen appear first
    const timer = setTimeout(() => {
      if (recentlyDismissed() || isInstalled()) return;
      if (window.__ifmgInstallEvent) { setReady(true); setShow(true); }
      else if (isIOS())              { setIos(true);   setShow(true); }
    }, 3200);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("ifmg-install-ready", onReady);
      window.removeEventListener("ifmg-installed", onInstalled);
    };
  }, []);

  // The browser event can arrive a little later than the timer
  useEffect(() => {
    if (ready && !isInstalled() && !recentlyDismissed()) {
      const t = setTimeout(() => setShow(true), 3200);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [ready]);

  const dismiss = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* ignore */ }
    setShow(false);
  };

  const install = async () => {
    const ev = window.__ifmgInstallEvent;
    if (!ev) return;
    ev.prompt();
    try {
      const choice = await ev.userChoice;
      if (choice && choice.outcome !== "accepted") dismiss();
    } catch (e) { /* ignore */ }
    window.__ifmgInstallEvent = null;
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="ip-card" role="dialog" aria-label="Install IFMG app">
      <img className="ip-logo" src="/logo192.png" alt="" />
      <div className="ip-txt">
        <div className="ip-title">Install IFMG App</div>
        {ios ? (
          <div className="ip-sub">
            Tap the <b>Share</b> button <span aria-hidden="true">⬆️</span>, then choose
            <b> “Add to Home Screen”</b>.
          </div>
        ) : (
          <div className="ip-sub">Faster, full screen, and alerts — like a real app.</div>
        )}
      </div>
      <div className="ip-btns">
        {!ios && <button className="ip-install" onClick={install}>Install</button>}
        <button className="ip-later" onClick={dismiss}>{ios ? "Got it" : "Not now"}</button>
      </div>
    </div>
  );
}