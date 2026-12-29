import { useRef, useEffect, useState } from "react";
import { Icons } from "../components/Icons";
import PageLoader from "../components/PageLoader";
import DocViewPage from "./DocViewPage";

function useAnimateIn(deps) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    const items = ref.current.querySelectorAll(".anim");
    items.forEach((el, i) => {
      el.style.animationDelay = `${i * 0.06}s`;
      el.style.animationPlayState = "running";
    });
  }, deps); // eslint-disable-line
  return ref;
}

const DOC_ICONS = {
  id:       Icons.fileText,
  card:     Icons.creditCard,
  shield:   Icons.shield,
  car:      Icons.car,
  fileText: Icons.fileText,
};

function isPdf(doc) {
  return doc?.fileUrl?.toLowerCase().includes(".pdf") ||
         doc?.mimeType === "application/pdf";
}

export default function ProfilePage({ member, city, onBack, onBackCity }) {
  const ref = useAnimateIn([member.id]);
  const [loading, setLoading]   = useState(true);
  const [viewDoc, setViewDoc]   = useState(null);
  const [docs, setDocs]         = useState(member.docs || []);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(t);
  }, [member.id]);

  // Keep docs in sync if member prop changes
  useEffect(() => {
    setDocs(member.docs || []);
  }, [member.docs]);

  const cityName = typeof city === "object" ? city.name : city;

  const INFO_ROWS = [
    { icon: Icons.mapPin, lbl: "City",         val: cityName      },
    { icon: Icons.phone,  lbl: "Phone",         val: member.phone  },
    { icon: Icons.check,  lbl: "Member Since",  val: member.joined },
    ...(member.officeAddress
      ? [{ icon: Icons.building || Icons.mapPin, lbl: "Office Address", val: member.officeAddress }]
      : []),
  ];

  // Build a quick lookup: docType → existing doc
  const docsByType = {};
  docs.forEach(d => { docsByType[d.type] = d; });

  // ── Doc viewer ───────────────────────────────────────────────────────────────
  if (viewDoc) {
    return <DocViewPage doc={viewDoc} onBack={() => setViewDoc(null)} />;
  }

  // ── Profile page ─────────────────────────────────────────────────────────────
  return (
    <>
      {loading && <PageLoader />}

      <div className="page">
        <div className="inner-page" ref={ref}>

          {/* Breadcrumb */}
          <div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap", marginBottom: "1.75rem" }}>
            <button className="back-btn anim" onClick={onBackCity}>
              {Icons.chevronLeft} All Cities
            </button>
            <button className="back-btn anim" onClick={onBack}>
              {Icons.chevronLeft} {cityName} Members
            </button>
          </div>

          <div className="profile-layout">

            {/* ── Sidebar ── */}
            <div className="profile-sidebar">
              <div className="profile-card anim" style={{ animationDelay: ".08s" }}>
                <div className="profile-card-top">

                  {/* Avatar — shows profile pic if uploaded */}
                  <div style={{
                    width:          90,
                    height:         90,
                    borderRadius:   "50%",
                    overflow:       "hidden",
                    margin:         "0 auto 1rem",
                    border:         "3px solid rgba(255,255,255,0.18)",
                    background:     "linear-gradient(135deg,#e8570a,#c44608)",
                    flexShrink:     0,
                    display:        "flex",
                    alignItems:     "center",
                    justifyContent: "center",
                  }}>
                    {/* Show latest profile pic (from docs or member.profilePicUrl) */}
                    {(docsByType["Profile Photo"]?.fileUrl || member.profilePicUrl)
                      ? <img
                          src={docsByType["Profile Photo"]?.fileUrl || member.profilePicUrl}
                          alt={member.name}
                          style={{
                            width:          "100%",
                            height:         "100%",
                            objectFit:      "cover",
                            objectPosition: "center top",
                            display:        "block",
                          }}
                        />
                      : <span style={{
                          fontFamily: "'DM Serif Display',serif",
                          fontSize:   "1.8rem",
                          color:      "#fff",
                          lineHeight: 1,
                        }}>
                          {member.initials}
                        </span>
                    }
                  </div>

                  <div className="p-name">{member.name}</div>
                  <div className="p-status-dot">Active Member</div>
                </div>

                <div className="p-info-list">
                  {INFO_ROWS.map(({ icon, lbl, val }) => (
                    <div className="p-info-row" key={lbl}>
                      <span className="p-info-lbl">{icon} {lbl}</span>
                      <span className="p-info-val">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Right column ── */}
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", flex: 1, minWidth: 0 }}>

              {/* ── Documents viewer panel (admin only) ── */}
              {!member.docsHidden && (
              <div className="docs-panel anim" style={{ animationDelay: ".14s" }}>
                <div className="docs-panel-hdr">
                  <span className="docs-panel-title">{Icons.fileText} Documents</span>
                  <span className="docs-verified-count">
                    {docs.length} doc{docs.length !== 1 ? "s" : ""}
                  </span>
                </div>

                {docs.length === 0 && (
                  <div style={{
                    padding: "3rem", textAlign: "center",
                    color: "var(--g400)", fontSize: ".88rem",
                  }}>
                    No documents uploaded yet.
                  </div>
                )}

                {docs.map((doc, i) => (
                  <div
                    className="doc-row anim"
                    key={doc.id}
                    style={{ animationDelay: `${0.2 + i * 0.07}s` }}
                  >
                    {/* Thumbnail */}
                    <div style={{
                      width:          44,
                      height:         44,
                      minWidth:       44,
                      borderRadius:   8,
                      overflow:       "hidden",
                      flexShrink:     0,
                      background:     "var(--orange-bg)",
                      border:         "1px solid rgba(232,87,10,0.15)",
                      display:        "flex",
                      alignItems:     "center",
                      justifyContent: "center",
                    }}>
                      {doc.fileUrl && !isPdf(doc)
                        ? <img
                            src={doc.fileUrl}
                            alt={doc.type}
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                          />
                        : <span style={{ color: "var(--orange)", display: "flex", alignItems: "center" }}>
                            {DOC_ICONS[doc.icon] || Icons.fileText}
                          </span>
                      }
                    </div>

                    <div className="doc-meta">
                      <div className="doc-title">{doc.type}</div>
                      <div className="doc-date">Uploaded {doc.date}</div>
                    </div>

                    <div className="doc-btns">
                      <button
                        className="btn-d btn-d-view"
                        disabled={!doc.fileUrl}
                        onClick={() => setViewDoc(doc)}
                      >
                        {Icons.eye}&nbsp;View
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              )}

            </div>
          </div>
        </div>

        <footer className="footer">
          &copy; 2026 <strong>India's First Movers Group</strong>
        </footer>
      </div>
    </>
  );
}