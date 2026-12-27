import { useEffect, useState, useCallback, useRef } from "react";
import { jobsAPI, membersAPI } from "../services/api";
import CountUp from "../components/CountUp";

const FILTERS = [
  { id: "all",       label: "All"       },
  { id: "mine",      label: "My Work"   },
  { id: "assigned",  label: "Assigned"  },
  { id: "accepted",  label: "Accepted"  },
  { id: "completed", label: "Completed" },
  { id: "unpaid",    label: "Unpaid"    },
  { id: "paid",      label: "Paid"      },
];

const ICON = { assigned: "📝", accepted: "🔧", completed: "✅", cancelled: "⛔" };

const EMPTY_FORM = { title: "", description: "", assignedTo: "", amount: "" };

export default function JobsPage({ member }) {
  const [jobs, setJobs]         = useState([]);
  const [members, setMembers]   = useState([]);
  const [filter, setFilter]     = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]         = useState(EMPTY_FORM);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [err, setErr]           = useState("");
  const [toast, setToast]       = useState("");
  const toastTimer              = useRef(null);

  const flash = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2400);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const loadJobs = useCallback(async () => {
    try {
      const data = await jobsAPI.list();
      setJobs(data.jobs);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
    membersAPI.getAll()
      .then(d => setMembers(d.members || []))
      .catch(() => {});
  }, [loadJobs]);

  // Run an action, then reload the list
  const act = async (fn, okMsg) => {
    setErr("");
    try {
      await fn();
      await loadJobs();
      if (okMsg) flash(okMsg);
    } catch (e) {
      setErr(e.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!form.title.trim() || !form.assignedTo || form.amount === "") {
      setErr("Please fill title, member and amount.");
      return;
    }
    setSaving(true);
    try {
      await jobsAPI.create({
        title:       form.title.trim(),
        description: form.description.trim(),
        assignedTo:  form.assignedTo,
        amount:      Number(form.amount),
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
      await loadJobs();
      flash("Work assigned ✔");
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  const isMine = (j) =>
    String(j.givenBy?._id) === String(member.id) ||
    String(j.assignedTo?._id) === String(member.id);

  const shown = jobs.filter((j) => {
    if (filter === "all")  return true;
    if (filter === "mine") return isMine(j);
    if (filter === "paid" || filter === "unpaid") {
      return j.status !== "cancelled" && j.paymentStatus === filter;
    }
    return j.status === filter;
  });

  // Numbers for the three tiles at the top
  const live       = jobs.filter(j => j.status !== "cancelled");
  const inProgress = live.filter(j => j.status === "assigned" || j.status === "accepted").length;
  const toPay      = live
    .filter(j => j.status === "completed" && j.paymentStatus === "unpaid")
    .reduce((sum, j) => sum + Number(j.amount), 0);

  const fmtDate = (d) =>
    new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div className="page mb-page">
      <div className="mb-wrap">
        <div className="mb-head">
          <div>
            <div className="mb-hello">Welcome back 👋</div>
            <h2 className="mb-title">{member.name}</h2>
          </div>
          <button className="mb-btn" onClick={() => setShowForm(v => !v)}>
            {showForm ? "✕ Close" : "+ Give Work"}
          </button>
        </div>

        <div className="mb-stats">
          <div className="mb-stat">
            <div className="mb-stat-num"><CountUp value={live.length} /></div>
            <div className="mb-stat-lbl">Total Work</div>
          </div>
          <div className="mb-stat">
            <div className="mb-stat-num"><CountUp value={inProgress} /></div>
            <div className="mb-stat-lbl">In Progress</div>
          </div>
          <div className="mb-stat">
            <div className="mb-stat-num"><CountUp value={toPay} prefix="₹" /></div>
            <div className="mb-stat-lbl">Payment Due</div>
          </div>
        </div>

        {err && <div className="mb-err" key={err}>{err}</div>}

        {showForm && (
          <form className="mb-form" onSubmit={submit}>
            <input
              className="mb-input"
              placeholder="Work title (e.g. Pune pickup, 2 BHK)"
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
            />
            <textarea
              className="mb-input"
              rows={2}
              placeholder="Details (optional)"
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
            />
            <select
              className="mb-input"
              value={form.assignedTo}
              onChange={e => setForm({ ...form, assignedTo: e.target.value })}
            >
              <option value="">Give work to…</option>
              {members
                .filter(m => String(m.id) !== String(member.id))
                .map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name}{m.city?.name ? ` — ${m.city.name}` : ""}
                  </option>
                ))}
            </select>
            <input
              className="mb-input"
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="Payment amount (₹)"
              value={form.amount}
              onChange={e => setForm({ ...form, amount: e.target.value })}
            />
            <button className="mb-btn" type="submit" disabled={saving}>
              {saving ? "Saving…" : "Assign Work"}
            </button>
          </form>
        )}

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

        {loading && (
          <div className="mb-empty">
            <div className="mb-empty-icon">⏳</div>
            <p>Loading work…</p>
          </div>
        )}

        {!loading && shown.length === 0 && (
          <div className="mb-empty">
            <div className="mb-empty-icon">📭</div>
            <p>No work here yet. Tap “+ Give Work” to start.</p>
          </div>
        )}

        {shown.map((j, idx) => {
          const isWorker = String(j.assignedTo?._id) === String(member.id);
          const isGiver  = String(j.givenBy?._id) === String(member.id);

          return (
            <div
              className={`mb-card mb-st-${j.status}`}
              key={j._id}
              style={{ animationDelay: `${Math.min(idx, 10) * 60}ms` }}
            >
              <div className="mb-card-top">
                <div className="mb-card-name">{ICON[j.status]} {j.title}</div>
                <div className="mb-card-amt">₹{Number(j.amount).toLocaleString("en-IN")}</div>
              </div>

              {j.description && <div className="mb-card-desc">{j.description}</div>}

              <div className="mb-card-meta">
                <b>{j.givenBy?.name}</b>
                <span className="mb-arrow">➜</span>
                <b>{j.assignedTo?.name}</b> · {fmtDate(j.createdAt)}
              </div>

              <div className="mb-tags">
                <span className={`mb-tag t-${j.status}`}>{j.status}</span>
                {j.status !== "cancelled" && (
                  <span className={`mb-tag t-${j.paymentStatus}`}>{j.paymentStatus}</span>
                )}
              </div>

              <div className="mb-actions">
                {isWorker && j.status === "assigned" && (
                  <button onClick={() => act(() => jobsAPI.setStatus(j._id, "accepted"), "Work accepted ✔")}>
                    Accept
                  </button>
                )}
                {isWorker && j.status === "accepted" && (
                  <button onClick={() => act(() => jobsAPI.setStatus(j._id, "completed"), "Marked completed ✔")}>
                    Mark Completed
                  </button>
                )}
                {isGiver && j.status === "assigned" && (
                  <button className="ghost" onClick={() => act(() => jobsAPI.setStatus(j._id, "cancelled"), "Work cancelled")}>
                    Cancel
                  </button>
                )}
                {isGiver && j.status === "completed" && j.paymentStatus === "unpaid" && (
                  <button onClick={() => act(() => jobsAPI.markPaid(j._id), "Marked as paid 💰")}>
                    Mark Paid
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {toast && <div className="mb-toast" key={toast}>{toast}</div>}
    </div>
  );
}