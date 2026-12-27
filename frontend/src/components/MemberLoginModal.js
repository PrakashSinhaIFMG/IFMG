import { useState } from "react";
import { Icons } from "./Icons";
import { memberAuthAPI, setMemberToken } from "../services/api";

export default function MemberLoginModal({ onClose, onLogin }) {
  const [phone, setPhone]     = useState("");
  const [pass, setPass]       = useState("");
  const [err, setErr]         = useState("");
  const [loading, setLoading] = useState(false);
  const [shakeKey, setShake]  = useState(0);

  const handle = async (e) => {
    e.preventDefault();
    setErr("");
    if (!phone || !pass) {
      setErr("Please fill in both fields.");
      setShake(k => k + 1);
      return;
    }

    setLoading(true);
    try {
      const data = await memberAuthAPI.login(phone, pass);
      setMemberToken(data.token);
      onLogin(data.member);
    } catch (error) {
      setErr(error.message || "Invalid phone number or password.");
      setShake(k => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleOverlay = (e) => { if (e.target === e.currentTarget) onClose(); };

  return (
    <div className="modal-overlay" onClick={handleOverlay}>
      {/* key changes on every error so the shake plays again */}
      <div className={`modal-box${err ? " fx-shake" : ""}`} key={shakeKey}>
        <div className="modal-top">
          <button className="modal-close" onClick={onClose} aria-label="Close">
            {Icons.x}
          </button>
          <div className="modal-icon-wrap">{Icons.lock}</div>
          <div className="modal-title">Member Login</div>
          <div className="modal-sub">Log in to give work, see work and the leaderboard</div>
        </div>

        <div className="modal-body">
          <form onSubmit={handle}>
            <div className="form-row">
              <label className="form-lbl">Phone Number</label>
              <input
                className={`form-inp${err ? " err" : ""}`}
                type="tel"
                inputMode="numeric"
                placeholder="10 digit phone number"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                autoFocus
              />
            </div>
            <div className="form-row">
              <label className="form-lbl">Password</label>
              <input
                className={`form-inp${err ? " err" : ""}`}
                type="password"
                placeholder="Enter password"
                value={pass}
                onChange={e => setPass(e.target.value)}
              />
              {err && (
                <div className="err-msg">
                  {Icons.alertCircle}
                  {err}
                </div>
              )}
            </div>
            <button className="btn-login" type="submit" disabled={loading}>
              {loading
                ? <><span className="spin-icon">{Icons.loader}</span> Signing in…</>
                : <>{Icons.chevronRight} Sign In</>
              }
            </button>
            <p style={{ textAlign: "center", fontSize: 12, opacity: 0.65, margin: "14px 0 0" }}>
              Forgot your password? Ask your group admin to reset it.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}