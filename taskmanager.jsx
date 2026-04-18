// TaskManager.jsx — Full React Task Manager (single file, production-ready)
// Paste this into App.jsx or use as a standalone component.
// Requires: React 18+, no other dependencies.

import { useReducer, useEffect, useCallback, useRef, useState } from "react";

// ─── CONSTANTS ───────────────────────────────────────────────────────────────
const STORAGE_KEY = "taskflow_v1";
const CATEGORY_COLORS = {
  Work:     { bg: "rgba(108,139,255,0.12)", text: "#6c8bff" },
  Personal: { bg: "rgba(167,139,250,0.12)", text: "#a78bfa" },
  Health:   { bg: "rgba(62,207,142,0.12)",  text: "#3ecf8e" },
  Learning: { bg: "rgba(245,158,11,0.12)",  text: "#f59e0b" },
  Finance:  { bg: "rgba(248,113,113,0.12)", text: "#f87171" },
  Other:    { bg: "rgba(156,163,175,0.12)", text: "#9ca3af" },
};
const PRIORITIES = ["high", "medium", "low"];
const VIEWS = ["all", "today", "pending", "completed", "overdue"];

// ─── SANITIZE (XSS prevention) ───────────────────────────────────────────────
function sanitize(str) {
  return String(str ?? "")
    .trim()
    .replace(/[<>"'&]/g, (c) =>
      ({ "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "&": "&amp;" }[c])
    );
}

// ─── TASK FACTORY ─────────────────────────────────────────────────────────────
function createTask(data) {
  const title = String(data.title ?? "").trim().slice(0, 120);
  if (!title) throw new Error("Title required");
  return {
    id: crypto.randomUUID(),
    title,
    notes: String(data.notes ?? "").trim().slice(0, 500),
    category: CATEGORY_COLORS[data.category] ? data.category : "Other",
    due: data.due || null,
    priority: PRIORITIES.includes(data.priority) ? data.priority : "medium",
    completed: false,
    createdAt: new Date().toISOString(),
  };
}

// ─── REDUCER ──────────────────────────────────────────────────────────────────
function tasksReducer(state, action) {
  switch (action.type) {
    case "LOAD":       return action.payload;
    case "ADD":        return [action.payload, ...state];
    case "UPDATE":     return state.map((t) => (t.id === action.id ? { ...t, ...action.payload } : t));
    case "TOGGLE":     return state.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t));
    case "DELETE":     return state.filter((t) => t.id !== action.id);
    default:           return state;
  }
}

// ─── HOOKS ────────────────────────────────────────────────────────────────────
function useTasks() {
  const [tasks, dispatch] = useReducer(tasksReducer, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) dispatch({ type: "LOAD", payload: parsed.filter((t) => t?.id && t?.title) });
      }
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); } catch {}
  }, [tasks]);

  const addTask    = useCallback((data) => { const t = createTask(data); dispatch({ type: "ADD", payload: t }); return t; }, []);
  const updateTask = useCallback((id, data) => dispatch({ type: "UPDATE", id, payload: { title: data.title.trim().slice(0, 120), notes: (data.notes ?? "").trim().slice(0, 500), category: data.category, due: data.due || null, priority: data.priority } }), []);
  const toggleTask = useCallback((id) => dispatch({ type: "TOGGLE", id }), []);
  const deleteTask = useCallback((id) => dispatch({ type: "DELETE", id }), []);

  return { tasks, addTask, updateTask, toggleTask, deleteTask };
}

function useToasts() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, icon = "ℹ") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((p) => [...p, { id, msg, icon }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 2500);
  }, []);
  return { toasts, toast: add };
}

