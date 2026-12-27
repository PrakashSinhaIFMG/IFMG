import { useEffect, useState, useCallback } from "react";
import { notificationsAPI } from "../services/api";
import { timeAgo } from "../utils/time";
import { enablePush } from "../utils/push";

const ICON = { assigned: "📝", accepted: "🔧", completed: "✅", cancelled: "⛔", paid: "💰", announcement: "📢" };

export default function NotificationsPage({ member, onUnreadChange, onOpenWork, onLogout }) {
  const [items, setItems]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr]         = useState("");
  const [perm, setPerm]       = useState(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );

  const load = useCallback(async () => {
    try {
      const data = await notificationsAPI.list();
      setItems(data.notifications);
      onUnreadChange(data.unread);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => { load(); }, [load]);

  const openItem = async (n) => {
    if (!n.read) {
      setItems(list => list.map(x => (x._id === n._id ? { ...x, read: true } : x)));
      try {
        await notificationsAPI.markRead(n._id);
        const data = await notificationsAPI.summary();
        onUnreadChange(data.count);
      } catch (e) { /* ignore */ }
    }
    // Announcements are just messages — don't jump to the Work Board for them
    if (n.type !== "announcement") onOpenWork();
  };

  const markAll = async () => {
    try {
      await notificationsAPI.markAllRead();
      setItems(list => list.map(x => ({ ...x, read: true })));
      onUnreadChange(0);
    } catch (e) {
      setErr(e.message);
    }
  };

  const enablePhoneAlerts = async () => {
    try {
      const result = await enablePush();   // asks permission + registers this phone
      if (result !== "unsupported") setPerm(result);
    } catch (e) { /* ignore */ }
  };

  const unread = items.filter(n => !n.read).length;

  return (
    <div className="page mb-page">
      <div className="mb-wrap">
        <div className="mb-head">
          <div>
            <div className="mb-hello">Hi {member.name.split(" ")[0]} 👋</div>
            <h2 className="mb-title">🔔 Alerts</h2>
          </div>
          {unread > 0 && (
            <button className="mb-btn" onClick={markAll}>Mark all read</button>
          )}
        </div>

        {perm === "default" && (
          <div className="mb-enable">
            <div>
              <b>Get alerts in your phone's notification bar</b>
              <span>Allow notifications to see new work and announcements, even when the app is closed.</span>
            </div>
            <button className="mb-btn" onClick={enablePhoneAlerts}>Turn on</button>
          </div>
        )}
        {perm === "denied" && (
          <div className="mb-enable off">
            Phone alerts are blocked. Allow notifications for this site in your browser settings to turn them on.
          </div>
        )}

        {err && <div className="mb-err">{err}</div>}

        {loading && (
          <div className="mb-empty">
            <div className="mb-empty-icon">⏳</div>
            <p>Loading alerts…</p>
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className="mb-empty">
            <div className="mb-empty-icon">🔕</div>
            <p>No alerts yet. You'll see a message here when someone gives you work or updates your work.</p>
          </div>
        )}

        {items.map((n, idx) => (
          <button
            key={n._id}
            className={`mb-notif${n.read ? "" : " unread"}`}
            style={{ animationDelay: `${Math.min(idx, 10) * 50}ms` }}
            onClick={() => openItem(n)}
          >
            <span className="mb-notif-icon">{ICON[n.type] || "🔔"}</span>
            <span className="mb-notif-body">
              <span className="mb-notif-msg">{n.message}</span>
              <span className="mb-notif-time">{timeAgo(n.createdAt)}</span>
            </span>
            {!n.read && <span className="mb-dot" />}
          </button>
        ))}

        <button className="mb-btn ghost mb-logout" onClick={onLogout}>
          🚪 Logout
        </button>
      </div>
    </div>
  );
}