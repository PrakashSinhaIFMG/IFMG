import { useEffect, useState, useCallback } from "react";
import { jobsAPI } from "../services/api";
import CountUp from "../components/CountUp";
import { timeAgo, dayLabel } from "../utils/time";

// PUBLIC screen: everyone can see all work given between members.

const FILTERS = [
  { id: "all",       label: "All"       },
  { id: "assigned",  label: "Assigned"  },
  { id: "accepted",  label: "Accepted"  },
  { id: "completed", label: "Completed" },
  { id: "unpaid",    label: "Unpaid"    },
  { id: "paid",      label: "Paid"      },
  { id: "cancelled", label: "Cancelled" },
];

const ICON = { assigned: "📝", accepted: "🔧", completed: "✅", cancelled: "⛔" };

export default function ActivityPage() {
  const [jobs, setJobs]       = useState([]);
  const [filter, setFilter]   = useState("all");
  const [search, setSearch]   = useState("");
  const [loading, setLoading] = useState(true);
  const [spin, setSpin]       = useState(false);
  const [err, setErr]         = useState("");

  const load = useCallback(async () => {
    setSpin(true);
    setErr("");
    try {
      const data = await jobsAPI.feed();
      setJobs(data.jobs);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
      setSpin(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const q = search.trim().toLowerCase();

  const shown = jobs.filter((j) => {
    if (filter === "paid" || filter === "unpaid") {
      if (j.status === "cancelled" || j.paymentStatus !== filter) return false;
    } else if (filter !== "all" && j.status !== filter) {
      return false;
    }
    if (!q) return true;
    return (
      j.title?.toLowerCase().includes(q) ||
      j.givenBy?.name?.toLowerCase().includes(q) ||
      j.assignedTo?.name?.toLowerCase().includes(q)
    );
  });

  // Tiles at the top
  const live      = jobs.filter(j => j.status !== "cancelled");
  const totalAmt  = live.reduce((s, j) => s + Number(j.amount), 0);
  const unpaidAmt = live
    .filter(j => j.status === "completed" && j.paymentStatus === "unpaid")
    .reduce((s, j) => s + Number(j.amount), 0);

  let lastDay = "";

  return (
    <div className="page mb-page">
      <div className="mb-wrap">
        <div className="mb-head">
          <div>
            <div className="mb-hello">Open to everyone</div>
            <h2 className="mb-title">🤝 Group Work</h2>
          </div>
          <button className="mb-btn" onClick={load} disabled={spin}>
            <span className={spin ? "mb-spin" : ""}>↻</span> Refresh
          </button>
        </div>
        <p className="mb-sub">All work given by members to other members in our group.</p>

        <div className="mb-stats">
          <div className="mb-stat">
            <div className="mb-stat-num"><CountUp value={live.length} /></div>
            <div className="mb-stat-lbl">Work Given</div>
          </div>
          <div className="mb-stat">
            <div className="mb-stat-num"><CountUp value={totalAmt} prefix="₹" /></div>
            <div className="mb-stat-lbl">Total Value</div>
          </div>
          <div className="mb-stat">
            <div className="mb-stat-num"><CountUp value={unpaidAmt} prefix="₹" /></div>
            <div className="mb-stat-lbl">Payment Due</div>
          </div>
        </div>

        <input
          className="mb-input mb-search"
          type="search"
          placeholder="🔍 Search member or work…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <div className="mb-filters">
          {FILTERS.map(f => (
            <button
              key={f.id}
              className={`mb-chip${filter === f.id ? " active" : ""}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {err && <div className="mb-err">{err}</div>}

        {loading && (
          <div className="mb-empty">
            <div className="mb-empty-icon">⏳</div>
            <p>Loading group work…</p>
          </div>
        )}

        {!loading && !err && shown.length === 0 && (
          <div className="mb-empty">
            <div className="mb-empty-icon">📭</div>
            <p>No work found.</p>
          </div>
        )}

        {shown.map((j, idx) => {
          const label = dayLabel(j.createdAt);
          const showDay = label !== lastDay;
          lastDay = label;

          return (
            <div key={j._id}>
              {showDay && <div className="mb-day">{label}</div>}

              <div
                className={`mb-card mb-st-${j.status}`}
                style={{ animationDelay: `${Math.min(idx, 10) * 50}ms` }}
              >
                <div className="mb-card-top">
                  <div className="mb-card-name">{ICON[j.status]} {j.title}</div>
                  <div className="mb-card-amt">₹{Number(j.amount).toLocaleString("en-IN")}</div>
                </div>

                {j.description && <div className="mb-card-desc">{j.description}</div>}

                <div className="mb-people">
                  <div className="mb-person">
                    <small>Given by</small>
                    <b>{j.givenBy?.name || "—"}</b>
                    {j.givenBy?.city && <span>{j.givenBy.city}</span>}
                  </div>
                  <div className="mb-arrow big">➜</div>
                  <div className="mb-person">
                    <small>Given to</small>
                    <b>{j.assignedTo?.name || "—"}</b>
                    {j.assignedTo?.city && <span>{j.assignedTo.city}</span>}
                  </div>
                </div>

                <div className="mb-tags">
                  <span className={`mb-tag t-${j.status}`}>{j.status}</span>
                  {j.status !== "cancelled" && (
                    <span className={`mb-tag t-${j.paymentStatus}`}>{j.paymentStatus}</span>
                  )}
                  <span className="mb-time">{timeAgo(j.createdAt)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}