// ─── FILTER/SORT LOGIC ────────────────────────────────────────────────────────
function filterAndSort(tasks, { view, filter, sort, search, categoryFilter }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const q = search.toLowerCase();
  return tasks
    .filter((t) => {
      if (q && !t.title.toLowerCase().includes(q) && !(t.notes ?? "").toLowerCase().includes(q)) return false;
      if (categoryFilter && t.category !== categoryFilter) return false;
      const due = t.due ? new Date(t.due + "T00:00:00") : null;
      switch (view) {
        case "today":     return due?.getTime() === today.getTime() && !t.completed;
        case "pending":   return !t.completed;
        case "completed": return t.completed;
        case "overdue":   return due && due < today && !t.completed;
        default:          break;
      }
      if (filter === "pending")   return !t.completed;
      if (filter === "completed") return t.completed;
      return true;
    })
    .sort((a, b) => {
      switch (sort) {
        case "due": {
          if (!a.due && !b.due) return 0;
          if (!a.due) return 1; if (!b.due) return -1;
          return new Date(a.due) - new Date(b.due);
        }
        case "priority": return (["high","medium","low"].indexOf(a.priority)) - (["high","medium","low"].indexOf(b.priority));
        case "alpha":    return a.title.localeCompare(b.title);
        default:         return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });
}

// ─── COMPONENTS ───────────────────────────────────────────────────────────────

/** Checkbox component */
function Checkbox({ checked, onChange }) {
  return (
    <div
      role="checkbox" aria-checked={checked} tabIndex={0}
      onClick={onChange}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onChange()}
      style={{
        width: 20, height: 20, borderRadius: 6, cursor: "pointer", flexShrink: 0,
        border: `1.5px solid ${checked ? "#3ecf8e" : "#343a52"}`,
        background: checked ? "#3ecf8e" : "none",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 700, color: "#fff", transition: "all 0.2s", marginTop: 1,
      }}
    >
      {checked ? "✓" : null}
    </div>
  );
}

/** Task Card component */
function TaskCard({ task, onToggle, onEdit, onDelete }) {
  const [removing, setRemoving] = useState(false);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const c = CATEGORY_COLORS[task.category] ?? CATEGORY_COLORS.Other;
  const priBg = { high: "rgba(248,113,113,0.12)", medium: "rgba(245,158,11,0.12)", low: "rgba(62,207,142,0.12)" };
  const priColor = { high: "#f87171", medium: "#f59e0b", low: "#3ecf8e" };
  const priLabel = { high: "↑ High", medium: "→ Med", low: "↓ Low" };

  let dueLabel = null, dueCls = {};
  if (task.due) {
    const due = new Date(task.due + "T00:00:00");
    const diff = Math.round((due - today) / 86400000);
    let color = "#5c637a", label;
    if (!task.completed) {
      if (diff < 0) { color = "#f87171"; label = `⚠ ${Math.abs(diff)}d overdue`; }
      else if (diff === 0) { color = "#f59e0b"; label = "📅 Today"; }
      else if (diff === 1) { color = "#f59e0b"; label = "📅 Tomorrow"; }
      else label = `📅 ${due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    } else {
      label = `📅 ${due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    }
    dueLabel = <span style={{ fontSize: 11, color }}>{label}</span>;
  }

  const handleDelete = () => {
    setRemoving(true);
    setTimeout(() => onDelete(task.id), 280);
  };

  return (
    <div
      style={{
        background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12,
        padding: "14px 16px", display: "flex", alignItems: "flex-start", gap: 12,
        transition: "all 0.2s", opacity: task.completed ? 0.55 : 1,
        animation: removing ? "removeTask 0.3s forwards" : "slideIn 0.25s cubic-bezier(.4,0,.2,1)",
      }}
      className="task-card-hover"
    >
      <Checkbox checked={task.completed} onChange={() => onToggle(task.id)} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 14, fontWeight: 500, color: task.completed ? "#5c637a" : "#e8eaf0",
          textDecoration: task.completed ? "line-through" : "none", wordBreak: "break-word", lineHeight: 1.4,
        }}>{sanitize(task.title)}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11, fontWeight: 500, padding: "2px 8px", borderRadius: 20, background: c.bg, color: c.text }}>
            {task.category}
          </span>
          <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 20, background: priBg[task.priority], color: priColor[task.priority], textTransform: "uppercase", letterSpacing: "0.5px" }}>
            {priLabel[task.priority]}
          </span>
          {dueLabel}
        </div>
        {task.notes && (
          <div style={{ fontSize: 12, color: "#5c637a", marginTop: 4 }}>
            {sanitize(task.notes).slice(0, 100)}{task.notes.length > 100 ? "…" : ""}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
        <button onClick={() => onEdit(task)} aria-label="Edit" style={{ width: 28, height: 28, borderRadius: 6, border: "none", background: "transparent", cursor: "pointer", fontSize: 14, color: "#5c637a" }}>✏</button>
        <button onClick={handleDelete} aria-label="Delete" style={{ width: 28, height: 28, borderRadius: 6, border: "none", background: "transparent", cursor: "pointer", fontSize: 14, color: "#5c637a" }}>✕</button>
      </div>
    </div>
  );
}

