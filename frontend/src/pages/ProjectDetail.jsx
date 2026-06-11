import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "@/components/Header";
import api, { API } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import {
  ArrowLeft, CircleNotch, DownloadSimple, FloppyDisk, WarningCircle, Microphone, CheckCircle
} from "@phosphor-icons/react";

const VoiceCard = ({ voice, selected, onSelect, disabled }) => (
  <button
    onClick={() => !disabled && onSelect(voice.id)}
    disabled={disabled}
    className={`text-left p-4 border transition-all rounded-2xl ${selected ? "border-white bg-white/10" : "border-m-line hover:border-white/50 bg-transparent"} ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
    data-testid={`voice-${voice.id}`}
  >
    <div className="flex items-start justify-between">
      <div>
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-m-text4">{voice.gender}</div>
        <div className="font-display text-lg text-white mt-0.5">{voice.name}</div>
      </div>
      {selected && <CheckCircle size={18} className="text-white" weight="fill"/>}
    </div>
    <div className="text-[11px] text-m-text3 mt-2 font-mono">{voice.style}</div>
  </button>
);

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [project, setProject] = useState(null);
  const [voices, setVoices] = useState([]);
  const [voiceId, setVoiceId] = useState("");
  const [script, setScript] = useState("");
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) navigate("/login", { replace: true });
  }, [user, loading, navigate]);

  const fetchProject = useCallback(async () => {
    try {
      const { data } = await api.get(`/projects/${id}`);
      setProject(data);
      setScript((prev) => prev || data.script || "");
      setVoiceId((prev) => prev || data.voice_id || "");
    } catch (e) {
      toast.error("Project not found");
      navigate("/dashboard");
    } finally { setFetching(false); }
  }, [id, navigate]);

  const fetchVoices = useCallback(async () => {
    try {
      const { data } = await api.get("/voices");
      setVoices(data.voices);
      setVoiceId((prev) => prev || data.voices?.[0]?.id || "");
    } catch (e) { /* ignore */ }
  }, []);

  useEffect(() => { if (user) { fetchProject(); fetchVoices(); } }, [user, fetchProject, fetchVoices]);

  useEffect(() => {
    if (!project) return;
    if (["analyzing","rendering","uploading","downloading"].includes(project.status)) {
      const t = setInterval(fetchProject, 3500);
      return () => clearInterval(t);
    }
  }, [project, fetchProject]);

  const saveScript = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch(`/projects/${id}`, { script });
      setProject(data);
      toast.success("Script saved");
    } catch { toast.error("Save failed"); }
    finally { setSaving(false); }
  };

  const generateVoice = async () => {
    if (!voiceId) { toast.error("Pick a voice first"); return; }
    if (!script.trim()) { toast.error("Script is empty"); return; }
    setRendering(true);
    try {
      await api.post(`/projects/${id}/generate-voice`, { voice_id: voiceId, script });
      toast.success("Rendering voiceover…");
      fetchProject();
    } catch (e) { toast.error(e?.response?.data?.detail || "Render failed"); }
    finally { setRendering(false); }
  };

  const downloadFinal = async () => {
    if (!project?.output_filename) return;
    try {
      const url = `${API}/files/output/${project.output_filename}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("fail");
      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${project.title || "ostar"}_voiceover.mp4`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch { toast.error("Download failed"); }
  };

  if (loading || fetching || !project) {
    return (
      <div className="min-h-screen bg-m-bg">
        <Header/>
        <div className="px-5 md:px-10 py-24 text-m-text3 font-mono text-xs uppercase tracking-widest">Loading project…</div>
      </div>
    );
  }

  const srcUrl = project.video_filename ? `${API}/files/source/${project.video_filename}` : null;
  const outUrl = project.output_filename ? `${API}/files/output/${project.output_filename}` : null;
  const inProgress = ["analyzing","rendering","uploading","downloading"].includes(project.status);

  return (
    <div className="min-h-screen bg-m-bg text-m-text" data-testid="project-detail-page">
      <Header/>

      <div className="px-5 md:px-10 pt-10 pb-6">
        <button
          onClick={() => navigate("/dashboard")}
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-m-text3 hover:text-white transition-colors"
          data-testid="back-to-dashboard"
        >
          <ArrowLeft size={12}/> Back to studio
        </button>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text4">{project.project_id}</div>
            <h1 className="font-display text-4xl md:text-5xl text-white leading-tight mt-2" data-testid="project-title">
              {project.title}
            </h1>
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-m-text3">
            status · <span className="text-white">{project.status}</span>
          </div>
        </div>
      </div>

      {project.error && (
        <div className="px-5 md:px-10 pb-6">
          <div className="border border-red-900/60 bg-red-950/30 p-4 flex items-start gap-3 text-red-200 text-sm rounded-2xl">
            <WarningCircle size={20} className="mt-0.5"/>
            <div>
              <div className="font-medium">Something went wrong</div>
              <div className="text-red-300/80 mt-1 font-mono text-xs">{project.error}</div>
            </div>
          </div>
        </div>
      )}

      <div className="px-5 md:px-10 pb-24 grid lg:grid-cols-3 gap-6">
        {/* Video pane */}
        <div className="lg:col-span-2 space-y-6">
          <div className="shell aspect-video overflow-hidden bg-black">
            {outUrl && project.status === "ready" ? (
              <video src={outUrl} controls className="w-full h-full object-contain" data-testid="final-video"/>
            ) : srcUrl ? (
              <video src={srcUrl} controls muted className="w-full h-full object-contain" data-testid="source-video"/>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-m-text3 font-mono text-xs">No video</div>
            )}
          </div>

          <div className="shell overflow-hidden">
            <div className="px-5 py-4 border-b border-m-line flex items-center justify-between">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3">narration · ai draft</div>
              <button
                onClick={saveScript}
                disabled={saving || inProgress || !script}
                className="text-[11px] font-mono uppercase tracking-[0.18em] text-white hover:text-m-text2 disabled:opacity-40 inline-flex items-center gap-2"
                data-testid="save-script-btn"
              >
                {saving ? <CircleNotch size={12} className="animate-spin"/> : <FloppyDisk size={12}/>} Save
              </button>
            </div>
            {project.status === "analyzing" ? (
              <div className="p-10 flex items-center gap-4 text-m-text3">
                <CircleNotch size={24} className="animate-spin text-white"/>
                <div>
                  <div className="font-display text-xl text-white">O* is watching the footage…</div>
                  <div className="text-[11px] font-mono mt-1 tracking-[0.18em] uppercase">Gemini 3 Pro · understanding scene</div>
                </div>
              </div>
            ) : (
              <textarea
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="w-full min-h-[260px] bg-transparent p-5 text-white placeholder-m-text4 outline-none resize-none leading-relaxed"
                placeholder="Script will appear here once analysis completes."
                data-testid="script-textarea"
              />
            )}
          </div>
        </div>

        {/* Controls pane */}
        <aside className="space-y-6">
          <div className="shell p-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3 mb-4">choose a voice</div>
            <div className="grid grid-cols-1 gap-2">
              {voices.map((v) => (
                <VoiceCard key={v.id} voice={v} selected={voiceId === v.id} onSelect={setVoiceId} disabled={inProgress}/>
              ))}
            </div>
          </div>

          <div className="shell p-5 space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3">render</div>
            <button
              onClick={generateVoice}
              disabled={rendering || inProgress || project.status === "analyzing" || !script}
              className="btn-m w-full justify-center"
              data-testid="generate-voice-btn"
            >
              {project.status === "rendering" || rendering ? <CircleNotch size={14} className="animate-spin"/> : <Microphone size={14}/>}
              {project.status === "rendering" ? "Rendering…" : project.status === "ready" ? "Regenerate" : "Generate voiceover"}
            </button>

            <button
              onClick={downloadFinal}
              disabled={!outUrl || project.status !== "ready"}
              className="btn-m-ghost w-full justify-center"
              data-testid="download-btn"
            >
              <DownloadSimple size={14}/> Download MP4
            </button>

            {project.voice_name && (
              <div className="pt-3 border-t border-m-line font-mono text-[10px] text-m-text3 uppercase tracking-[0.18em]">
                last voice · <span className="text-white">{project.voice_name}</span>
              </div>
            )}
          </div>

          <div className="shell p-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3 mb-3">tips</div>
            <ul className="text-[11px] text-m-text3 space-y-2 leading-relaxed font-mono">
              <li>· Edit the script before rendering for the best result.</li>
              <li>· Switch voices and re-render — your video is preserved.</li>
              <li>· Short, focused clips (15–90s) produce the cleanest narration.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
