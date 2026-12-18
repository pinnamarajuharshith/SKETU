import { useState } from "react";
import { Ic, Avatar, toast } from "./ui.jsx";
import { me, people, invites, chats, notifs, exp, skills0 } from "./data.js";

export function Network() {
  const [inv, setInv] = useState(invites);
  const [sent, setSent] = useState({});
  const drop = (id) => setInv(inv.filter((x) => x.id !== id));
  return (
    <main className="narrow">
      <section className="card pad">
        <h3>Invitations ({inv.length})</h3>
        {inv.length === 0 && <p className="muted sm gap">No pending invitations.</p>}
        {inv.map((p) => (
          <div className="row sug" key={p.id}>
            <Avatar name={p.name} size={52} />
            <div className="grow"><b>{p.name}</b><p className="muted sm">{p.title}</p></div>
            <button className="btn-o ig" onClick={() => drop(p.id)}>Ignore</button>
            <button className="btn" onClick={() => { drop(p.id); toast("You are now connected with " + p.name); }}>Accept</button>
          </div>
        ))}
      </section>
      <section className="card pad">
        <h3>People you may know</h3>
        <div className="pgrid">
          {people.map((p) => (
            <div className="pc" key={p.id}>
              <Avatar name={p.name} size={64} />
              <b>{p.name}</b><p className="muted xs">{p.title}</p>
              <button className={sent[p.id] ? "btn-o done" : "btn-o"} disabled={sent[p.id]} onClick={() => { setSent({ ...sent, [p.id]: true }); toast("Invitation sent to " + p.name); }}>{sent[p.id] ? "Pending" : "Connect"}</button>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export function Messaging({ user = me }) {
  const employerChats = [
    {
      id: 101,
      name: "Ramesh Kumar",
      title: "CNC Machine Operator · KYC Verified",
      msgs: [
        { text: `Namaste, I am available for the day shift at ${user.organization_name || "your site"}.` },
        { me: true, text: "Great, your Bayesian match is 94%. Please confirm tomorrow 9 AM reporting." },
      ],
    },
    {
      id: 102,
      name: "Venkatesh Rao",
      title: "6G TIG Welder · Visakhapatnam",
      msgs: [{ text: "Trade test certificate uploaded and ready for crew dispatch." }],
    },
  ];
  const initialChats = user.role === "business" || user.role === "factory" ? employerChats : chats;
  const [list, setList] = useState(initialChats);
  const [sel, setSel] = useState(initialChats[0].id);
  const [t, setT] = useState("");
  const c = list.find((x) => x.id === sel) || list[0];
  const add = (id, m) => setList((l) => l.map((x) => (x.id === id ? { ...x, msgs: [...x.msgs, m] } : x)));
  const send = () => {
    if (!t.trim()) return;
    const id = c.id;
    add(id, { me: true, text: t.trim() });
    setT("");
    setTimeout(() => add(id, { text: "Received, thank you!" }), 1200);
  };
  return (
    <main className="card msgs">
      <div className="mlist">
        <h3 className="pad">Messaging</h3>
        {list.map((x) => (
          <button key={x.id} className={x.id === sel ? "mi on" : "mi"} onClick={() => setSel(x.id)}>
            <Avatar name={x.name} size={44} />
            <span><b>{x.name}</b><p className="muted xs">{x.msgs[x.msgs.length - 1].text.slice(0, 34)}</p></span>
          </button>
        ))}
      </div>
      <div className="mthread">
        <div className="mhead"><b>{c.name}</b><p className="muted xs">{c.title}</p></div>
        <div className="mbody">
          {c.msgs.map((m, i) => <div key={i} className={m.me ? "bub me" : "bub"}>{m.text}</div>)}
        </div>
        <div className="mbar">
          <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Write a message" />
          <button className="btn" onClick={send} disabled={!t.trim()}>Send</button>
        </div>
      </div>
    </main>
  );
}

export function Alerts({ user = me }) {
  const isOrg = user.role === "business" || user.role === "factory";
  const orgName = user.organization_name || "your workspace";
  const orgNotifs = [
    { id: 101, text: `14 KYC-verified trades matched active openings for ${orgName}`, time: "1h", unread: true },
    { id: 102, text: "Two-stage Bayesian wave #12 is ready for supervisor dispatch", time: "3h", unread: true },
    { id: 103, text: "Wage-floor compliance check passed across all active postings", time: "1d", unread: false },
  ];
  const [l, setL] = useState(isOrg ? orgNotifs : notifs);
  return (
    <main className="narrow">
      <section className="card">
        <div className="between pad"><h3>Notifications</h3><button className="lnk2" onClick={() => setL(l.map((n) => ({ ...n, unread: false })))}>Mark all as read</button></div>
        {l.map((n) => (
          <button key={n.id} className={n.unread ? "nt un" : "nt"} onClick={() => setL(l.map((x) => (x.id === n.id ? { ...x, unread: false } : x)))}>
            <i className="dot" /><span className="grow">{n.text}</span><span className="muted xs">{n.time}</span>
          </button>
        ))}
      </section>
    </main>
  );
}

export function Profile({ user = me }) {
  const isOrg = user.role === "business" || user.role === "factory";
  const [about, setAbout] = useState(
    user.organization_name
      ? `${user.full_name || user.name} manages operations at ${user.organization_name}${user.city ? ` in ${user.city}` : ""}.`
      : user.about || me.about
  );
  const [edit, setEdit] = useState(false);
  const orgCapabilities = [
    "KYC-Verified Dispatch",
    "Direct Bank Payouts",
    "22-Language Intake",
    "Safety Compliance",
  ];
  const [skills, setSkills] = useState(isOrg ? orgCapabilities : skills0);
  const [ns, setNs] = useState("");
  const displayName = user.full_name || user.name || me.name;
  const displayLocation = user.city || "Hyderabad, Telangana";
  const actionLabel =
    user.role === "factory"
      ? "Manage plant shifts"
      : user.role === "business"
        ? "Manage contracts"
        : "Open to work";
  const addSkill = () => {
    const v = ns.trim();
    if (v && !skills.includes(v)) setSkills([...skills, v]);
    setNs("");
  };
  return (
    <main className="narrow">
      <section className="card profile big-pf">
        <div className="cover tall" />
        <div className="pf-body">
          <Avatar name={displayName} size={112} />
          <h2>{displayName}</h2>
          <p>{user.title || me.title}</p>
          <p className="muted sm">
            {displayLocation} · {isOrg ? `${user.role === "factory" ? "Factory" : "Business"} Account` : "128 connections"}
          </p>
          <div className="row gap"><button className="btn" onClick={() => toast(`${actionLabel} updated`)}>{actionLabel}</button><button className="btn-o">Add section</button></div>
        </div>
      </section>
      <section className="card pad">
        <div className="between"><h3>About</h3><button className="lnk2" onClick={() => { if (edit) toast("About saved"); setEdit(!edit); }}>{edit ? "Save" : "Edit"}</button></div>
        {edit ? <textarea className="ta" value={about} onChange={(e) => setAbout(e.target.value)} rows={4} /> : <p className="gap">{about}</p>}
      </section>
      {isOrg ? (
        <section className="card pad">
          <h3>{user.role === "factory" ? "Plant Facility Details" : "Business & Contractor Details"}</h3>
          <div className="row xp">
            <div className="logo-sq">{(user.organization_name || displayName).split(" ").map((w) => w[0]).join("").slice(0, 2)}</div>
            <div>
              <b>{user.organization_name || "Organization"}</b>
              <p className="sm">{user.role === "factory" ? "Manufacturing Plant" : "Industrial Business / Contractor"} · {displayLocation}</p>
              <p className="muted sm">Mandatory verified-KYC worker matching enabled · Direct zero-middlemen payouts.</p>
            </div>
          </div>
        </section>
      ) : (
        <section className="card pad">
          <h3>Experience</h3>
          {exp.map((x) => (
            <div className="row xp" key={x.role}>
              <div className="logo-sq">{x.co.split(" ").map((w) => w[0]).join("")}</div>
              <div><b>{x.role}</b><p className="sm">{x.co} · {x.when}</p><p className="muted sm">{x.desc}</p></div>
            </div>
          ))}
        </section>
      )}
      <section className="card pad">
        <h3>{isOrg ? "Hiring Capabilities & Trades" : "Skills"}</h3>
        <div className="chips">{skills.map((s) => <span key={s}>{s} <button className="rm" aria-label={"Remove " + s} onClick={() => setSkills(skills.filter((k) => k !== s))}>×</button></span>)}</div>
        <div className="row"><input className="sk" value={ns} onChange={(e) => setNs(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSkill()} placeholder={isOrg ? "Add a trade or capability" : "Add a skill"} /><button className="btn-o addb" onClick={addSkill}>Add</button></div>
      </section>
    </main>
  );
}

export function ApplyModal({ job, onClose, onDone }) {
  const [phone, setPhone] = useState("");
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const pick = (f) => {
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { setErr("Resume must be under 2 MB."); setFile(null); return; }
    setErr(""); setFile(f);
  };
  const ok = file && phone.replace(/\D/g, "").length >= 10;
  const submit = () => { onDone(); setDone(true); toast("Application sent to " + job.company); };
  return (
    <div className="ovl" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {done ? (
          <div className="center okbox">
            <div className="okc"><Ic n="check" s={28} /></div>
            <h3>Application sent</h3>
            <p className="muted sm gap">{job.role} at {job.company}. The recruiter will contact you if your profile matches.</p>
            <button className="btn" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <div className="between"><div><h3>Apply to {job.company}</h3><p className="muted sm">{job.role} · {job.loc}</p></div><button className="ibtn" aria-label="Close" onClick={onClose}><Ic n="x" /></button></div>
            <label className="fld">Full name<input value={me.name} readOnly /></label>
            <label className="fld">Phone number<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" inputMode="tel" /></label>
            <label className="fld">Resume (PDF or Word, up to 2 MB)
              <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => pick(e.target.files[0])} />
            </label>
            {file && <p className="sm okt">Attached: {file.name}</p>}
            {err && <p className="sm errt">{err}</p>}
            <label className="fld">Note to recruiter (optional)<textarea className="ta" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <div className="right"><button className="btn" disabled={!ok} onClick={submit}>Submit application</button></div>
          </>
        )}
      </div>
    </div>
  );
}