/** Task Form Modal */
function TaskModal({ initial, onSave, onClose }) {
  const [title, setTitle]       = useState(initial?.title ?? "");
  const [notes, setNotes]       = useState(initial?.notes ?? "");
  const [category, setCategory] = useState(initial?.category ?? "Work");
  const [due, setDue]           = useState(initial?.due ?? "");
  const [priority, setPriority] = useState(initial?.priority ?? "medium");
  const [error, setError]       = useState("");
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) { setError("Please enter a task title."); inputRef.current?.focus(); return; }
    onSave({ title: title.trim(), notes, category, due, priority });
    onClose();
  };

  const priorityStyles = (p) => ({
    padding: "8px", borderRadius: 8, border: `1.5px solid ${priority === p ? { high:"#f87171", medium:"#f59e0b", low:"#3ecf8e" }[p] : "#2a2f42"}`,
    cursor: "pointer", textAlign: "center", fontSize: 12, fontWeight: 500,
    background: priority === p ? { high:"rgba(248,113,113,0.12)", medium:"rgba(245,158,11,0.12)", low:"rgba(62,207,142,0.12)" }[p] : "none",
    color: { high:"#f87171", medium:"#f59e0b", low:"#3ecf8e" }[p],
    fontFamily: "inherit", transition: "all 0.15s",
  });

  return (
    <div onClick={(e) => e.target === e.currentTarget && onClose()} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,backdropFilter:"blur(4px)",animation:"fadeOverlay 0.2s ease" }}>
      <div style={{ background:"#161920",border:"1px solid #343a52",borderRadius:16,padding:28,width:"100%",maxWidth:480,boxShadow:"0 4px 24px rgba(0,0,0,0.4)",animation:"slideUp 0.25s cubic-bezier(.4,0,.2,1)" }}>
        <div style={{ fontFamily:"'DM Serif Display',serif",fontSize:20,color:"#e8eaf0",marginBottom:20 }}>
          {initial ? "Edit Task" : "New Task"}
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div style={{ marginBottom:16 }}>
            <label style={{ display:"block",fontSize:12,fontWeight:500,color:"#9aa0b8",marginBottom:6,textTransform:"uppercase",letterSpacing:"0.5px" }}>Task title *</label>
            <input ref={inputRef} value={title} onChange={(e) => { setTitle(e.target.value); setError(""); }} maxLength={120} placeholder="What needs to be done?" style={{ width:"100%",background:"#1e2230",border:`1px solid ${error?"#f87171":"#2a2f42"}`,borderRadius:8,padding:"10px 14px",color:"#e8eaf0",fontSize:14,fontFamily:"inherit",outline:"none" }} />
            <div style={{ display:"flex",justifyContent:"space-between",marginTop:4 }}>
              {error ? <span style={{ fontSize:12,color:"#f87171" }}>{error}</span> : <span />}
              <span style={{ fontSize:11,color:"#5c637a" }}>{title.length}/120</span>
            </div>
          </div>
          <div style={{ marginBottom:16 }}>
            <label style={{ display:"block",fontSize:12,fontWeight:500,color:"#9aa0b8",marginBottom:6,textTransform:"uppercase",letterSpacing:"0.5px" }}>Notes (optional)</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Add details…" style={{ width:"100%",background:"#1e2230",border:"1px solid #2a2f42",borderRadius:8,padding:"10px 14px",color:"#e8eaf0",fontSize:14,fontFamily:"inherit",outline:"none",resize:"vertical",minHeight:72 }} />
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16 }}>
            <div>
              <label style={{ display:"block",fontSize:12,fontWeight:500,color:"#9aa0b8",marginBottom:6,textTransform:"uppercase",letterSpacing:"0.5px" }}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ width:"100%",background:"#1e2230",border:"1px solid #2a2f42",borderRadius:8,padding:"10px 14px",color:"#9aa0b8",fontSize:14,fontFamily:"inherit",outline:"none" }}>
                {Object.keys(CATEGORY_COLORS).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display:"block",fontSize:12,fontWeight:500,color:"#9aa0b8",marginBottom:6,textTransform:"uppercase",letterSpacing:"0.5px" }}>Due date</label>
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} style={{ width:"100%",background:"#1e2230",border:"1px solid #2a2f42",borderRadius:8,padding:"10px 14px",color:"#9aa0b8",fontSize:14,fontFamily:"inherit",outline:"none" }} />
            </div>
          </div>
          <div style={{ marginBottom:16 }}>
            <label style={{ display:"block",fontSize:12,fontWeight:500,color:"#9aa0b8",marginBottom:6,textTransform:"uppercase",letterSpacing:"0.5px" }}>Priority</label>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8 }}>
              {PRIORITIES.map((p) => (
                <button key={p} type="button" onClick={() => setPriority(p)} style={priorityStyles(p)}>
                  {{ high:"↑ High", medium:"→ Medium", low:"↓ Low" }[p]}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display:"flex",gap:8,justifyContent:"flex-end",marginTop:24 }}>
            <button type="button" onClick={onClose} style={{ padding:"9px 16px",borderRadius:8,border:"1px solid #343a52",background:"transparent",color:"#9aa0b8",cursor:"pointer",fontSize:13,fontWeight:500,fontFamily:"inherit" }}>Cancel</button>
            <button type="submit" style={{ padding:"9px 16px",borderRadius:8,border:"none",background:"#6c8bff",color:"#fff",cursor:"pointer",fontSize:13,fontWeight:500,fontFamily:"inherit" }}>
              {initial ? "Save Changes" : "Add Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Toast notification */
function ToastList({ toasts }) {
  return (
    <div style={{ position:"fixed",bottom:24,right:24,display:"flex",flexDirection:"column",gap:8,zIndex:200 }}>
      {toasts.map((t) => (
        <div key={t.id} style={{ background:"#1e2230",border:"1px solid #343a52",borderRadius:8,padding:"12px 16px",fontSize:13,color:"#e8eaf0",display:"flex",alignItems:"center",gap:8,boxShadow:"0 4px 24px rgba(0,0,0,0.4)",animation:"toastIn 0.3s cubic-bezier(.4,0,.2,1)",minWidth:220 }}>
          <span>{t.icon}</span><span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

// ─── MAIN APP ──────────────────────────────────────────────────────────────────
export default function TaskManager() {
  const { tasks, addTask, updateTask, toggleTask, deleteTask } = useTasks();
  const { toasts, toast } = useToasts();
  const [view, setView]               = useState("all");
  const [filter, setFilter]           = useState("all");
  const [sort, setSort]               = useState("created");
  const [search, setSearch]           = useState("");
  const [categoryFilter, setCatFilter]= useState(null);
  const [modal, setModal]             = useState(null); // null | 'add' | task object

  // Keyboard shortcut
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") setModal(null);
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setModal("add"); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleSave = (data) => {
    if (modal && typeof modal === "object") { updateTask(modal.id, data); toast("Task updated", "✏"); }
    else { addTask(data); toast("Task added ✓", "🟢"); }
  };

  const handleDelete = (id) => { deleteTask(id); toast("Task deleted", "🗑"); };

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const totalTasks = tasks.length;
  const doneTasks  = tasks.filter((t) => t.completed).length;
  const pendingTasks = tasks.filter((t) => !t.completed).length;
  const overdueTasks = tasks.filter((t) => !t.completed && t.due && new Date(t.due + "T00:00:00") < today).length;
  const pct = totalTasks ? Math.round(doneTasks / totalTasks * 100) : 0;

  const counts = {
    all: totalTasks,
    today: tasks.filter((t) => !t.completed && t.due && new Date(t.due + "T00:00:00").getTime() === today.getTime()).length,
    pending: pendingTasks,
    completed: doneTasks,
    overdue: overdueTasks,
  };

  const viewTitles = { all:"All Tasks", today:"Today", pending:"Pending", completed:"Completed", overdue:"Overdue" };
  const filtered = filterAndSort(tasks, { view, filter, sort, search, categoryFilter });
  const activeTasks = filtered.filter((t) => !t.completed);
  const completedTasks = filtered.filter((t) => t.completed);
  const cats = [...new Set(tasks.map((t) => t.category))].sort();

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500&display=swap');
        :root{--surface:#161920;--surface2:#1e2230;--surface3:#252a3a;--border:#2a2f42;--border2:#343a52;--accent:#6c8bff;--text:#e8eaf0;--text2:#9aa0b8;--text3:#5c637a}
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:#0d0f12;font-family:'DM Sans',sans-serif;color:#e8eaf0}
        @keyframes slideIn{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes removeTask{to{opacity:0;transform:translateX(20px)}}
        @keyframes fadeOverlay{from{opacity:0}to{opacity:1}}
        @keyframes slideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes toastIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}
        .task-card-hover:hover{border-color:#343a52!important;background:#1e2230!important}
      `}</style>

      <div style={{ display:"grid",gridTemplateColumns:"260px 1fr",minHeight:"100vh" }}>
        {/* SIDEBAR */}
        <aside style={{ background:"var(--surface)",borderRight:"1px solid var(--border)",display:"flex",flexDirection:"column",position:"sticky",top:0,height:"100vh",overflowY:"auto" }}>
          <div style={{ padding:"28px 24px 20px",borderBottom:"1px solid var(--border)" }}>
            <div style={{ fontFamily:"'DM Serif Display',serif",fontSize:22,letterSpacing:"-0.5px",display:"flex",alignItems:"center",gap:10 }}>
              <span style={{ width:10,height:10,borderRadius:"50%",background:"#6c8bff",boxShadow:"0 0 12px #6c8bff",display:"inline-block" }} />
              Taskflow
            </div>
          </div>
          <nav style={{ padding:"16px 12px",flex:1 }}>
            {[["all","⊞","All Tasks"],["today","☀","Today"],["pending","◷","Pending"],["completed","✓","Completed"],["overdue","⚠","Overdue"]].map(([v,icon,label]) => (
              <button key={v} onClick={() => { setView(v); setCatFilter(null); }} style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:8,cursor:"pointer",color:view===v&&!categoryFilter?"#6c8bff":"#9aa0b8",background:view===v&&!categoryFilter?"rgba(108,139,255,0.12)":"none",fontWeight:view===v&&!categoryFilter?500:400,border:"none",width:"100%",textAlign:"left",fontSize:14,fontFamily:"inherit",marginBottom:2,transition:"all 0.15s" }}>
                <span style={{ width:20,textAlign:"center" }}>{icon}</span>
                <span style={{ flex:1 }}>{label}</span>
                <span style={{ fontSize:11,fontWeight:600,background:"#252a3a",color:"#9aa0b8",padding:"2px 7px",borderRadius:20 }}>{counts[v]}</span>
              </button>
            ))}
            <div style={{ fontSize:10,fontWeight:600,textTransform:"uppercase",letterSpacing:"1.5px",color:"#5c637a",padding:"8px 12px 6px",marginTop:8 }}>Categories</div>
            {cats.map((cat) => {
              const c = CATEGORY_COLORS[cat] ?? CATEGORY_COLORS.Other;
              const active = categoryFilter === cat;
              return (
                <div key={cat} onClick={() => setCatFilter(active ? null : cat)} style={{ display:"flex",alignItems:"center",gap:8,padding:"8px 12px",borderRadius:8,cursor:"pointer",background:active?"#1e2230":"none",marginBottom:2,transition:"all 0.15s" }}>
                  <span style={{ width:8,height:8,borderRadius:"50%",background:c.text,flexShrink:0 }} />
                  <span style={{ flex:1,fontSize:13,color:"#9aa0b8" }}>{cat}</span>
                  <span style={{ fontSize:11,color:"#5c637a" }}>{tasks.filter((t) => t.category === cat).length}</span>
                </div>
              );
            })}
          </nav>
          <div style={{ margin:12,padding:"16px",background:"#1e2230",borderRadius:12,border:"1px solid #2a2f42" }}>
            <div style={{ fontSize:11,fontWeight:600,textTransform:"uppercase",letterSpacing:"1px",color:"#5c637a",marginBottom:12 }}>Progress</div>
            <div style={{ background:"#252a3a",borderRadius:20,height:6,marginBottom:8,overflow:"hidden" }}>
              <div style={{ height:"100%",borderRadius:20,background:"linear-gradient(90deg,#6c8bff,#3ecf8e)",width:`${pct}%`,transition:"width 0.5s cubic-bezier(.4,0,.2,1)" }} />
            </div>
            <div style={{ display:"flex",justifyContent:"space-between",fontSize:12,color:"#5c637a" }}>
              <span style={{ color:"#9aa0b8" }}>{doneTasks} of {totalTasks} done</span>
              <span>{pct}%</span>
            </div>
          </div>
        </aside>

        {/* MAIN */}
        <main style={{ display:"flex",flexDirection:"column",minHeight:"100vh" }}>
          {/* Top bar */}
          <div style={{ padding:"20px 32px 0",display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:16 }}>
            <div>
              <div style={{ fontFamily:"'DM Serif Display',serif",fontSize:28,letterSpacing:"-0.5px",lineHeight:1.2 }}>{categoryFilter || viewTitles[view]}</div>
              <div style={{ fontSize:13,color:"#5c637a",marginTop:2 }}>{new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</div>
            </div>
            <button onClick={() => setModal("add")} style={{ marginTop:4,display:"inline-flex",alignItems:"center",gap:6,padding:"9px 16px",borderRadius:8,border:"none",background:"#6c8bff",color:"#fff",cursor:"pointer",fontSize:13,fontWeight:500,fontFamily:"inherit",whiteSpace:"nowrap" }}>+ Add Task</button>
          </div>

          {/* Stats */}
          <div style={{ padding:"16px 32px 0",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:4 }}>
            {[["Total",totalTasks,"all tasks","#6c8bff"],["Done",doneTasks,"completed","#3ecf8e"],["Pending",pendingTasks,"in progress","#f59e0b"],["Overdue",overdueTasks,"past due","#f87171"]].map(([label,val,sub,color]) => (
              <div key={label} style={{ background:"#161920",border:"1px solid #2a2f42",borderRadius:12,padding:"16px 20px" }}>
                <div style={{ fontSize:11,fontWeight:500,textTransform:"uppercase",letterSpacing:"1px",color:"#5c637a",marginBottom:8 }}>{label}</div>
                <div style={{ fontSize:28,fontWeight:600,lineHeight:1,color }}>{val}</div>
                <div style={{ fontSize:12,color:"#5c637a",marginTop:4 }}>{sub}</div>
              </div>
            ))}
          </div>

          {/* Toolbar */}
          <div style={{ padding:"12px 32px",display:"flex",gap:10,alignItems:"center",flexWrap:"wrap" }}>
            <div style={{ position:"relative",flex:1,minWidth:200,maxWidth:380 }}>
              <span style={{ position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",color:"#5c637a",pointerEvents:"none" }}>⌕</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks…" maxLength={100} style={{ width:"100%",background:"#1e2230",border:"1px solid #2a2f42",borderRadius:8,padding:"9px 12px 9px 34px",color:"#e8eaf0",fontSize:13,fontFamily:"inherit",outline:"none" }} />
            </div>
            <div style={{ display:"flex",gap:4,background:"#1e2230",border:"1px solid #2a2f42",borderRadius:8,padding:3 }}>
              {["all","pending","completed"].map((f) => (
                <button key={f} onClick={() => setFilter(f)} style={{ padding:"5px 12px",borderRadius:6,border:"none",background:filter===f?"#252a3a":"none",color:filter===f?"#e8eaf0":"#5c637a",fontSize:12,fontWeight:500,cursor:"pointer",fontFamily:"inherit",transition:"all 0.15s" }}>
                  {f === "all" ? "All" : f === "pending" ? "Active" : "Done"}
                </button>
              ))}
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} style={{ background:"#1e2230",border:"1px solid #2a2f42",borderRadius:8,padding:"9px 12px",color:"#9aa0b8",fontSize:13,fontFamily:"inherit",outline:"none",cursor:"pointer" }}>
              <option value="created">Newest first</option>
              <option value="due">By due date</option>
              <option value="priority">By priority</option>
              <option value="alpha">Alphabetical</option>
            </select>
          </div>

          {/* Task List */}
          <div style={{ padding:"0 32px 32px",flex:1,overflowY:"auto" }}>
            {filtered.length === 0 ? (
              <div style={{ textAlign:"center",padding:"64px 32px",animation:"slideIn 0.4s ease" }}>
                <div style={{ fontSize:48,opacity:0.35,marginBottom:16 }}>{search ? "⌕" : "✓"}</div>
                <div style={{ fontFamily:"'DM Serif Display',serif",fontSize:22,marginBottom:6 }}>{search ? "No results" : "All clear!"}</div>
                <div style={{ fontSize:14,color:"#5c637a",maxWidth:280,margin:"0 auto 20px" }}>{search ? `No tasks match "${search}"` : "No tasks here. Add one to get started."}</div>
                {!search && <button onClick={() => setModal("add")} style={{ padding:"9px 16px",borderRadius:8,border:"none",background:"#6c8bff",color:"#fff",cursor:"pointer",fontSize:13,fontWeight:500,fontFamily:"inherit" }}>+ Add Task</button>}
              </div>
            ) : (
              <div style={{ display:"flex",flexDirection:"column",gap:6 }}>
                {activeTasks.length > 0 && completedTasks.length > 0 && (
                  <div style={{ display:"flex",alignItems:"center",gap:10,padding:"12px 0 8px",color:"#5c637a",fontSize:12,fontWeight:600,textTransform:"uppercase",letterSpacing:"1px" }}>
                    <span>Active ({activeTasks.length})</span>
                    <div style={{ flex:1,height:1,background:"#2a2f42" }} />
                  </div>
                )}
                {activeTasks.map((t) => <TaskCard key={t.id} task={t} onToggle={toggleTask} onEdit={(t) => setModal(t)} onDelete={handleDelete} />)}
                {completedTasks.length > 0 && (
                  <>
                    <div style={{ display:"flex",alignItems:"center",gap:10,padding:"12px 0 8px",color:"#5c637a",fontSize:12,fontWeight:600,textTransform:"uppercase",letterSpacing:"1px" }}>
                      <span>Completed ({completedTasks.length})</span>
                      <div style={{ flex:1,height:1,background:"#2a2f42" }} />
                    </div>
                    {completedTasks.map((t) => <TaskCard key={t.id} task={t} onToggle={toggleTask} onEdit={(t) => setModal(t)} onDelete={handleDelete} />)}
                  </>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modal */}
      {modal && <TaskModal initial={typeof modal === "object" ? modal : null} onSave={handleSave} onClose={() => setModal(null)} />}

      {/* Toasts */}
      <ToastList toasts={toasts} />
    </>
  );
}
