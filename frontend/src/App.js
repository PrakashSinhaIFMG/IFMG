import { useState, useEffect, useRef, useCallback } from "react";
import Navbar             from "./components/Navbar";
import BottomNav          from "./components/BottomNav";
import AdminLoginModal    from "./components/AdminLoginModal";
import MemberLoginModal   from "./components/MemberLoginModal";
import AdminDashboard     from "./components/AdminDashboard";
import CitiesPage         from "./pages/CitiesPage";
import MembersPage        from "./pages/MembersPage";
import ProfilePage        from "./pages/ProfilePage";
import JoinPage           from "./pages/JoinPage";
import MemberProfilePage  from "./pages/MemberProfilePage";
import InstallPrompt      from "./components/InstallPrompt";
import { syncPush, unsubscribePush } from "./utils/push";
import JobsPage           from "./pages/JobsPage";
import ActivityPage       from "./pages/ActivityPage";
import LeaderboardPage    from "./pages/LeaderboardPage";
import NotificationsPage  from "./pages/NotificationsPage";
import WelcomeLogin       from "./components/WelcomeLogin";
import {
  authAPI, getToken, clearToken,
  memberAuthAPI, getMemberToken, clearMemberToken,
  notificationsAPI, applicationsAPI,
} from "./services/api";

// Phone-first animations + polish (sits on top of main.css)
import "./styles/fancy.css";

const POLL_MS = 30000; // check for new alerts every 30 seconds

// True when the site is opened as the installed phone app (PWA).
// Add ?app=1 to the address to test this on a computer.
function detectAppMode() {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true ||
      new URLSearchParams(window.location.search).get("app") === "1"
    );
  } catch (e) {
    return false;
  }
}

const readGuest = () => {
  try { return sessionStorage.getItem("ifmg_guest") === "1"; } catch (e) { return false; }
};

// Show a phone / desktop notification (only if the person allowed it)
function systemNotify(message) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const opts = {
      body:  message,
      icon:  "/logo192.png",
      badge: "/logo192.png",
      tag:   "ifmg-work",
    };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification("IFMG Work Board", opts))
        .catch(() => new Notification("IFMG Work Board", opts));
    } else {
      new Notification("IFMG Work Board", opts);
    }
  } catch (e) { /* ignore */ }
}

