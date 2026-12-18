import { useEffect, useMemo, useState } from "react";
import { me as defaultMe, posts as seedPosts, jobs, news, puzzles } from "./data.js";
import { Ic, Avatar, Toasts, toast, useTheme } from "./ui.jsx";
import { Network, Messaging, Alerts, Profile, ApplyModal } from "./Pages.jsx";
import { AuthPage, OnboardingPage, normalizeUserForUi } from "./AuthFlow.jsx";
import {
  fetchCurrentAccount,
  getLanguageName,
  getRoleMeta,
  getRoleWorkspaceConfig,
  logoutAccount,
} from "./auth.js";

const MARQUEE_ITEMS = [
  "22 Indian Languages",
  "Verified Trades",
  "Direct to Site",
  "Transparent Wages",
  "Bayesian Matching",
  "Zero Middlemen",
];

const JOURNEY = {
  Discover: [
    ["01", "Signal over noise", "Every listing is vetted for real budgets and active hiring managers."],
    ["02", "Salary upfront", "Compare compensation ranges before you spend time applying."],
    ["03", "Local network", "See which connections already work on the team."],
    ["04", "Saved shortlist", "Bookmark roles and revisit them in one calm view."],
  ],
  Prepare: [
    ["01", "Profile polish", "Highlight shipped work instead of keyword-stuffed resumes."],
    ["02", "Portfolio notes", "Get structured feedback from senior engineers and designers."],
    ["03", "Role briefs", "Understand team size, stack, and interview rounds upfront."],
    ["04", "Mock loops", "Practice system design and frontend rounds with peers."],
  ],
  Apply: [
    ["01", "One-click apply", "Send your profile and resume in under 30 seconds."],
    ["02", "Direct to team", "Applications land with the hiring lead, not a black-hole ATS."],
    ["03", "Status clarity", "Clear updates at every stage—no ghosting."],
    ["04", "Offer support", "Benchmark equity and base pay before you sign."],
  ],
};

const FAQS = [
  ["How does Sketu verify job listings?", "Every employer and site contractor is verified before posting, and every role lists clear monthly pay, shift type, and location upfront."],
  ["How does Sketu's Bayesian matching work?", "Yes. Browsing roles, networking, messaging, and applying are completely free. Sketu Enterprise adds private recruiter introductions and portfolio reviews."],
  ["Are workers charged any commission?", "Never. Sketu is 100% free for workers. All wages are paid directly from the hiring company or EPC contractor."],
  ["How do referrals work?", "When you connect with someone at a company, you can message them directly or request a referral right from your thread."],
];

function Marquee() {
  const items = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {items.map((label, i) => (
          <span key={i}>
            {label} <b>✦</b>
          </span>
        ))}
      </div>
    </div>
  );
}

function Stamp() {
  return (
    <svg className="stamp" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <path id="circlePath" d="M 50,50 m -36,0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0" />
      </defs>
      <text fill="currentColor" fontSize="9.5" letterSpacing="2.4" fontWeight="600">
        <textPath href="#circlePath">SKETU WORKFORCE ✳ 22 LANGUAGES ✳ </textPath>
      </text>
      <circle cx="50" cy="50" r="4" fill="currentColor" />
    </svg>
  );
}

/* ---------------- LOGGED-IN APP ---------------- */

