import { useEffect, useState } from "react";
import { jobsAPI } from "../services/api";
import CountUp from "../components/CountUp";

// PUBLIC screen: no login needed. If a member is logged in, we highlight them.

const MEDALS = ["🥇", "🥈", "🥉"];

const initials = (name = "") =>
  name.split(" ").filter(Boolean).map(w => w[0]).join("").toUpperCase().slice(0, 2);

export default function LeaderboardPage({ member }) {
  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr]         = useState("");

  useEffect(() => {
    jobsAPI.leaderboard()
      .then(d => setRows(d.leaderboard))
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const top  = rows.slice(0, 3);
  const rest = rows.slice(3);
  // Podium order on screen: 2nd, 1st, 3rd
  const podiumOrder = [1, 0, 2].filter(i => top[i]);

  const myIndex = member
    ? rows.findIndex(r => String(r.memberId) === String(member.id))
    : -1;

  return (
    <div className="page mb-page">
      <div className="mb-wrap">
        <h2 className="mb-title">🏆 Leaderboard</h2>
        <p className="mb-sub">Members who gave the most work to others</p>

        {err && <div className="mb-err">{err}</div>}

        {loading && (
          <div className="mb-empty">
            <div className="mb-empty-icon">⏳</div>
            <p>Loading leaderboard…</p>
          </div>
        )}

        {!loading && !err && rows.length === 0 && (
          <div className="mb-empty">
            <div className="mb-empty-icon">🏁</div>
            <p>No work given yet. Be the first to give work and take the crown!</p>
          </div>
        )}

        {!loading && rows.length > 0 && (
          <div className="mb-rank-banner">
            {!member && <>Log in as a member to give work and climb the board 🚀</>}
            {member && myIndex >= 0 && <>You are at rank <b>#{myIndex + 1}</b> 🎉</>}
            {member && myIndex < 0 && <>Give work to a member to get on the board 🚀</>}
          </div>
        )}

        {podiumOrder.length > 0 && (
          <div className="mb-podium">
            {podiumOrder.map(i => {
              const r = top[i];
              return (
                <div
                  key={r.memberId}
                  className={`mb-pod mb-pod-${i + 1}`}
                  style={{ "--d": `${(2 - i) * 0.2}s` }}
                >
                  <div className="mb-pod-medal">{MEDALS[i]}</div>
                  <div className="mb-pod-avatar">{initials(r.name)}</div>
                  <div className="mb-pod-name">{r.name}</div>
                  <div className="mb-pod-stat">
                    <CountUp value={r.jobsGiven} /> work · <CountUp value={r.totalAmount} prefix="₹" />
                  </div>
                  <div className="mb-pod-bar" />
                </div>
              );
            })}
          </div>
        )}

        {rest.map((r, i) => (
          <div
            key={r.memberId}
            className={`mb-lb-row${
              member && String(r.memberId) === String(member.id) ? " me" : ""
            }`}
            style={{ animationDelay: `${0.5 + i * 0.06}s` }}
          >
            <span className="mb-lb-rank">#{i + 4}</span>
            <span className="mb-lb-name">{r.name}</span>
            <span className="mb-lb-stat">
              <b>{r.jobsGiven} work</b>
              ₹{Number(r.totalAmount).toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}