export default function App() {
  // page: "cities" | "members" | "profile" | "admin" | "join"
  //       | "jobs" | "activity" | "leaderboard" | "alerts"
  const [page,       setPage]      = useState("cities");
  const [showLogin,  setShowLogin] = useState(false);
  const [isAdmin,    setIsAdmin]   = useState(false);
  const [adminTab,   setAdminTab]  = useState("overview");

  // Member (logged-in member who can give / take work)
  const [member,           setLoggedMember]    = useState(null);
  const [showMemberLogin,  setShowMemberLogin] = useState(false);
  const [pendingPage,      setPendingPage]     = useState(null);

  // Alerts
  const [unread,     setUnread]     = useState(0);
  const [alertToast, setAlertToast] = useState("");
  const [pendingApps, setPendingApps] = useState(0);
  const lastNotifId = useRef(null);
  const firstPoll   = useRef(true);
  const toastTimer  = useRef(null);

  const [selectedCity,   setCity]   = useState(null);
  const [selectedMember, setMember] = useState(null);

  // Installed-app login screen
  const [isAppMode]               = useState(detectAppMode);
  const [guest, setGuest]         = useState(readGuest);
  const [authReady, setAuthReady] = useState(false);

  // ── Restore admin + member sessions from stored JWTs ───────────────────────
  useEffect(() => {
    const checks = [];

    if (getToken()) {
      checks.push(
        authAPI.me()
          .then(() => { setIsAdmin(true); setPage("admin"); })
          .catch(() => { clearToken(); })
      );
    }
    if (getMemberToken()) {
      checks.push(
        memberAuthAPI.me()
          .then((d) => setLoggedMember(d.member))
          .catch(() => { clearMemberToken(); })
      );
    }

    Promise.all(checks).finally(() => setAuthReady(true));
  }, []);

  // ── Check for new alerts while a member is logged in ───────────────────────
  useEffect(() => {
    if (!member) {
      setUnread(0);
      lastNotifId.current = null;
      firstPoll.current = true;
      return;
    }

    let stopped = false;

    const poll = async () => {
      try {
        const d = await notificationsAPI.summary();
        if (stopped) return;
        setUnread(d.count);

        const latest = d.latest;
        if (latest && latest.id !== lastNotifId.current) {
          // A brand new alert arrived (not the very first check after opening)
          if (!firstPoll.current && !latest.read) {
            setAlertToast(latest.message);
            clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setAlertToast(""), 6000);
            systemNotify(latest.message);
          }
          lastNotifId.current = latest.id;
        }
        firstPoll.current = false;
      } catch (e) { /* offline or logged out — ignore */ }
    };

    poll();
    const timer = setInterval(poll, POLL_MS);
    const onVisible = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [member]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const handleUnreadChange = useCallback((n) => setUnread(n), []);

  // ── Admin auth handlers ────────────────────────────────────────────────────
  function handleLogin() {
    setIsAdmin(true);
    setShowLogin(false);
    setPage("admin");
    setAdminTab("overview");
  }

  // Member: keep this phone registered for notification-bar alerts
  useEffect(() => {
    if (member) syncPush();
  }, [member]);

  // Admin: count of join applications waiting for approval (shown as a badge)
  useEffect(() => {
    if (!isAdmin) { setPendingApps(0); return undefined; }
    let stop = false;
    const check = async () => {
      try {
        const d = await applicationsAPI.pending();
        if (!stop) setPendingApps(d.count || 0);
      } catch (e) { /* ignore */ }
    };
    check();
    const t = setInterval(check, 60000);
    return () => { stop = true; clearInterval(t); };
  }, [isAdmin, adminTab]);

  function handleLogout() {
    clearToken();
    setIsAdmin(false);
    setPage("cities");
  }

  // ── Member auth handlers ───────────────────────────────────────────────────
  function handleMemberLogin(m) {
    setLoggedMember(m);
    setShowMemberLogin(false);
    setPage(pendingPage || "jobs");
    setPendingPage(null);
  }

  function handleMemberLogout() {
    unsubscribePush();            // stop this phone getting my alerts (reads the token first)
    clearMemberToken();
    setLoggedMember(null);
    setAlertToast("");
    if (page === "jobs" || page === "alerts" || page === "myprofile") setPage("cities");
    // In the installed app, logging out brings the login screen back
    try { sessionStorage.removeItem("ifmg_guest"); } catch (e) { /* ignore */ }
    setGuest(false);
  }

  function handleGuest() {
    try { sessionStorage.setItem("ifmg_guest", "1"); } catch (e) { /* ignore */ }
    setGuest(true);
  }

  function openMemberLogin() {
    setPendingPage(null);
    setShowMemberLogin(true);
  }

  // Go to a members-only page (Work Board, Alerts); ask for login first if needed
  function goMemberPage(target) {
    if (member) {
      setPage(target);
    } else {
      setPendingPage(target);
      setShowMemberLogin(true);
    }
  }

  // ── Navigation helpers ─────────────────────────────────────────────────────
  const goHome          = () => { setPage("cities"); setCity(null); setMember(null); };
  const goBackToCity    = () => { setPage("cities"); setCity(null); setMember(null); };
  const goBackToMembers = () => { setPage("members"); setMember(null); };

  const handleSelectCity = (city) => {
    setCity(city);
    setPage("members");
  };

  const handleSelectMember = (m) => {
    setMember(m);
    setPage("profile");
  };

  // ── Bottom nav ─────────────────────────────────────────────────────────────
  const handleBnNavigate = (id) => {
    if (id === "admin")         { setShowLogin(true); return; }
    if (id === "member-login")  { openMemberLogin(); return; }
    if (id === "jobs" || id === "alerts" || id === "myprofile") { goMemberPage(id); return; }
    if (id === "cities")        { goHome(); return; }
    setPage(id); // activity, leaderboard
  };

  const openAlertToast = () => {
    setAlertToast("");
    goMemberPage("alerts");
  };

  // Hide navbar on admin and join pages
  const hideNavbar = page === "admin" || page === "join";

  // ── Installed app: show the login screen first ─────────────────────────────
  if (!authReady) return null;

  if (authReady && !member && !isAdmin && !guest) {
    return (
      <>
        <WelcomeLogin
          onLogin={handleMemberLogin}
          onGuest={handleGuest}
          onAdmin={() => setShowLogin(true)}
          onJoin={() => { handleGuest(); setPage("join"); }}
        />
        {showLogin && (
          <AdminLoginModal
            onClose={() => setShowLogin(false)}
            onLogin={handleLogin}
          />
        )}
        <InstallPrompt />
      </>
    );
  }

  return (
    <>
      {!hideNavbar && (
        <Navbar
          page={page}
          goHome={goHome}
          onAdminClick={() => setShowLogin(true)}
          member={member}
          unread={unread}
          onMemberLoginClick={openMemberLogin}
          onMemberLogout={handleMemberLogout}
          onGoJobs={() => goMemberPage("jobs")}
          onGoActivity={() => setPage("activity")}
          onGoLeaderboard={() => setPage("leaderboard")}
          onGoAlerts={() => goMemberPage("alerts")}
          onGoProfile={() => goMemberPage("myprofile")}
        />
      )}

      {showLogin && (
        <AdminLoginModal
          onClose={() => setShowLogin(false)}
          onLogin={handleLogin}
        />
      )}

      {showMemberLogin && (
        <MemberLoginModal
          onClose={() => { setShowMemberLogin(false); setPendingPage(null); }}
          onLogin={handleMemberLogin}
        />
      )}

      {alertToast && (
        <button className="fx-alert" key={alertToast} onClick={openAlertToast}>
          <span className="fx-alert-icon">🔔</span>
          <span className="fx-alert-text">{alertToast}</span>
        </button>
      )}

      {page === "cities" && (
        <CitiesPage
          onSelectCity={handleSelectCity}
          onJoin={() => setPage("join")}
        />
      )}

      {page === "join" && (
        <JoinPage onBack={() => setPage("cities")} />
      )}

      {page === "members" && selectedCity && (
        <MembersPage
          city={selectedCity}
          onBack={goBackToCity}
          onSelectMember={handleSelectMember}
        />
      )}

      {page === "profile" && selectedMember && selectedCity && (
        <ProfilePage
          member={selectedMember}
          city={selectedCity}
          onBack={goBackToMembers}
          onBackCity={goBackToCity}
          onMemberUpdate={(updated) => setMember(updated)}
        />
      )}

      {page === "jobs" && member && (
        <JobsPage member={member} />
      )}

      {page === "activity" && <ActivityPage />}

      {page === "leaderboard" && <LeaderboardPage member={member} />}

      {page === "myprofile" && member && (
        <MemberProfilePage
          member={member}
          onLogout={handleMemberLogout}
          onOpenAlerts={() => setPage("alerts")}
        />
      )}

      {page === "alerts" && member && (
        <NotificationsPage
          member={member}
          onUnreadChange={handleUnreadChange}
          onOpenWork={() => setPage("jobs")}
          onLogout={handleMemberLogout}
        />
      )}

      {page === "admin" && isAdmin && (
        <AdminDashboard
          activeTab={adminTab}
          onTabChange={setAdminTab}
          onLogout={handleLogout}
        />
      )}

      <InstallPrompt />

      <BottomNav
        page={page}
        adminTab={adminTab}
        member={member}
        unread={unread}
        pendingApps={pendingApps}
        onNavigate={handleBnNavigate}
        onAdminTab={setAdminTab}
        onAdminLogout={handleLogout}
      />
    </>
  );
}