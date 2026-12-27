import { useState, useEffect } from "react";
import { Icons } from "./Icons";

// Tabs for visitors (not logged in as a member)
const VISITOR_TABS = [
  { id: "cities",       icon: Icons.home, label: "Home"   },
  { id: "activity",     icon: "🤝",       label: "Group"  },
  { id: "leaderboard",  icon: "🏆",       label: "Board"  },
  { id: "member-login", icon: "👤",       label: "Login"  },
  { id: "admin",        icon: Icons.lock, label: "Admin"  },
];

// Tabs for a logged-in member — no admin option at all
const MEMBER_TABS = [
  { id: "cities",       icon: Icons.home, label: "Home"    },
  { id: "jobs",         icon: "💼",       label: "Work"    },
  { id: "activity",     icon: "🤝",       label: "Group"   },
  { id: "leaderboard",  icon: "🏆",       label: "Board"   },
  { id: "myprofile",    icon: "👤",       label: "Profile" },
];

// ── ADMIN bar: the 4 things used most + a "More" sheet for the rest ──────────
const ADMIN_TABS = [
  { id: "overview",      icon: "📊", label: "Home"     },
  { id: "applications",  icon: "📝", label: "Apps"     },
  { id: "announcements", icon: "📢", label: "Announce" },
  { id: "del-member",    icon: "👥", label: "Members"  },
  { id: "more",          icon: "⋯",  label: "More"     },
];

// Everything else lives in the "More" sheet
const MORE_ITEMS = [
  { id: "add-member", icon: "➕", label: "Add Member"      },
  { id: "upload-doc", icon: "⬆️", label: "Upload Document" },
  { id: "delete-doc", icon: "🗑️", label: "Delete Document" },
  { id: "cities",     icon: "🏙️", label: "Manage Cities"   },
  { id: "settings",   icon: "⚙️", label: "Settings"        },
];
const MORE_IDS = MORE_ITEMS.map((m) => m.id);

// Small tap vibration on phones that support it
const buzz = () => { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* ignore */ } };

// The bar is always rendered; fancy.css shows it on phones (and in the
// installed app) and hides it on big desktop screens.
export default function BottomNav({
  page, adminTab, member, unread = 0, pendingApps = 0,
  onNavigate, onAdminTab, onAdminLogout,
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const isAdminPage = page === "admin";

  // Close the sheet with the Escape key, and whenever we leave the admin page
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setSheetOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);
  useEffect(() => { if (!isAdminPage) setSheetOpen(false); }, [isAdminPage]);

  // ── Admin ───────────────────────────────────────────────────────────────────
  if (isAdminPage) {
    const moreActive = sheetOpen || MORE_IDS.includes(adminTab);
    const activeId   = moreActive ? "more" : adminTab;
    const activeIdx  = Math.max(0, ADMIN_TABS.findIndex((t) => t.id === activeId));

    const tap = (id) => {
      buzz();
      if (id === "more") { setSheetOpen((v) => !v); return; }
      setSheetOpen(false);
      onAdminTab(id);
    };

    return (
      <>
        {sheetOpen && (
          <>
            <div className="bn-sheet-ov" onClick={() => setSheetOpen(false)} />
            <div className="bn-sheet" role="dialog" aria-label="More admin options">
              <div className="bn-sheet-grip" />
              <div className="bn-sheet-title">More</div>
              <div className="bn-sheet-grid">
                {MORE_ITEMS.map((it, i) => (
                  <button
                    key={it.id}
                    className={`bn-sheet-item${adminTab === it.id ? " act" : ""}`}
                    style={{ animationDelay: `${i * 60}ms` }}
                    onClick={() => { buzz(); setSheetOpen(false); onAdminTab(it.id); }}
                  >
                    <span className="bn-sheet-ic">{it.icon}</span>
                    <span>{it.label}</span>
                  </button>
                ))}
              </div>
              <button
                className="bn-sheet-logout"
                style={{ animationDelay: `${MORE_ITEMS.length * 60}ms` }}
                onClick={() => { setSheetOpen(false); onAdminLogout && onAdminLogout(); }}
              >
                🚪 Logout
              </button>
            </div>
          </>
        )}

        <nav
          className="bottom-nav bn-admin"
          style={{ "--bn-n": ADMIN_TABS.length, "--bn-i": activeIdx }}
        >
          <span className="bn-pill" />
          {ADMIN_TABS.map(({ id, icon, label }) => (
            <button
              key={id}
              className={`bn-item${activeId === id ? " act" : ""}`}
              onClick={() => tap(id)}
            >
              <span className={`bn-icon${id === "more" && sheetOpen ? " bn-spin" : ""}`}>
                {icon}
                {id === "applications" && pendingApps > 0 && (
                  <span className="bn-badge bn-pulse">{pendingApps > 9 ? "9+" : pendingApps}</span>
                )}
              </span>
              <span className="bn-label">{label}</span>
            </button>
          ))}
        </nav>
      </>
    );
  }

  // ── Visitors and members ────────────────────────────────────────────────────
  const tabs = member ? MEMBER_TABS : VISITOR_TABS;

  return (
    <nav className="bottom-nav">
      {tabs.map(({ id, icon, label }) => {
        const isActive =
          page === id ||
          (id === "cities" && (page === "members" || page === "profile"));
        return (
          <button
            key={id}
            className={`bn-item${isActive ? " act" : ""}`}
            onClick={() => onNavigate(id)}
          >
            <span className="bn-icon">
              {icon}
              {id === "alerts" && unread > 0 && (
                <span className="bn-badge">{unread > 9 ? "9+" : unread}</span>
              )}
            </span>
            <span className="bn-label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}