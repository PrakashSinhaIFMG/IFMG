import { useState, useEffect } from "react";
import { Icons } from "./Icons";

export default function Navbar({
  page,
  goHome,
  onAdminClick,
  member,
  unread = 0,
  onMemberLoginClick,
  onMemberLogout,
  onGoJobs,
  onGoActivity,
  onGoLeaderboard,
  onGoAlerts,
  onGoProfile,
}) {
  const [sh, setSh]                   = useState(false);
  const [menuOpen, setMenuOpen]       = useState(false);
  const [deferredPrompt, setPrompt]   = useState(null);
  const [installState, setInstall]    = useState("hidden");

  useEffect(() => {
    const isPWA =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (isPWA) return;

    const handler = (e) => {
      e.preventDefault();
      setPrompt(e);
      setInstall("prompt");
    };
    window.addEventListener("beforeinstallprompt", handler);

    const fallback = setTimeout(() => {
      setInstall(prev => prev === "hidden" ? "manual" : prev);
    }, 3000);

    window.addEventListener("appinstalled", () => {
      setInstall("hidden");
      setPrompt(null);
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    const handle = () => setSh(window.scrollY > 8);
    window.addEventListener("scroll", handle);
    return () => window.removeEventListener("scroll", handle);
  }, []);

  useEffect(() => { setMenuOpen(false); }, [page]);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setInstall("hidden");
        setPrompt(null);
      }
    } else {
      alert(
        "To install this app:\n\n" +
        "Android Chrome: Tap the 3-dot menu → \"Add to Home Screen\"\n\n" +
        "iOS Safari: Tap the Share button → \"Add to Home Screen\"\n\n" +
        "Desktop Chrome: Click the install icon (⊕) in the address bar"
      );
    }
  };

  const handleAdminClick = () => {
    setMenuOpen(false);
    onAdminClick();
  };

  const handleMemberClick = () => {
    setMenuOpen(false);
    if (member) onMemberLogout();
    else onMemberLoginClick();
  };

  const showBtn   = installState !== "hidden";
  const firstName = member?.name ? member.name.split(" ")[0] : "";
  const initial   = member?.name ? member.name.trim()[0].toUpperCase() : "";
  const badge     = unread > 9 ? "9+" : unread;

  return (
    <>
      <nav className={`nav${sh ? " sh" : ""}`}>
        <div className="nav-in">
          <button className="logo" onClick={goHome}>
            {/* IFMG logo image instead of truck icon */}
            <img
              src="/logo192.png"
              alt="IFMG"
              style={{
                width:        36,
                height:       36,
                borderRadius: 8,
                objectFit:    "contain",
                flexShrink:   0,
              }}
            />
            <span className="logo-text">India's First<span>Movers Group</span></span>
          </button>

          <div className="nav-right">
            <button
              className={`nav-link${page === "cities" ? " act" : ""}`}
              onClick={goHome}
            >
              {Icons.home} Home
            </button>
            <button
              className={`nav-link${page === "activity" ? " act" : ""}`}
              onClick={onGoActivity}
            >
              Group Work
            </button>
            <button
              className={`nav-link${page === "leaderboard" ? " act" : ""}`}
              onClick={onGoLeaderboard}
            >
              Leaderboard
            </button>
            <button
              className={`nav-link${page === "jobs" ? " act" : ""}`}
              onClick={onGoJobs}
            >
              My Work Board
            </button>
            {member && (
              <button
                className={`nav-link${page === "myprofile" ? " act" : ""}`}
                onClick={onGoProfile}
              >
                My Profile
              </button>
            )}

            {member ? (
              <>
                <button
                  className="nav-bell"
                  onClick={onGoAlerts}
                  aria-label="Alerts"
                  title="Alerts"
                >
                  🔔
                  {unread > 0 && <span className="nav-badge">{badge}</span>}
                </button>
                <span className="nav-me" title={member.name}>{initial}</span>
                <button className="nav-btn-outline" onClick={handleMemberClick}>
                  Logout ({firstName})
                </button>
              </>
            ) : (
              <>
                <button className="nav-btn-outline" onClick={handleMemberClick}>
                  {Icons.lock} Member Login
                </button>
                <button className="nav-btn-outline" onClick={handleAdminClick}>
                  {Icons.lock} Admin Login
                </button>
              </>
            )}

            {showBtn && (
              <button className="install-btn visible" onClick={handleInstall}>
                {Icons.download} Install App
              </button>
            )}
            <a href="tel:9102469999" className="nav-cta">
              {Icons.phone} Call Now
            </a>
          </div>

          <button
            className={`nav-hamburger${menuOpen ? " open" : ""}`}
            onClick={() => setMenuOpen(v => !v)}
            aria-label="Toggle menu"
          >
            <span /><span /><span />
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="mobile-menu open">
          <button
            className={`mobile-menu-link${page === "cities" ? " act" : ""}`}
            onClick={() => { goHome(); setMenuOpen(false); }}
          >
            {Icons.home} Home
          </button>
          <button
            className={`mobile-menu-link${page === "activity" ? " act" : ""}`}
            onClick={() => { setMenuOpen(false); onGoActivity(); }}
          >
            🤝 Group Work
          </button>
          <button
            className={`mobile-menu-link${page === "leaderboard" ? " act" : ""}`}
            onClick={() => { setMenuOpen(false); onGoLeaderboard(); }}
          >
            🏆 Leaderboard
          </button>
          <button
            className={`mobile-menu-link${page === "jobs" ? " act" : ""}`}
            onClick={() => { setMenuOpen(false); onGoJobs(); }}
          >
            💼 My Work Board
          </button>

          {member ? (
            <>
              <button
                className={`mobile-menu-link${page === "myprofile" ? " act" : ""}`}
                onClick={() => { setMenuOpen(false); onGoProfile(); }}
              >
                👤 My Profile
              </button>
              <button
                className={`mobile-menu-link${page === "alerts" ? " act" : ""}`}
                onClick={() => { setMenuOpen(false); onGoAlerts(); }}
              >
                🔔 Alerts{unread > 0 ? ` (${badge})` : ""}
              </button>
              <button className="mobile-menu-link" onClick={handleMemberClick}>
                🚪 Logout ({firstName})
              </button>
            </>
          ) : (
            <>
              <button className="mobile-menu-link" onClick={handleMemberClick}>
                {Icons.lock} Member Login
              </button>
              <button className="mobile-menu-link" onClick={handleAdminClick}>
                {Icons.lock} Admin Login
              </button>
            </>
          )}

          <div className="mobile-divider" />
          {showBtn && (
            <button className="mobile-install-btn" onClick={handleInstall}>
              {Icons.download} Install App
            </button>
          )}
          <a href="tel:9102469999" className="mobile-cta">
            {Icons.phone} Call Now
          </a>
        </div>
      )}
    </>
  );
}