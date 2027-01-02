"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { addDays, dayKey, daysUntil, dayLabel, foodStatus, mondayOf, timeLabel } from "@/lib/home/dates";
import type { HomeState } from "@/lib/home/schema";
import { initialDeliveries, meals, type Device } from "@/lib/sample-data";
import { getRoutines } from "@/lib/home/routines";
import { HomeProvider, signOut, useHome } from "./home/use-home";
import { Icon } from "./icons";

export type Page = "Devices" | "Kitchen" | "Calendar" | "Routines" | "Settings";

const nav: { label: Page; icon: string }[] = [
  { label: "Devices", icon: "devices" }, { label: "Kitchen", icon: "kitchen" },
  { label: "Calendar", icon: "calendar" }, { label: "Routines", icon: "routine" }, { label: "Settings", icon: "settings" },
];

const deviceIcon = (type: Device["type"]) => type === "light" ? "light" : type === "thermostat" ? "temp" : type === "lock" ? "lock" : type === "garage" ? "garage" : type === "camera" ? "devices" : type === "tv" ? "devices" : type === "fan" ? "routine" : "spark";

type Account = { name: string; email: string };

export default function PigeonApp({ initial, initialNow, startPage, account }: { initial: HomeState; initialNow: number; startPage: Page; account: Account }) {
  return <HomeProvider initial={initial} initialNow={initialNow}><Manage startPage={startPage} account={account}/></HomeProvider>;
}

