import { useEffect, useState, useCallback, useRef } from "react";
import { memberDocsAPI, memberAuthAPI } from "../services/api";

// The 8 documents a member can keep on their profile
const FIELDS = [
  { type: "Profile Photo",     label: "Profile Photo",       accept: "image/*",      required: true,  icon: "🧑" },
  { type: "Aadhar Card Front", label: "Aadhar Card (Front)", accept: "image/*,.pdf", required: true,  icon: "🪪" },
  { type: "Aadhar Card Back",  label: "Aadhar Card (Back)",  accept: "image/*,.pdf", required: true,  icon: "🪪" },
  { type: "PAN Card",          label: "PAN Card",            accept: "image/*,.pdf", required: false, icon: "💳" },
  { type: "GST Certificate",   label: "GST Certificate",     accept: "image/*,.pdf", required: false, icon: "🧾" },
  { type: "MSME Certificate",  label: "MSME Certificate",    accept: "image/*,.pdf", required: false, icon: "🏭" },
  { type: "Electricity Bill",  label: "Electricity Bill",    accept: "image/*,.pdf", required: false, icon: "💡" },
  { type: "Office Photo",      label: "Office Photo",        accept: "image/*",      required: false, icon: "🏢" },
];

const OK_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_MB   = 10;

function DocRow({ field, doc, memberId, onChanged, onToast }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;

    if (!OK_TYPES.includes(file.type)) {
      onToast("Only JPG, PNG or PDF files are allowed.", true);
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      onToast(`File is too big. Maximum is ${MAX_MB} MB.`, true);
      return;
    }
    setBusy(true);
    try {
      await memberDocsAPI.upload(memberId, file, field.type);
      onToast(`${field.label} uploaded ✓`);
      await onChanged();
    } catch (err) {
      onToast(err.message || "Upload failed. Try again.", true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete your ${field.label}?`)) return;
    setBusy(true);
    try {
      await memberDocsAPI.remove(doc.id);
      onToast(`${field.label} deleted`);
      await onChanged();
    } catch (err) {
      onToast(err.message || "Could not delete.", true);
    } finally {
      setBusy(false);
    }
  };

  const statusClass = doc ? `mb-doc-st ${doc.status}` : "";

  return (
    <div className={`mb-doc${doc ? " has" : ""}`}>
      <div className="mb-doc-ic">{doc ? "✅" : field.icon}</div>

      <div className="mb-doc-mid">
        <div className="mb-doc-name">
          {field.label}
          {field.required && !doc && <span className="mb-doc-req">required</span>}
        </div>
        {doc ? (
          <div className="mb-doc-sub">
            <span className={statusClass}>{doc.status}</span> · {doc.date}
            {doc.fileUrl && (
              <> · <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">View</a></>
            )}
          </div>
        ) : (
          <div className="mb-doc-sub">Not uploaded yet</div>
        )}
      </div>

      <div className="mb-doc-act">
        <button className="mb-doc-btn" onClick={() => inputRef.current && inputRef.current.click()} disabled={busy}>
          {busy ? "…" : doc ? "Replace" : "Upload"}
        </button>
        {doc && (
          <button className="mb-doc-del" onClick={remove} disabled={busy} aria-label={`Delete ${field.label}`}>
            🗑
          </button>
        )}
      </div>

      <input ref={inputRef} type="file" accept={field.accept} hidden onChange={pick} />
    </div>
  );
}

// Pop-up to change my own password
function ChangePasswordModal({ onClose, onDone }) {
  const [cur, setCur]       = useState("");
  const [pw1, setPw1]       = useState("");
  const [pw2, setPw2]       = useState("");
  const [show, setShow]     = useState(false);
  const [err, setErr]       = useState("");
  const [busy, setBusy]     = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!cur)            { setErr("Enter your current password."); return; }
    if (pw1.length < 8)  { setErr("New password must be at least 8 characters."); return; }
    if (pw1 !== pw2)     { setErr("The two new passwords do not match."); return; }
    if (pw1 === cur)     { setErr("New password must be different from the current one."); return; }
    setBusy(true);
    try {
      await memberAuthAPI.changePassword(cur, pw1);
      onDone();
    } catch (error) {
      setErr(error.message || "Could not change password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-modal-ov" onClick={onClose}>
      <form className="mb-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="mb-modal-title">🔑 Change Password</div>

        <label className="mb-modal-lbl">Current password</label>
        <input
          className="mb-modal-inp"
          type={show ? "text" : "password"}
          autoComplete="current-password"
          value={cur}
          onChange={(e) => setCur(e.target.value)}
        />

        <label className="mb-modal-lbl">New password (min 8 characters)</label>
        <input
          className="mb-modal-inp"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={pw1}
          onChange={(e) => setPw1(e.target.value)}
        />

        <label className="mb-modal-lbl">Repeat new password</label>
        <input
          className="mb-modal-inp"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={pw2}
          onChange={(e) => setPw2(e.target.value)}
        />

        <label className="mb-modal-show">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords
        </label>

        {err && <div className="mb-err" style={{ marginTop: 10 }}>{err}</div>}

        <div className="mb-modal-btns">
          <button className="mb-btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save Password"}</button>
          <button className="mb-btn ghost" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export default function MemberProfilePage({ member, onLogout, onOpenAlerts }) {
  const [showPw, setShowPw]   = useState(false);
  const [info, setInfo]       = useState(null);
  const [docs, setDocs]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr]         = useState("");
  const [toast, setToast]     = useState(null);
  const [addr, setAddr]         = useState("");
  const [addrBusy, setAddrBusy] = useState(false);

  const showToast = useCallback((text, bad = false) => {
    setToast({ text, bad });
    setTimeout(() => setToast(null), 2800);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await memberDocsAPI.list();
      setInfo(data.member);
      setAddr((data.member && data.member.officeAddress) || "");
      setDocs(data.docs);
      setErr("");
    } catch (e) {
      setErr(e.message || "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function saveAddress() {
    setAddrBusy(true);
    try {
      await memberAuthAPI.updateAddress(addr);
      showToast("Address saved ✓");
    } catch (e) {
      showToast(e.message || "Could not save address.", true);
    } finally {
      setAddrBusy(false);
    }
  }

  const byType = {};
  docs.forEach((d) => { byType[d.type] = d; });
  const done  = FIELDS.filter((f) => byType[f.type]).length;
  const pct   = Math.round((done / FIELDS.length) * 100);
  const name  = (info && info.name) || member.name;
  const phone = (info && info.phone) || member.phone;

  return (
    <div className="page mb-page">
      <div className="mb-wrap">
        <div className="mb-prof">
          {info && info.profilePicUrl ? (
            <img className="mb-prof-pic" src={info.profilePicUrl} alt="" />
          ) : (
            <div className="mb-prof-pic mb-prof-init">{(name || "?").trim().charAt(0).toUpperCase()}</div>
          )}
          <div className="mb-prof-txt">
            <div className="mb-hello">My Profile</div>
            <h2 className="mb-title" style={{ margin: 0 }}>{name}</h2>
            <div className="mb-sub" style={{ margin: "2px 0 0" }}>📞 {phone}</div>
          </div>
        </div>

        <div className="mb-prog">
          <div className="mb-prog-top">
            <span>🏢 My office address</span>
          </div>
          <textarea
            className="mb-input"
            rows={3}
            maxLength={300}
            placeholder="Your office / system address (everyone can see this on your profile)"
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            style={{ width: "100%", resize: "vertical", marginTop: 8, boxSizing: "border-box" }}
          />
          <button className="mb-btn" style={{ marginTop: 8 }} onClick={saveAddress} disabled={addrBusy}>
            {addrBusy ? "Saving…" : "💾 Save address"}
          </button>
          <div className="mb-prog-note">
            👀 This address is public. Other members can see it on your profile page.
          </div>
        </div>

        <div className="mb-prog">
          <div className="mb-prog-top">
            <span>My documents</span>
            <strong>{done} / {FIELDS.length}</strong>
          </div>
          <div className="mb-prog-bar"><div className="mb-prog-fill" style={{ width: `${pct}%` }} /></div>
          <div className="mb-prog-note">
            🔒 Only you can upload or delete your documents. Other members cannot touch them.
          </div>
        </div>

        {err && <div className="mb-err">{err}</div>}
        {loading && <div className="mb-empty"><p>Loading…</p></div>}

        {!loading && !err && info && FIELDS.map((f) => (
          <DocRow
            key={f.type}
            field={f}
            doc={byType[f.type]}
            memberId={info.id}
            onChanged={load}
            onToast={showToast}
          />
        ))}

        <div className="mb-prof-links">
          <button className="mb-btn" onClick={onOpenAlerts}>🔔 My Alerts</button>
          <button className="mb-btn ghost" onClick={() => setShowPw(true)}>🔑 Change Password</button>
          <button className="mb-btn ghost" onClick={onLogout}>🚪 Logout</button>
        </div>
      </div>

      {showPw && (
        <ChangePasswordModal
          onClose={() => setShowPw(false)}
          onDone={() => { setShowPw(false); showToast("Password changed ✓"); }}
        />
      )}

      {toast && <div className={`mb-toast${toast.bad ? " bad" : ""}`}>{toast.text}</div>}
    </div>
  );
}