function LandingPage({ onAuth, dark, setDark }) {
  const [journeyTab, setJourneyTab] = useState("Discover");
  const [faqOpen, setFaqOpen] = useState(0);

  return (
    <>
      <header className="nav">
        <div className="nav-in">
          <div className="logo" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            Sketu<i className="logo-dot" />
          </div>
          <nav className="pub-nav-links">
            <a href="#stages">How it works</a>
            <a href="#membership">Membership</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="pub-actions" style={{ marginLeft: "auto" }}>
            <button
              className="icon-pill"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setDark(!dark)}
            >
              <Ic n={dark ? "sun" : "moon"} s={16} />
            </button>
            <button className="btn-o" onClick={() => onAuth("login")}>Log in</button>
            <button className="btn" onClick={() => onAuth("signup")}>Get started</button>
          </div>
        </div>
      </header>

      <div className="wrap">
        <section className="land-hero">
          <div>
            <p className="eyebrow">Aetheria Technologies · Industrial Workforce</p>
            <h1>Verified trades. Direct to site. Zero middlemen.</h1>
            <p className="sub">
              Direct industrial hiring across 22 Indian languages. Verified trades, transparent wages, and fast onboarding—without middlemen.
            </p>
            <div className="hero-cta">
              <button className="btn" onClick={() => onAuth("signup")}>Create free account</button>
              <button className="btn-o" onClick={() => onAuth("login")}>Sign in</button>
            </div>
          </div>

          <div className="preview-card">
            <div className="preview-pill"><i /> Active opening · Direct to team</div>
            <h3 style={{ fontFamily: "var(--serif)", fontSize: 24, fontWeight: 500 }}>CNC Machine Operator</h3>
            <p className="muted sm" style={{ marginTop: 4 }}>Deccan Precision · Hyderabad (On-site) · ₹24k–32k / mo</p>
            <div className="chips">
              <span>CNC Turning</span><span>Fanuc</span><span>KYC Verified</span>
            </div>
            <div className="preview-stat">
              <div><span className="muted xs">Match score</span><b>94% Bayesian</b></div>
              <div><span className="muted xs">Languages</span><b>22 supported</b></div>
            </div>
          </div>
        </section>

        <Marquee />

        <section id="stages" className="land-section" style={{ borderTop: 0, paddingTop: 12 }}>
          <div className="between" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
            <div>
              <p className="eyebrow">One platform · Every channel</p>
              <h2 style={{ fontSize: 34 }}>Built for Bharat's industrial workforce.</h2>
            </div>
            <div className="stage-tabs">
              {Object.keys(JOURNEY).map((k) => (
                <button key={k} className={journeyTab === k ? "on" : ""} onClick={() => setJourneyTab(k)}>
                  {k}
                </button>
              ))}
            </div>
          </div>
          <div className="journey-grid">
            {JOURNEY[journeyTab].map(([num, title, desc]) => (
              <div className="jstep" key={num}>
                <div className="jstep-num">{num}</div>
                <h4>{title}</h4>
                <p className="muted sm">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="membership" className="land-section">
          <p className="eyebrow">Simple access</p>
          <h2 style={{ fontSize: 34 }}>One membership. Unlimited moves.</h2>
          <div className="pricing-grid">
            <div className="card pro-card">
              <p className="eyebrow" style={{ color: "inherit", opacity: 0.7 }}>Sketu Enterprise</p>
              <div className="price-tag">₹0 <span className="sm muted" style={{ fontFamily: "var(--sans)" }}>for workers, always</span></div>
              <p className="muted sm">Contractors and plants hire verified, KYC-cleared trades directly with zero agency commission.</p>
              <ul className="pro-list">
                <li><Ic n="check" s={15} /> Two-stage Bayesian skill matching</li>
                <li><Ic n="check" s={15} /> 22 Eighth Schedule Indian languages</li>
                <li><Ic n="check" s={15} /> Direct contractor-to-worker payouts</li>
              </ul>
              <button className="btn" onClick={() => onAuth("signup")}>Become a member</button>
              <Stamp />
            </div>
            <div className="comm-card">
              <div>
                <p className="eyebrow">A free way in</p>
                <h2 style={{ fontSize: 28, marginBottom: 8 }}>Start free in 30 seconds.</h2>
                <p className="muted sm">
                  Create your verified trade profile, explore active industrial openings near you, and apply directly to hiring teams—100% free.
                </p>
              </div>
              <div className="gap">
                <button className="btn-o full" onClick={() => onAuth("signup")}>Create worker or employer account</button>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="land-section">
          <div className="card pad">
            <p className="eyebrow">The useful details</p>
            <h2 style={{ fontSize: 30, marginBottom: 12 }}>Frequently Asked Questions</h2>
            {FAQS.map(([question, answer], idx) => (
              <div className="faq-item" key={question}>
                <button className="faq-q" onClick={() => setFaqOpen(faqOpen === idx ? -1 : idx)}>
                  <span>{question}</span>
                  <span className="muted">{faqOpen === idx ? "−" : "+"}</span>
                </button>
                {faqOpen === idx && <p className="faq-a">{answer}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer className="site-foot">
        <span><b style={{ fontFamily: "var(--serif)", color: "var(--ink)", fontSize: 16 }}>Sketu</b> · Verified industrial hiring, without the noise.</span>
        <span>© 2026 Sketu by Aetheria Technologies · sketu.aetheriatechnologies.com</span>
      </footer>
    </>
  );
}

/* ---------------- LOGGED-IN APP ---------------- */

function Nav({ user, view, setView, dark, setDark, globalQ, setGlobalQ, onLogout }) {
  const roleCfg = getRoleWorkspaceConfig(user.role);
  const tabs = [
    ["home", "Feed", "home"],
    ["jobs", roleCfg.navJobsLabel, "job"],
    ["network", "Network", "users"],
    ["messages", "Messages", "msg"],
    ["alerts", "Alerts", "bell"],
  ];
  return (
    <header className="nav">
      <div className="nav-in">
        <div className="logo" onClick={() => setView("home")}>
          Sketu<i className="logo-dot" />
        </div>
        <label className="nav-search">
          <Ic n="search" s={15} />
          <input
            value={globalQ}
            onChange={(e) => setGlobalQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && globalQ.trim()) setView("jobs");
            }}
            placeholder={user.role === "worker" ? "Search roles or posts" : "Search crews, trades, or posts"}
            aria-label={user.role === "worker" ? "Search roles or posts" : "Search crews, trades, or posts"}
          />
        </label>
        <nav className="tabs">
          {tabs.map(([k, l, i]) => (
            <button key={k} className={view === k ? "tab on" : "tab"} onClick={() => setView(k)}>
              <Ic n={i} s={16} />
              <span>{l}</span>
            </button>
          ))}
        </nav>
        <div className="nav-r">
          <button
            className="icon-pill"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setDark(!dark)}
          >
            <Ic n={dark ? "sun" : "moon"} s={16} />
          </button>
          <button className={view === "profile" ? "tab on" : "tab"} onClick={() => setView("profile")}>
            <Avatar name={user.name} size={24} />
            <span>{user.name.split(" ")[0]}</span>
          </button>
          <button className="btn-o" style={{ padding: "5px 12px", fontSize: 12 }} onClick={onLogout}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}

function Side({ user }) {
  const roleMeta = getRoleMeta(user.role);
  const roleCfg = getRoleWorkspaceConfig(user.role);
  const isOrg = user.role === "business" || user.role === "factory";
  const langName = user.preferred_language ? getLanguageName(user.preferred_language) : "Hindi";
  const workspaceName = user.organization_name || (user.role === "worker" ? "Independent Trade Profile" : "Workspace");
  const kycLabel = user.kyc_status ? `KYC: ${user.kyc_status}` : "KYC: unverified";
  const stat1Val = isOrg ? 3 : user.views;
  const stat2Val = isOrg ? 28 : user.impressions;

  return (
    <aside>
      <section className="card profile">
        <div className="cover" />
        <div className="pf-body">
          <Avatar name={user.name} size={68} />
          <h3>{user.name}</h3>
          <p className="sm muted">{user.title}</p>
          <p className="muted xs">{user.city || "Hyderabad, Telangana"}</p>
          <span className="role-badge">
            {roleMeta ? roleMeta.label : "Member"} · {langName}
          </span>
        </div>
      </section>
      <section className="card pad">
        <div className="between">
          <span className="eyebrow" style={{ margin: 0 }}>{isOrg ? "Operations" : "Analytics"}</span>
          <Ic n="right" s={15} />
        </div>
        <div className="stat"><span>{roleCfg.stat1Label}</span><b>{stat1Val}</b></div>
        <div className="stat"><span>{roleCfg.stat2Label}</span><b>{stat2Val}</b></div>
      </section>
      <section className="card pad">
        <span className="eyebrow">{roleCfg.workspaceLabel}</span>
        <div className="row mg">
          <Avatar name={workspaceName} size={28} />
          <div>
            <b className="sm">{workspaceName}</b>
            <p className="muted xs">{kycLabel}</p>
          </div>
        </div>
      </section>
    </aside>
  );
}

function Media({ p }) {
  const warm = p.id !== 1;
  const [c1, c2, c3] = warm ? ["#2c243b", "#8a4b63", "#d4956a"] : ["#1c2d38", "#3d6b75", "#c89566"];
  const bars = [38, 62, 48, 80, 66, 104, 92];
  return (
    <div className="media">
      <svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={"g" + p.id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c1} />
            <stop offset=".6" stopColor={c2} />
            <stop offset="1" stopColor={c3} />
          </linearGradient>
        </defs>
        <rect width="600" height="260" fill={"url(#g" + p.id + ")"} />
        <rect x="110" y="34" width="380" height="190" rx="14" fill="#fff" opacity=".95" />
        <rect x="110" y="34" width="380" height="30" rx="14" fill="#f2f0ea" />
        <circle cx="128" cy="49" r="4" fill="#d97b6c" />
        <circle cx="142" cy="49" r="4" fill="#e0b56a" />
        <circle cx="156" cy="49" r="4" fill="#6aa885" />
        {bars.map((h, i) => (
          <rect key={i} x={132 + i * 28} y={206 - h} width="18" height={h} rx="4" fill={i === 5 ? c2 : "#dcd9d0"} />
        ))}
        <rect x="350" y="82" width="118" height="10" rx="5" fill="#dcd9d0" />
        <rect x="350" y="102" width="86" height="8" rx="4" fill="#eae7df" />
        <rect x="350" y="132" width="118" height="54" rx="10" fill={c1} />
        <text x="364" y="156" fontSize="12" fill="#fff" fontWeight="600">Activation</text>
        <text x="364" y="177" fontSize="20" fill="#fff" fontWeight="700">+22%</text>
      </svg>
      <span>{p.caption}</span>
    </div>
  );
}

function Post({ p, user }) {
  const [liked, setLiked] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [following, setFollowing] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState("");

  if (hidden) return null;

  const addComment = () => {
    if (!draft.trim()) return;
    setComments([...comments, { author: user.name, text: draft.trim() }]);
    setDraft("");
  };

  return (
    <article className="card post">
      <div className="row top">
        <Avatar name={p.name} size={44} />
        <div className="grow">
          <b>{p.name}</b>
          <p className="muted xs">{p.title}</p>
          <p className="muted xs">{p.time} · <Ic n="globe" s={11} /></p>
        </div>
        <button className="follow" onClick={() => setFollowing(!following)}>
          {following ? "Following" : "+ Follow"}
        </button>
        <button className="ibtn" aria-label="Hide post" onClick={() => setHidden(true)}>
          <Ic n="x" s={18} />
        </button>
      </div>
      <p className="ptext">{p.text}</p>
      {p.media && <Media p={p} />}
      <div className="react">
        <button className={liked ? "r on" : "r"} onClick={() => setLiked(!liked)}>
          <Ic n="like" s={17} /> {p.likes + (liked ? 1 : 0)}
        </button>
        <button className={showComments ? "r on" : "r"} onClick={() => setShowComments(!showComments)}>
          <Ic n="comment" s={17} /> {p.comments + comments.length}
        </button>
        <button
          className={reposted ? "r on" : "r"}
          onClick={() => {
            setReposted(!reposted);
            toast(reposted ? "Repost removed" : "Reposted to your network");
          }}
        >
          <Ic n="repost" s={17} /> {p.reposts + (reposted ? 1 : 0)}
        </button>
        <button className="r" onClick={() => toast("Link copied")}>
          <Ic n="send" s={17} />
        </button>
      </div>
      {showComments && (
        <div className="cbox">
          {comments.map((c, i) => (
            <div className="citem" key={i}>
              <b>{c.author}</b> <span className="muted">· now</span>
              <p>{c.text}</p>
            </div>
          ))}
          <div className="cform">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addComment()}
              placeholder="Add a thoughtful comment..."
            />
            <button className="btn" disabled={!draft.trim()} onClick={addComment}>Reply</button>
          </div>
        </div>
      )}
    </article>
  );
}

function Home({ user, goJobs, globalQ }) {
  const [list, setList] = useState(seedPosts);
  const [text, setText] = useState("");
  const [tab, setTab] = useState("For you");
  const [sortBy, setSortBy] = useState("Top");
  const roleCfg = getRoleWorkspaceConfig(user.role);
  const rightTools = roleCfg.toolsItems || puzzles;

  const publish = () => {
    if (!text.trim()) return;
    setList([{ id: Date.now(), name: user.name, title: user.title, time: "now", text, likes: 0, comments: 0, reposts: 0 }, ...list]);
    setText("");
    toast("Post published");
  };

  const visible = useMemo(() => {
    let out = list.filter((p) => {
      if (tab === "Network" && p.time === "Promoted") return false;
      if (globalQ.trim()) {
        const q = globalQ.toLowerCase();
        return (p.name + p.text + p.title).toLowerCase().includes(q);
      }
      return true;
    });
    if (sortBy === "Top") out = [...out].sort((a, b) => b.likes - a.likes);
    return out;
  }, [list, tab, sortBy, globalQ]);

  return (
    <>
      <section className="editorial-head">
        <div>
          <p className="eyebrow">{roleCfg.heroEyebrow} · Welcome, {user.name.split(" ")[0]}</p>
          <h1>{roleCfg.heroTitle}</h1>
          <p className="sub">{roleCfg.heroSubtitle}</p>
        </div>
        <button className="btn" onClick={goJobs}>{roleCfg.heroCta}</button>
      </section>
      <Marquee />
      <main className="grid3">
        <Side user={user} />
        <div>
          <section className="card ptabs">
            {["For you", "Network"].map((t) => (
              <button key={t} className={tab === t ? "pt on" : "pt"} onClick={() => setTab(t)}>{t}</button>
            ))}
          </section>
          <section className="card composer">
            <div className="row">
              <Avatar name={user.name} size={42} />
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Share an update or project..."
                onKeyDown={(e) => e.key === "Enter" && publish()}
              />
              {text.trim() && <button className="btn" onClick={publish}>Post</button>}
            </div>
            <div className="cbtns">
              <button onClick={() => toast("Video upload ready")}><Ic n="play" s={16} /> Video</button>
              <button onClick={() => toast("Photo upload ready")}><Ic n="image" s={16} /> Photo</button>
              <button onClick={() => toast("Article draft opened")}><Ic n="article" s={16} /> Write article</button>
            </div>
          </section>
          <p className="sort muted xs">
            <span>
              Sort by:{" "}
              <button className="sort-btn" onClick={() => setSortBy(sortBy === "Top" ? "Recent" : "Top")}>
                {sortBy}
              </button>
            </span>
          </p>
          {visible.length === 0 && <section className="card empty">No posts match “{globalQ}”.</section>}
          {visible.map((p) => <Post key={p.id} p={p} user={user} />)}
        </div>
        <aside>
          <section className="card pad">
            <div className="between">
              <span className="eyebrow" style={{ margin: 0 }}>Sketu Brief</span>
              <Ic n="info" s={15} />
            </div>
            <div className="gap">
              {news.map(([t, a, r]) => (
                <div className="story" key={t}>
                  <b className="sm">{t}</b>
                  <p className="muted xs">{a} · {r} readers</p>
                </div>
              ))}
            </div>
          </section>
          <section className="card pad">
            <span className="eyebrow">{roleCfg.toolsHeading}</span>
            {rightTools.map(([t, s, c]) => (
              <div className="row pz" key={t} onClick={() => toast(`Opening ${t}`)}>
                <div className="pzi" style={{ background: c }} />
                <div className="grow">
                  <b className="sm">{t}</b>
                  <p className="muted xs">{s}</p>
                </div>
                <Ic n="right" s={16} />
              </div>
            ))}
          </section>
        </aside>
      </main>
    </>
  );
}

const MODES = ["On-site", "Shift", "Field"];
const rate = (j) => (3.6 + ((j.role.length + j.company.length) % 10) / 10).toFixed(1);

function EmployerHiringSection({ user, initialQ = "" }) {
  const isFactory = user.role === "factory";
  const orgName = user.organization_name || (isFactory ? "Plant Facility" : "Business Partner");
  const city = user.city || "Hyderabad";
  const seedMandates = [
    {
      id: 201,
      title: isFactory ? "CNC Turning Shift Crew" : "Civil & HT/LT Site Crew",
      location: city,
      shift: "Day Shift",
      wage: "₹850 / day",
      vacancies: 12,
      matchedVerified: 18,
      kycRequired: true,
    },
    {
      id: 202,
      title: isFactory ? "6G Pipe Welding Technicians" : "Warehouse & Rigging Contractors",
      location: city,
      shift: "Rotating",
      wage: "₹950 / day",
      vacancies: 8,
      matchedVerified: 10,
      kycRequired: true,
    },
  ];
  const [mandates, setMandates] = useState(seedMandates);
  const [q, setQ] = useState(initialQ);
  const [title, setTitle] = useState("");
  const [wage, setWage] = useState("800");
  const [vacancies, setVacancies] = useState("5");
  const [dispatched, setDispatched] = useState({});

  const visible = useMemo(
    () =>
      mandates.filter(
        (m) =>
          !q ||
          (m.title + m.location + m.shift).toLowerCase().includes(q.toLowerCase())
      ),
    [mandates, q]
  );

  const createMandate = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const wageNum = Math.max(100, Math.min(50000, Number(wage) || 600));
    const vacNum = Math.max(1, Number(vacancies) || 1);
    setMandates([
      {
        id: Date.now(),
        title: title.trim(),
        location: city,
        shift: "Day Shift",
        wage: `₹${wageNum} / day`,
        vacancies: vacNum,
        matchedVerified: vacNum * 2,
        kycRequired: true,
      },
      ...mandates,
    ]);
    setTitle("");
    toast(`${isFactory ? "Plant shift" : "Site contract"} created for ${orgName}`);
  };

  return (
    <main>
      <section className="editorial-head">
        <div>
          <p className="eyebrow">{isFactory ? "Factory Hiring Desk" : "Business Contract Mandates"}</p>
          <h1>{isFactory ? `${orgName} · Plant Shifts` : `${orgName} · Site Contracts`}</h1>
          <p className="sub">
            {isFactory
              ? "Publish plant shift requirements and dispatch KYC-verified crews directly—no job-seeker clutter."
              : "Manage contractor crew mandates, wage-floor compliance, and verified wave dispatches."}
          </p>
        </div>
      </section>

      <section className="card pad" style={{ marginBottom: 18 }}>
        <h3>{isFactory ? "Post new plant shift" : "Create contractor mandate"}</h3>
        <form className="searchbar" style={{ padding: "12px 0 0", margin: 0 }} onSubmit={createMandate}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isFactory ? "Trade / shift role (e.g. CNC Operator)" : "Contract scope (e.g. 6G Welding Team)"}
          />
          <input
            type="number"
            min="100"
            max="50000"
            value={wage}
            onChange={(e) => setWage(e.target.value)}
            placeholder="Daily wage INR"
          />
          <input
            type="number"
            min="1"
            max="500"
            value={vacancies}
            onChange={(e) => setVacancies(e.target.value)}
            placeholder="Crew size"
          />
          <button type="submit" className="btn" disabled={!title.trim()}>
            {isFactory ? "Publish shift" : "Publish mandate"}
          </button>
        </form>
      </section>

      <section className="card searchbar">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter your openings or contracts"
        />
        {q && (
          <button className="btn-o" onClick={() => setQ("")}>
            Reset
          </button>
        )}
      </section>

      <div>
        {visible.map((m) => (
          <article key={m.id} className="card nj">
            <div className="between">
              <div>
                <h3>{m.title}</h3>
                <p className="co">{orgName} · {m.location}</p>
              </div>
              <div className="logo-sq">
                {orgName.split(" ").map((w) => w[0]).join("").slice(0, 2)}
              </div>
            </div>
            <div className="meta">
              <span>{m.vacancies} vacancies</span>
              <span>{m.wage}</span>
              <span>{m.shift}</span>
              <span>{m.matchedVerified} KYC-verified matches</span>
            </div>
            <div className="between foot">
              <span className="muted xs">
                {m.kycRequired ? "Verified e-KYC gated · Bayesian wave ready" : "Open wave"}
              </span>
              <button
                className={dispatched[m.id] ? "btn done" : "btn"}
                disabled={dispatched[m.id]}
                onClick={() => {
                  setDispatched({ ...dispatched, [m.id]: true });
                  toast(`Wave dispatched to ${m.matchedVerified} verified workers`);
                }}
              >
                {dispatched[m.id] ? "Wave Dispatched" : "Dispatch Verified Wave"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

function JobsSection({ user, initialQ = "" }) {
  if (user.role === "business" || user.role === "factory") {
    return <EmployerHiringSection user={user} initialQ={initialQ} />;
  }
  const [stage, setStage] = useState("all");
  const [journeyTab, setJourneyTab] = useState("Discover");
  const [faqOpen, setFaqOpen] = useState(0);
  const [q, setQ] = useState(initialQ);
  const [loc, setLoc] = useState("");
  const [exp, setExp] = useState(10);
  const [modes, setModes] = useState([]);
  const [fresh, setFresh] = useState(30);
  const [onlySaved, setOnlySaved] = useState(false);
  const [sort, setSort] = useState("rel");
  const [open, setOpen] = useState(null);
  const [applyTo, setApplyTo] = useState(null);
  const [applied, setApplied] = useState({});
  const [saved, setSaved] = useState({});

  const list = useMemo(() => {
    const l = jobs.filter(
      (j) =>
        (!q || (j.role + j.company + j.skills.join(" ")).toLowerCase().includes(q.toLowerCase())) &&
        (!loc || j.loc.toLowerCase().includes(loc.toLowerCase())) &&
        j.exp <= exp &&
        j.days <= fresh &&
        (!modes.length || modes.includes(j.mode)) &&
        (!onlySaved || saved[j.id])
    );
    return sort === "date" ? [...l].sort((x, y) => x.days - y.days) : l;
  }, [q, loc, exp, modes, fresh, sort, onlySaved, saved]);

  const toggle = (m) => setModes(modes.includes(m) ? modes.filter((x) => x !== m) : [...modes, m]);
  const clear = () => { setQ(""); setLoc(""); setExp(10); setModes([]); setFresh(30); setOnlySaved(false); };
  const nf = (q ? 1 : 0) + (loc ? 1 : 0) + (exp < 10 ? 1 : 0) + modes.length + (fresh < 30 ? 1 : 0) + (onlySaved ? 1 : 0);
  const savedCount = Object.values(saved).filter(Boolean).length;

  return (
    <main>
      <section className="editorial-head">
        <div>
          <p className="eyebrow">Openings</p>
          <h1>{q ? `Roles for “${q}”` : "Handpicked roles, zero clutter."}</h1>
          <p className="sub">Every listing includes transparent compensation, work mode, and direct application.</p>
        </div>
        <div className="stage-tabs" role="tablist">
          <button className={stage === "all" ? "on" : ""} onClick={() => setStage("all")}>All Roles</button>
          <button className={stage === "overview" ? "on" : ""} onClick={() => setStage("overview")}>Concierge</button>
        </div>
      </section>

      {stage === "overview" ? (
        <>
          <div className="overview-grid">
            <section className="card pad">
              <div className="between">
                <div>
                  <p className="eyebrow">Recommended for {user.name}</p>
                  <h3>Matched to your CNC &amp; trade profile</h3>
                </div>
                <button className="lnk" onClick={() => setStage("all")}>View all</button>
              </div>
              <div className="gap">
                {jobs.slice(0, 4).map((j) => (
                  <div className="rec-row" key={j.id} onClick={() => { setQ(j.role); setStage("all"); }}>
                    <div>
                      <b>{j.role}</b>
                      <p className="muted xs">{j.company} · {j.loc} · {j.salary}</p>
                    </div>
                    <span className="lnk">Inspect</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="card pro-card">
              <p className="eyebrow" style={{ color: "inherit", opacity: 0.7 }}>Sketu Enterprise</p>
              <h2>Hire verified trades faster.</h2>
              <p className="muted sm">Access KYC-verified operators, welders, electricians, and site crews with transparent wages.</p>
              <ul className="pro-list">
                <li><Ic n="check" s={15} /> Two-stage Bayesian skill matching</li>
                <li><Ic n="check" s={15} /> Portfolio &amp; resume review</li>
                <li><Ic n="check" s={15} /> Direct contractor-to-worker payouts</li>
              </ul>
              <button className="btn" onClick={() => toast("Sketu Enterprise waitlist joined")}>Become a member</button>
              <Stamp />
            </section>
          </div>

          <section className="journey">
            <div className="between" style={{ alignItems: "center", flexWrap: "wrap" }}>
              <div>
                <p className="eyebrow">Every stage</p>
                <h2 style={{ fontSize: 28 }}>A search shaped around you.</h2>
              </div>
              <div className="stage-tabs">
                {Object.keys(JOURNEY).map((k) => (
                  <button key={k} className={journeyTab === k ? "on" : ""} onClick={() => setJourneyTab(k)}>
                    {k}
                  </button>
                ))}
              </div>
            </div>
            <div className="journey-grid">
              {JOURNEY[journeyTab].map(([num, title, desc]) => (
                <div className="jstep" key={num}>
                  <div className="jstep-num">{num}</div>
                  <h4>{title}</h4>
                  <p className="muted sm">{desc}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card pad faq">
            <p className="eyebrow">The useful details</p>
            <h2 style={{ fontSize: 28, marginBottom: 12 }}>Frequently Asked Questions</h2>
            {FAQS.map(([question, answer], idx) => (
              <div className="faq-item" key={question}>
                <button className="faq-q" onClick={() => setFaqOpen(faqOpen === idx ? -1 : idx)}>
                  <span>{question}</span>
                  <span className="muted">{faqOpen === idx ? "−" : "+"}</span>
                </button>
                {faqOpen === idx && <p className="faq-a">{answer}</p>}
              </div>
            ))}
          </section>
        </>
      ) : (
        <>
          <section className="card searchbar">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Role, skill, or company" />
            <input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Location" />
            <select value={exp} onChange={(e) => setExp(+e.target.value)}>
              <option value={10}>Any experience</option>
              {[1, 2, 3, 5].map((y) => <option key={y} value={y}>Up to {y} yrs</option>)}
            </select>
            <button className={onlySaved ? "btn-o on" : "btn-o"} onClick={() => setOnlySaved(!onlySaved)}>
              Saved ({savedCount})
            </button>
            <button className="btn-o" onClick={clear}>Reset</button>
          </section>

          <div className="grid-jobs2">
            <aside className="card pad filters">
              <div className="between">
                <h3>Filters {nf > 0 && <span className="fcount">{nf}</span>}</h3>
                <button className="lnk" onClick={clear}>Clear</button>
              </div>
              <p className="fl">Work mode</p>
              {MODES.map((m) => (
                <label key={m}>
                  <input type="checkbox" checked={modes.includes(m)} onChange={() => toggle(m)} /> {m}
                </label>
              ))}
              <p className="fl">Freshness</p>
              {[[1, "Last 1 day"], [7, "Last 7 days"], [30, "Last 30 days"]].map(([d, l]) => (
                <label key={d}>
                  <input type="radio" name="fresh" checked={fresh === d} onChange={() => setFresh(d)} /> {l}
                </label>
              ))}
            </aside>

            <div>
              <div className="between count">
                <p className="sm"><b>{list.length}</b> roles available</p>
                <label className="sm muted">
                  Sort by{" "}
                  <select className="sortsel" value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="rel">Relevance</option>
                    <option value="date">Newest</option>
                  </select>
                </label>
              </div>

              {list.length === 0 && (
                <section className="card empty">
                  No roles match these filters. <button className="lnk" onClick={clear}>Reset filters</button>
                </section>
              )}

              {list.map((j) => (
                <article key={j.id} className="card nj">
                  <div className="between">
                    <div className="njh" onClick={() => setOpen(open === j.id ? null : j.id)}>
                      <h3>{j.role}</h3>
                      <p className="co">{j.company} <span className="rate">★ {rate(j)}</span></p>
                    </div>
                    <div className="logo-sq">
                      {j.company.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                    </div>
                  </div>
                  <div className="meta">
                    <span>{j.exp}+ yrs</span>
                    <span>{j.salary}</span>
                    <span>{j.loc} ({j.mode})</span>
                  </div>
                  <p className="muted sm">{open === j.id ? j.about : j.about.slice(0, 100) + "…"}</p>
                  <div className="chips">{j.skills.map((s) => <span key={s}>{s}</span>)}</div>
                  <div className="between foot">
                    <span className="muted xs">Posted {j.days === 1 ? "1 day" : j.days + " days"} ago</span>
                    <div className="row">
                      <button
                        className={saved[j.id] ? "save on" : "save"}
                        onClick={() => {
                          setSaved({ ...saved, [j.id]: !saved[j.id] });
                          toast(saved[j.id] ? "Removed from saved" : "Role saved");
                        }}
                      >
                        {saved[j.id] ? "Saved ★" : "Save"}
                      </button>
                      <button
                        className={applied[j.id] ? "btn done" : "btn"}
                        disabled={applied[j.id]}
                        onClick={() => setApplyTo(j)}
                      >
                        {applied[j.id] ? "Applied" : "Apply"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </>
      )}

      {applyTo && (
        <ApplyModal
          job={applyTo}
          onClose={() => setApplyTo(null)}
          onDone={() => setApplied({ ...applied, [applyTo.id]: true })}
        />
      )}
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("sketu_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem("sketu_token") || null;
    } catch {
      return null;
    }
  });
  const [authMode, setAuthMode] = useState(null); // null | "login" | "signup"
  const [view, setView] = useState("home");
  const [globalQ, setGlobalQ] = useState("");
  const [dark, setDark] = useTheme();

  useEffect(() => {
    try {
      if (user) localStorage.setItem("sketu_user", JSON.stringify(user));
      else localStorage.removeItem("sketu_user");
    } catch (e) {
      void e;
    }
  }, [user]);

  useEffect(() => {
    try {
      if (token) localStorage.setItem("sketu_token", token);
      else localStorage.removeItem("sketu_token");
    } catch (e) {
      void e;
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      if (user) {
        setUser(null);
      }
      return;
    }
    let cancelled = false;
    fetchCurrentAccount(token).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data?.user) {
        setUser(normalizeUserForUi(res.data.user));
      } else if (res.status === 401) {
        setToken(null);
        setUser(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAuthSuccess = ({ user: nextUser, token: nextToken }) => {
    setUser(nextUser);
    setToken(nextToken || null);
    setAuthMode(null);
    setView("home");
    toast(
      nextUser.onboarding_completed
        ? `Signed in as ${nextUser.name}`
        : `Account created for ${nextUser.name}`
    );
  };

  const handleOnboardingComplete = (updatedUser) => {
    setUser(updatedUser);
    setView("home");
    toast(`Onboarding complete (${getRoleMeta(updatedUser.role)?.label || "Member"})`);
  };

  const logout = async () => {
    if (token) {
      await logoutAccount(token);
    }
    setToken(null);
    setUser(null);
    setAuthMode(null);
    setGlobalQ("");
    toast("Signed out");
  };

  if (!user) {
    return (
      <>
        {authMode ? (
          <AuthPage
            initialMode={authMode}
            onBack={() => setAuthMode(null)}
            onSuccess={handleAuthSuccess}
            dark={dark}
            setDark={setDark}
          />
        ) : (
          <LandingPage
            onAuth={(m) => setAuthMode(m)}
            dark={dark}
            setDark={setDark}
          />
        )}
        <Toasts />
      </>
    );
  }

  if (!user.onboarding_completed) {
    return (
      <>
        <OnboardingPage
          user={user}
          token={token}
          onComplete={handleOnboardingComplete}
          onLogout={logout}
          dark={dark}
          setDark={setDark}
        />
        <Toasts />
      </>
    );
  }

  return (
    <>
      <Nav
        user={user}
        view={view}
        setView={setView}
        dark={dark}
        setDark={setDark}
        globalQ={globalQ}
        setGlobalQ={setGlobalQ}
        onLogout={logout}
      />
      <div className="wrap">
        {view === "home" && <Home user={user} goJobs={() => setView("jobs")} globalQ={globalQ} />}
        {view === "jobs" && <JobsSection user={user} key={globalQ} initialQ={globalQ} />}
        {view === "network" && <Network />}
        {view === "messages" && <Messaging user={user} />}
        {view === "alerts" && <Alerts user={user} />}
        {view === "profile" && <Profile user={user} />}
      </div>
      <footer className="site-foot">
        <span><b style={{ fontFamily: "var(--serif)", color: "var(--ink)", fontSize: 16 }}>Sketu</b> · Verified industrial hiring, without the noise.</span>
        <span>© 2026 Sketu by Aetheria Technologies · sketu.aetheriatechnologies.com</span>
      </footer>
      <Toasts />
    </>
  );
}
