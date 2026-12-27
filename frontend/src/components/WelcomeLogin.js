import { useState } from "react";
import { memberAuthAPI, setMemberToken } from "../services/api";

// Full-screen login shown first when the installed app opens.
// A visitor can also tap "Continue as guest" to just look around.
export default function WelcomeLogin({ onLogin, onGuest, onAdmin, onJoin }) {
  const [phone, setPhone]     = useState("");
  const [pass, setPass]       = useState("");
  const [showPass, setShow]   = useState(false);
  const [err, setErr]         = useState("");
  const [loading, setLoading] = useState(false);
  const [shakeKey, setShake]  = useState(0);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!phone || !pass) {
      setErr("Enter your phone number and password.");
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

  return (
    <div className="wl-screen">
      <div className="wl-blob wl-b1" />
      <div className="wl-blob wl-b2" />

      <div className={`wl-card${err ? " fx-shake" : ""}`} key={shakeKey}>
        <img className="wl-logo" src="/logo512.png" alt="IFMG" />
        <h1 className="wl-title">India's First <span>Movers Group</span></h1>
        <p className="wl-sub">Member Login</p>

        <form onSubmit={submit}>
          <label className="wl-label">Phone Number</label>
          <input
            className="wl-input"
            type="tel"
            inputMode="numeric"
            placeholder="10 digit phone number"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            autoComplete="username"
          />

          <label className="wl-label">Password</label>
          <div className="wl-pass">
            <input
              className="wl-input"
              type={showPass ? "text" : "password"}
              placeholder="Enter password"
              value={pass}
              onChange={e => setPass(e.target.value)}
              autoComplete="current-password"
            />
            <button
              type="button"
              className="wl-eye"
              onClick={() => setShow(v => !v)}
              aria-label={showPass ? "Hide password" : "Show password"}
            >
              {showPass ? "🙈" : "👁"}
            </button>
          </div>

          {err && <div className="wl-err">{err}</div>}

          <button className="wl-btn" type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>

        {onJoin && (
          <button className="wl-join" onClick={onJoin}>
            ✨ New here? Join the group
          </button>
        )}
        <button className="wl-guest" onClick={onGuest}>
          Continue as guest →
        </button>
        {onAdmin && (
          <button className="wl-admin" onClick={onAdmin}>
            🔐 Admin Login
          </button>
        )}
        <p className="wl-hint">Forgot your password? Ask your group admin to reset it.</p>
      </div>
    </div>
  );
}