function Manage({ startPage, account }: { startPage: Page; account: Account }) {
  const initials = account.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const { home, now, notice, tap } = useHome();
  const { devices } = home;
  const [page, setPage] = useState<Page>(startPage);
  const deliveries = initialDeliveries.filter(d => !home.preferences.dismissed.includes(d.id));
  const [notifications, setNotifications] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(""), 2600); return () => clearTimeout(id); }, [toast]);

  const updateDevice = (id: string, patch: { on?: boolean; value?: number }) => { void tap("control_devices", { changes: [{ id, ...patch }] }); };
  const toggleDevice = (id: string) => updateDevice(id, { on: !devices.find(d => d.id === id)?.on });
  const go = (next: Page) => { setPage(next); setMenuOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
      <Link className="brand" href="/" aria-label="Go home"><span className="brand-mark"><Icon name="pigeon" /></span><span><b>The Pigeon</b><small>ALWAYS COMES HOME</small></span></Link>
      <nav><Link href="/"><Icon name="home"/><span>Home</span></Link>{nav.map(n => <button key={n.label} className={page === n.label ? "active" : ""} onClick={() => go(n.label)}><Icon name={n.icon}/><span>{n.label}</span></button>)}</nav>
      <div className="sidebar-home"><div className="home-orbit"><span/><Icon name="home"/></div><div><b>Home is calm</b><small>{devices.length} devices</small></div></div>
      <button className="profile" onClick={() => go("Settings")}><span>{initials}</span><div><b>{account.name}</b><small>{account.email}</small></div><Icon name="chevron"/></button>
    </aside>
    {menuOpen && <button className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-label="Close menu"/>}

    <main className="main-shell">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Icon name="menu"/></button>
        <div className="greeting"><h1>{page}</h1></div>
        <div className="top-meta">
          <div className="weather"><Icon name="cloud"/><span><b>46°</b><small>Light rain · Austin</small></span></div>
          <div className="clock"><b>{now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</b><small>{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</small></div>
          <button className="bell" onClick={() => setNotifications(v => !v)} aria-label="Notifications"><Icon name="bell"/><i>{deliveries.length}</i></button>
          <button className="avatar" onClick={() => go("Settings")}>{initials}</button>
        </div>
        {notifications && <div className="notification-pop"><div><b>Recent deliveries</b><button onClick={() => setNotifications(false)}><Icon name="close"/></button></div>{deliveries.slice(0,3).map(d => <button key={d.id} onClick={() => { setNotifications(false); void tap("set_preferences", { dismiss: d.id }); }}><span className={`dot ${d.tone}`}/><div><b>{d.title}</b><small>{d.time}</small></div></button>)}</div>}
      </header>

      <div className="page-wrap">
        {page === "Devices" && <Devices devices={devices} toggleDevice={toggleDevice} updateDevice={updateDevice}/>} 
        {page === "Kitchen" && <Kitchen toast={setToast}/>} 
        {page === "Calendar" && <Calendar/>} 
        {page === "Routines" && <Routines toast={setToast}/>} 
        {page === "Settings" && <Settings account={account} toast={setToast}/>} 
      </div>
    </main>

    <Link className="assistant-fab" href="/"><Icon name="spark"/><span>Ask Pigeon</span></Link>
    {notice ? <div className="toast">{notice}</div> : toast && <div className="toast"><Icon name="check"/>{toast}</div>}
  </div>;
}

function SectionHead({ eyebrow, title, action, onAction }: { eyebrow?: string; title: string; action?: string; onAction?: () => void }) {
  return <div className="section-head"><div>{eyebrow && <small>{eyebrow}</small>}<h2>{title}</h2></div>{action && <button onClick={onAction}>{action}<Icon name="chevron"/></button>}</div>;
}

function Devices({ devices, toggleDevice, updateDevice }: { devices:Device[]; toggleDevice:(id:string)=>void; updateDevice:(id:string,p:{on?:boolean;value?:number})=>void }) {
  const [room, setRoom] = useState("All rooms"); const rooms = ["All rooms", ...new Set(devices.map(d => d.room))];
  const shown = room === "All rooms" ? devices : devices.filter(d => d.room === room);
  return <><div className="page-intro"><div><span>SMART HOME</span><h2>Your devices</h2><p>{devices.filter(d=>d.on).length} active · {devices.length} connected</p></div><button className="primary-button"><Icon name="plus"/> Add device</button></div>
    <div className="filter-tabs">{rooms.map(r => <button className={room===r?"active":""} onClick={()=>setRoom(r)} key={r}>{r}</button>)}</div>
    <div className="device-grid">{shown.map(d => <article className={`device-card ${d.on?"on":""}`} key={d.id}><div className="device-top"><span><Icon name={deviceIcon(d.type)}/></span>{!d.readOnly && !d.unavailable && <button className={`toggle ${d.on?"on":""}`} onClick={()=>toggleDevice(d.id)} aria-label={`Toggle ${d.name}`}><i/></button>}</div><small>{d.room.toUpperCase()}</small><h3>{d.name}</h3><p>{d.unavailable?"Not responding":d.detail ?? (d.on?"On":"Off")}</p>{d.type==="light" && d.value!==undefined && <div className="brightness"><Icon name="light"/><Brightness key={d.value} device={d} onChange={value=>updateDevice(d.id,{value,on:true})}/></div>}{d.type==="thermostat" && d.value!==undefined && <div className="temp-step"><button onClick={()=>updateDevice(d.id,{value:Math.max(d.min??0,(d.value??0)-(d.step??1))})}><Icon name="minus"/></button><strong>{d.value}°</strong><button onClick={()=>updateDevice(d.id,{value:Math.min(d.max??100,(d.value??0)+(d.step??1))})}><Icon name="plus"/></button></div>}</article>)}</div></>;
}

function Brightness({ device, onChange }: { device: Device; onChange: (value: number) => void }) {
  const [value, setValue] = useState(device.value ?? 1);
  const commit = () => { if (value !== device.value) onChange(value); };
  return <><input aria-label={`${device.name} brightness`} type="range" min="1" max="100" value={value} onChange={e=>setValue(+e.target.value)} onPointerUp={commit} onKeyUp={commit}/><b>{value}%</b></>;
}

function Kitchen({ toast }: { toast:(s:string)=>void }) {
  const [tab,setTab]=useState<"Inventory"|"Meals"|"Grocery list">("Inventory"); const [location,setLocation]=useState("All"); const [query,setQuery]=useState(""); const {home,now,tap}=useHome(); const {grocery}=home;
  const removeGrocery=(x:string)=>tap("update_grocery",{remove:[x]});
  const inventory=home.foods.map(f=>({...f,status:foodStatus(f.expiresOn,now),expiry:dayLabel(f.expiresOn,now)})); const count=(s:string)=>inventory.filter(f=>f.status===s).length;
  const items=inventory.filter(x=>(location==="All"||x.location===location)&&x.name.toLowerCase().includes(query.toLowerCase()));
  return <><div className="page-intro kitchen-intro"><div><span>KITCHEN INTELLIGENCE</span><h2>What’s in the kitchen?</h2><p>Fresh ideas, less waste, and one less thing to remember.</p></div><div className="kitchen-score"><b>{count("fresh")}</b><span>items fresh<small>{count("soon")+count("expired")} need attention</small></span></div></div><div className="big-tabs">{(["Inventory","Meals","Grocery list"] as const).map(t=><button className={tab===t?"active":""} onClick={()=>setTab(t)} key={t}>{t}{t==="Grocery list"&&<i>{grocery.length}</i>}</button>)}</div>
    {tab==="Inventory"&&<><div className="inventory-tools"><div className="filter-tabs">{["All","Fridge","Pantry"].map(x=><button className={location===x?"active":""} onClick={()=>setLocation(x)} key={x}>{x}</button>)}</div><label className="search"><Icon name="search"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search ingredients"/></label></div><div className="inventory-summary"><span><i className="fresh"/>Fresh <b>{count("fresh")}</b></span><span><i className="soon"/>Use soon <b>{count("soon")}</b></span><span><i className="expired"/>Expired <b>{count("expired")}</b></span></div><div className="inventory-grid">{items.map(x=><article key={x.id}><span className="food-icon">{x.icon}</span><div><small>{x.location.toUpperCase()}</small><h3>{x.name}</h3><p>{x.quantity}</p></div><div className={`expiry ${x.status}`}><small>{x.status==="fresh"?"FRESH":x.status==="soon"?"USE SOON":"EXPIRED"}</small><b>{x.expiry}</b></div></article>)}</div></>}
    {tab==="Meals"&&<div className="meal-grid">{meals.map((m,i)=><article key={m.name}><div className={`meal-visual m${i}`}>{i===0?"🍛":i===1?"🍝":"🌮"}<span>{m.match}% match</span></div><div className="meal-copy"><small>{m.time} · HALAL</small><h3>{m.name}</h3><p>{m.note}</p><div><b>You have</b><span>{m.have.join(" · ")}</span></div><div className="missing"><b>Missing</b><span>{m.missing.join(" · ")}</span></div><button onClick={()=>tap("update_grocery",{add:m.missing}).then(r=>{if(r.ok)toast("Missing ingredients added to your list")})}>Cook this <Icon name="chevron"/></button></div></article>)}</div>}
    {tab==="Grocery list"&&<div className="grocery-panel"><SectionHead title={`${grocery.length} items to pick up`}/>{grocery.map(x=><label key={x}><input type="checkbox" onChange={e=>{if(e.target.checked)setTimeout(()=>removeGrocery(x),300)}}/><span/><b>{x}</b><small/><button onClick={()=>removeGrocery(x)}><Icon name="close"/></button></label>)}</div>}
  </>;
}

function Calendar(){
  const {home,now}=useHome(); const [week,setWeek]=useState(0);
  const monday=addDays(mondayOf(now),week*7); const days=Array.from({length:7},(_,i)=>addDays(monday,i));
  const short=(d:Date)=>d.toLocaleDateString("en-US",{month:"long",day:"numeric"});
  return <><div className="page-intro"><div><span>FAMILY CALENDAR</span><h2>{short(days[0])} – {short(days[6])}</h2><p>Everyone’s week, all in one place.</p></div></div><div className="calendar-toolbar"><button onClick={()=>setWeek(w=>w-1)} aria-label="Previous week">‹</button><b>{week===0?"This week":week===1?"Next week":short(days[0])}</b><button onClick={()=>setWeek(w=>w+1)} aria-label="Next week">›</button></div><div className="week-grid">{days.map(d=>{const key=dayKey(d);const today=daysUntil(key,now)===0;return <section key={key} className={today?"today":""}><header><small>{d.toLocaleDateString("en-US",{weekday:"short"}).toUpperCase()}</small><b>{d.getDate()}</b>{today&&<i>TODAY</i>}</header><div>{home.events.filter(e=>e.start.startsWith(key)).map(e=><article className={e.color} key={e.id}><small>{timeLabel(e.start)}</small><b>{e.title}</b><span>{e.person}</span></article>)}</div></section>;})}</div></>;
}

function Routines({ toast }:{toast:(s:string)=>void}){
  const {home,tap}=useHome(); const [running,setRunning]=useState<string|null>(null);
  const run=async(id:string,name:string)=>{setRunning(id);const result=await tap("run_routine",{id});setRunning(null);if(result.ok)toast(`${name} is done`);};
  return <><div className="page-intro"><div><span>AUTOMATIONS</span><h2>Household routines</h2><p>One touch, and Pigeon takes care of the rest.</p></div></div><div className="routine-grid">{getRoutines(home.devices).map(r=><article key={r.id} style={{"--routine":r.color} as React.CSSProperties}><div className="routine-title"><span><Icon name={r.icon}/></span><div><small>{r.steps.length} ACTIONS</small><h3>{r.name}</h3><p>{r.description}</p></div></div><ol>{r.steps.map((s,i)=><li key={s}><i>{i+1}</i><span>{s}</span></li>)}</ol><button disabled={!!running||!r.steps.length} onClick={()=>run(r.id,r.name)}>{running===r.id?<><span className="spinner"/>Running…</>:<>Run routine <Icon name="chevron"/></>}</button></article>)}</div></>;
}

function Settings({account,toast}:{account:Account;toast:(s:string)=>void}){const {home,tap}=useHome();const {food:prefs,notifications:notifs}=home.preferences;const toggle=(x:string)=>tap("set_preferences",{food:prefs.includes(x)?prefs.filter(i=>i!==x):[...prefs,x]});const leave=(everywhere:boolean)=>signOut(everywhere).catch(()=>toast("Couldn’t sign out. Check the connection and try again."));return <><div className="page-intro"><div><span>YOUR HOME</span><h2>Settings</h2><p>Make Pigeon work the way your family does.</p></div></div><div className="settings-grid"><section className="settings-card"><SectionHead eyebrow="ACCOUNT" title={account.name}/><p className="settings-help">{account.email}. Only this account can see this home.</p><div className="chips"><button onClick={()=>leave(false)}>Sign out</button><button onClick={()=>leave(true)}>Sign out on every device</button></div></section><section className="settings-card"><SectionHead eyebrow="KITCHEN" title="Food preferences"/><p className="settings-help">Pigeon uses these when suggesting meals.</p><div className="chips">{[...new Set(["Halal","Spicy food","No pork","Vegetarian","Dairy-free","Gluten-free",...prefs])].map(x=><button className={prefs.includes(x)?"active":""} onClick={()=>toggle(x)} key={x}>{prefs.includes(x)&&<Icon name="check"/>}{x}</button>)}</div></section><section className="settings-card"><SectionHead eyebrow="DELIVERIES" title="Notifications"/><div className="setting-toggles">{Object.entries(notifs).map(([k,v])=><label key={k}><p><b>{k[0].toUpperCase()+k.slice(1)}</b><small>{k==="deliveries"?"Household updates and reminders":k==="security"?"Doors, windows, and cameras":"Helpful summaries and alerts"}</small></p><button className={`toggle ${v?"on":""}`} onClick={()=>tap("set_preferences",{notifications:{[k]:!v}})}><i/></button></label>)}</div></section><section className="settings-card"><SectionHead eyebrow="INTEGRATIONS" title="Connected services"/><div className="setting-toggles">{home.connections.filter(c=>c.status!=="suggested").map(c=><label key={c.id}><p><b>{c.name}</b><small>{c.kind} · {c.status==="online"?"Online":c.status==="demo"?"Demo":"Offline"}</small></p></label>)}</div></section></div></>}
