import React, { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import {
  UploadSimple, FilmSlate, Trash, ArrowRight, CircleNotch,
  CheckCircle, WarningCircle, Sparkle, YoutubeLogo, LinkSimple
} from "@phosphor-icons/react";

const StatusBadge = ({ status }) => {
  const map = {
    downloading:  { label: "Fetching",     cls: "bg-white/5 text-white border-white/20" },
    analyzing:    { label: "Analyzing",    cls: "bg-white/5 text-white border-white/20" },
    script_ready: { label: "Script ready", cls: "bg-white/10 text-white border-white/30" },
    rendering:    { label: "Rendering",    cls: "bg-white/5 text-white border-white/20" },
    ready:        { label: "Ready",        cls: "bg-white text-black border-white" },
    failed:       { label: "Failed",       cls: "bg-red-950/40 text-red-300 border-red-900/60" },
    uploading:    { label: "Uploading",    cls: "bg-white/5 text-m-text3 border-m-line" },
  };
  const s = map[status] || map.uploading;
  const spin = ["analyzing", "rendering", "downloading"].includes(status);
  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1 border ${s.cls} text-[10px] font-mono uppercase tracking-[0.18em] rounded-full`}>
      {spin && <CircleNotch size={10} className="animate-spin"/>}
      {status === "ready" && <CheckCircle size={10}/>}
      {status === "failed" && <WarningCircle size={10}/>}
      {s.label}
    </span>
  );
};

export default function Dashboard() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [title, setTitle] = useState("");
  const fileRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [mode, setMode] = useState("file"); // "file" | "youtube"
  const [youtubeUrl, setYoutubeUrl] = useState("");

  useEffect(() => {
    if (!loading && !user) navigate("/login", { replace: true });
  }, [user, loading, navigate]);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/projects");
      setProjects(data);
    } catch (e) { /* ignore */ }
  }, []);

  useEffect(() => { if (user) load(); }, [user, load]);

  useEffect(() => {
    const inProgress = projects.some(p => ["analyzing","rendering","uploading","downloading"].includes(p.status));
    if (!inProgress) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [projects, load]);

  const onFile = (f) => {
    if (!f) return;
    if (!f.type.startsWith("video/")) { toast.error("Please choose a video file"); return; }
    setSelectedFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
  };

  const handleUpload = async () => {
    if (mode === "youtube") return handleYoutubeUpload();
    if (!selectedFile) { toast.error("Pick a video first"); return; }
    if (!title.trim()) { toast.error("Give your project a title"); return; }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("title", title.trim());
      form.append("video", selectedFile);
      const { data } = await api.post("/projects/upload", form, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      toast.success("Uploaded — O* is watching it now");
      setSelectedFile(null); setTitle("");
      if (fileRef.current) fileRef.current.value = "";
      await load();
      navigate(`/project/${data.project_id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Upload failed");
    } finally { setBusy(false); }
  };

  const handleYoutubeUpload = async () => {
    const url = youtubeUrl.trim();
    if (!url) { toast.error("Paste a YouTube URL first"); return; }
    if (!/youtu\.?be/.test(url)) { toast.error("Only YouTube links are supported"); return; }
    if (!title.trim()) { toast.error("Give your project a title"); return; }
    setBusy(true);
    try {
      const { data } = await api.post("/projects/upload-youtube", { title: title.trim(), url });
      toast.success("Fetching from YouTube — O* will narrate next");
      setYoutubeUrl(""); setTitle("");
      await load();
      navigate(`/project/${data.project_id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "YouTube import failed");
    } finally { setBusy(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this project?")) return;
    try { await api.delete(`/projects/${id}`); toast.success("Deleted"); load(); }
    catch { toast.error("Delete failed"); }
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center bg-m-bg text-m-text3 font-mono text-xs tracking-widest uppercase">Loading…</div>;
  }

  return (
    <div className="min-h-screen bg-m-bg text-m-text" data-testid="dashboard-page">
      <Header/>

      {/* HEADER STRIP */}
      <section className="px-5 md:px-10 pt-12 pb-6">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-m-text3 flex items-center gap-3 mb-4">
          <span className="w-10 h-px bg-m-line"></span>
          studio · projects
        </div>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="pixel-hero text-5xl md:text-6xl lg:text-7xl">
            HI, {(user.name?.split(" ")[0] || "creator").toUpperCase()}.
          </h1>
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-m-text3 tabular">
            ({String(projects.length).padStart(2, "0")}) projects
          </div>
        </div>
      </section>

      {/* UPLOAD SECTION */}
      <section className="px-5 md:px-10 pb-12">
        {/* Mode pills */}
        <div className="flex items-center gap-2 mb-4 font-mono text-[10px] uppercase tracking-[0.16em]" data-testid="upload-mode-tabs">
          <button
            onClick={() => setMode("file")}
            className={`px-4 py-2 rounded-full border transition-colors flex items-center gap-2 ${mode === "file" ? "bg-white text-black border-white" : "bg-transparent text-m-text2 border-m-line hover:border-white"}`}
            data-testid="tab-file"
          >
            <UploadSimple size={12}/> Upload file
          </button>
          <button
            onClick={() => setMode("youtube")}
            className={`px-4 py-2 rounded-full border transition-colors flex items-center gap-2 ${mode === "youtube" ? "bg-white text-black border-white" : "bg-transparent text-m-text2 border-m-line hover:border-white"}`}
            data-testid="tab-youtube"
          >
            <YoutubeLogo size={12}/> YouTube link
          </button>
        </div>

        <div className="grid md:grid-cols-12 gap-6">
          {mode === "file" ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault(); setDragOver(false);
                const f = e.dataTransfer.files?.[0]; onFile(f);
              }}
              onClick={() => fileRef.current?.click()}
              className={`md:col-span-8 shell p-10 md:p-14 cursor-pointer hover:bg-white/5 transition-colors ${dragOver ? "bg-white/5 border-white/30" : ""}`}
              data-testid="upload-dropzone"
            >
              <input
                ref={fileRef} type="file" accept="video/*" hidden
                onChange={(e) => onFile(e.target.files?.[0])}
                data-testid="upload-file-input"
              />
              <div className="flex items-start gap-6">
                <div className="border border-m-line p-4 rounded-full">
                  <UploadSimple size={24} className="text-white"/>
                </div>
                <div className="flex-1">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3">step 01</div>
                  <h2 className="font-display text-3xl md:text-4xl text-white mt-2 leading-tight">
                    {selectedFile ? "Ready to begin?" : "Drop a silent video"}
                  </h2>
                  <p className="text-m-text3 text-sm mt-3 max-w-md">
                    {selectedFile
                      ? <>Selected: <span className="text-white font-mono text-xs">{selectedFile.name}</span> ({(selectedFile.size/1024/1024).toFixed(1)} MB)</>
                      : "MP4, MOV, WebM up to 100MB. O* will analyse the scene and draft a presentation."}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="md:col-span-8 shell p-10 md:p-14" data-testid="upload-youtube-pane">
              <div className="flex items-start gap-6">
                <div className="border border-m-line p-4 rounded-full">
                  <YoutubeLogo size={24} className="text-white" weight="duotone"/>
                </div>
                <div className="flex-1">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3">step 01</div>
                  <h2 className="font-display text-3xl md:text-4xl text-white mt-2 leading-tight">Paste a YouTube link</h2>
                  <p className="text-m-text3 text-sm mt-3 max-w-md">
                    O* will fetch the video, mute the original audio, and write a presentation around what it sees.
                  </p>
                  <div className="mt-6 flex items-center gap-2 border border-m-line focus-within:border-white/50 transition-colors rounded-full pl-4 pr-1 py-1 max-w-xl bg-black/30">
                    <LinkSimple size={14} className="text-m-text3"/>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => {
                        setYoutubeUrl(e.target.value);
                        if (!title) {
                          try {
                            const m = e.target.value.match(/[?&]v=([^&]+)/) || e.target.value.match(/youtu\.be\/([^?&]+)/);
                            if (m) setTitle(`YouTube · ${m[1]}`);
                          } catch { /* noop */ }
                        }
                      }}
                      placeholder="https://www.youtube.com/watch?v=…"
                      className="flex-1 bg-transparent outline-none py-2 text-sm text-white placeholder-m-text4"
                      data-testid="upload-youtube-input"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="md:col-span-4 shell p-7 md:p-9 flex flex-col">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3">step 02</div>
            <h3 className="font-display text-2xl text-white mt-2">Title</h3>
            <input
              type="text" value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sunday pasta reel"
              className="mt-6 bg-transparent border-b border-m-line focus:border-white outline-none px-1 py-3 text-white placeholder-m-text4"
              data-testid="upload-title-input"
            />
            <button
              onClick={handleUpload}
              disabled={busy || (mode === "file" ? !selectedFile : !youtubeUrl.trim())}
              className="btn-m mt-auto pt-3 justify-center"
              data-testid="upload-submit-btn"
            >
              {busy ? <CircleNotch size={14} className="animate-spin"/> : <Sparkle size={14}/>}
              {busy ? (mode === "youtube" ? "Fetching…" : "Uploading…") : "Begin analysis"}
            </button>
          </div>
        </div>
      </section>

      {/* PROJECTS */}
      <section className="px-5 md:px-10 pb-24" data-testid="projects-section">
        <div className="flex items-baseline justify-between mb-5 border-b border-m-line pb-4">
          <h2 className="font-display text-2xl md:text-3xl text-white">Projects</h2>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-m-text3">archive ↓</div>
        </div>

        {projects.length === 0 ? (
          <div className="py-16 text-center shell" data-testid="empty-projects">
            <FilmSlate size={32} className="text-m-text4 mx-auto mb-4"/>
            <div className="font-display text-2xl text-white">No projects yet</div>
            <div className="text-m-text3 text-sm mt-2 font-mono">Upload your first silent video to get started.</div>
          </div>
        ) : (
          <div className="grid gap-3" data-testid="projects-list">
            {projects.map((p) => (
              <article
                key={p.project_id}
                className="shell p-5 md:p-6 hover:bg-white/[0.03] transition-colors grid grid-cols-12 gap-4 items-center group cursor-pointer"
                onClick={() => navigate(`/project/${p.project_id}`)}
                data-testid={`project-row-${p.project_id}`}
              >
                <div className="col-span-12 md:col-span-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-m-text4">{p.project_id}</div>
                  <h3 className="font-display text-xl md:text-2xl text-white mt-1 leading-tight">{p.title}</h3>
                </div>
                <div className="col-span-6 md:col-span-3"><StatusBadge status={p.status}/></div>
                <div className="col-span-6 md:col-span-3 font-mono text-[11px] text-m-text3 tabular">
                  {p.voice_name ? `Voice · ${p.voice_name}` : "Voice · —"}
                </div>
                <div className="col-span-12 md:col-span-1 flex items-center justify-end gap-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(p.project_id); }}
                    className="p-2 border border-transparent hover:border-m-line text-m-text4 hover:text-white transition-colors rounded-full"
                    data-testid={`project-delete-${p.project_id}`}
                  >
                    <Trash size={12}/>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); navigate(`/project/${p.project_id}`); }}
                    className="p-2 border border-m-line hover:border-white text-white transition-colors rounded-full"
                    data-testid={`project-open-${p.project_id}`}
                  >
                    <ArrowRight size={12}/>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
