import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowUpRight, ChefHat, Code, GraduationCap, Microphone,
  VideoCamera, Sparkle, DownloadSimple, Check, Waveform, FilmSlate, Briefcase
} from "@phosphor-icons/react";

const useCases = [
  { icon: ChefHat, title: "Cooking reels", desc: "Silent stovetop footage becomes step-by-step recipes with temperature, timing and tips read aloud." },
  { icon: Code, title: "Project demos", desc: "Screen recordings turn into crisp founder-style walkthroughs ready for investors and socials." },
  { icon: GraduationCap, title: "Tutorials & how-tos", desc: "Quiet demonstration videos turn into a polished, narrator-led tutorial in seconds." },
  { icon: Briefcase, title: "Pitch & sales", desc: "Voiceless product clips become persuasive sales narratives — same footage, instant story." },
  { icon: FilmSlate, title: "B-roll & vlogs", desc: "Layer a thoughtful narrator over your silent travel reels and personal vlogs." },
  { icon: Waveform, title: "Podcast clips", desc: "Turn captioned reels into actual spoken-word clips for distribution." },
];

const steps = [
  { n: "01", icon: VideoCamera, title: "Upload or paste a link", desc: "Drop a muted MP4/MOV/WebM, or paste a YouTube URL — O* will fetch it for you." },
  { n: "02", icon: Sparkle, title: "O* understands the context", desc: "Gemini 3 Pro doesn't just describe — it grasps the subject, technique and intent behind the footage." },
  { n: "03", icon: Microphone, title: "Pick a voice", desc: "Six premium OpenAI voices. Energetic creator, deep documentary, smooth host — your call." },
  { n: "04", icon: DownloadSimple, title: "Download with an O* opener", desc: "O* renders the narrated presentation with the signature opening screen — ready to publish." },
];

const pricing = [
  {
    name: "Beta", price: "Free", desc: "While we're in private beta",
    features: ["Up to 3 projects", "Videos up to 60s", "6 premium voices", "Downloadable MP4"],
    cta: "Start free",
  },
  {
    name: "Creator", price: "$19", suffix: "/mo", desc: "For the consistently quiet",
    features: ["Unlimited projects", "Videos up to 5 min", "Voice cloning beta", "Priority rendering", "Commercial license"],
    cta: "Join waitlist", featured: true,
  },
  {
    name: "Studio", price: "Custom", desc: "Teams and agencies",
    features: ["Everything in Creator", "Brand voice profiles", "Bulk processing", "API access", "Dedicated support"],
    cta: "Talk to us",
  },
];

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { window.scrollTo(0, 0); }, []);
  const cta = () => navigate(user ? "/dashboard" : "/login");

  return (
    <div className="min-h-screen bg-white text-ink-900">
      <Header />

      {/* HERO */}
      <section className="px-6 md:px-12 lg:px-16 pt-20 md:pt-28 pb-16 md:pb-24 relative" data-testid="hero-section">
        <div className="max-w-6xl">
          <div className="font-mono text-xs uppercase tracking-[0.18em] text-ink-500 mb-10 animate-fade-up flex items-center gap-3">
            <span className="w-8 h-px bg-ink-300"></span>
            EST. 2026 · CINEMATIC AI VOICEOVERS · BETA
          </div>

          <h1
            className="font-display text-ink-900 animate-fade-up"
            style={{ fontSize: "clamp(3.5rem, 11vw, 12rem)", lineHeight: 0.88 }}
            data-testid="hero-headline"
          >
            SILENT VIDEO,<br />
            VOCAL SOUL.
          </h1>

          <p
            className="mt-10 max-w-2xl text-ink-700 text-lg md:text-xl leading-relaxed animate-fade-up"
            style={{ animationDelay: "120ms" }}
          >
            O* watches your muted footage, understands its full context, and writes a presentation-style narration that actually explains the subject. Then it speaks it, prepends an O* opener, and renders the finished video — ready to share.
          </p>

          <div className="mt-10 flex flex-wrap gap-3 animate-fade-up" style={{ animationDelay: "220ms" }}>
            <button onClick={cta} className="btn-primary text-sm" data-testid="hero-cta-start">
              {user ? "Open studio" : "Give it a voice"} <ArrowUpRight size={16} weight="bold" />
            </button>
            <a href="#how" className="btn-ghost text-sm" data-testid="hero-cta-explore">How it works</a>
          </div>

          {/* Stats row */}
          <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8 border-t border-ink-100 pt-10 animate-fade-up" style={{ animationDelay: "320ms" }}>
            {[
              { k: "1", v: "Upload silent clip" },
              { k: "≤90s", v: "End-to-end render" },
              { k: "6", v: "Premium voices" },
              { k: "1.MP4", v: "Ready to share" },
            ].map((s) => (
              <div key={s.v}>
                <div className="font-display text-4xl md:text-5xl text-ink-900 leading-none">{s.k}</div>
                <div className="mt-3 text-sm text-ink-500">{s.v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <div className="border-y border-ink-100 py-6 overflow-hidden bg-ink-25" data-testid="marquee-band">
        <div className="marquee-track font-display text-3xl md:text-5xl text-ink-900 whitespace-nowrap">
          <span className="px-8">COOKING · PROJECTS · TUTORIALS · DEMOS · VLOGS · B-ROLL · PITCHES · COURSES ·</span>
          <span className="px-8">COOKING · PROJECTS · TUTORIALS · DEMOS · VLOGS · B-ROLL · PITCHES · COURSES ·</span>
          <span className="px-8">COOKING · PROJECTS · TUTORIALS · DEMOS · VLOGS · B-ROLL · PITCHES · COURSES ·</span>
        </div>
      </div>

      {/* USE CASES */}
      <section id="use-cases" className="px-6 md:px-12 lg:px-16 py-24 md:py-32" data-testid="use-cases-section">
        <div className="grid md:grid-cols-12 gap-8 mb-16">
          <div className="md:col-span-5">
            <div className="font-mono text-xs uppercase tracking-[0.18em] text-ink-500 mb-4">02 / use cases</div>
            <h2 className="font-display text-5xl md:text-6xl lg:text-7xl text-ink-900">
              Made for the<br />quietly creative.
            </h2>
          </div>
          <p className="md:col-span-6 md:col-start-7 text-ink-700 text-base md:text-lg leading-relaxed self-end">
            Whatever you shot in silence — O* listens with its eyes, not its ears, then turns what it sees into a real presentation that actually explains the subject.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-ink-100 border border-ink-100">
          {useCases.map((u, i) => {
            const Ic = u.icon;
            return (
              <article
                key={u.title}
                className="bg-white p-8 md:p-10 hover:bg-ink-25 transition-colors group"
                data-testid={`use-case-${i}`}
              >
                <div className="flex items-center justify-between">
                  <Ic size={28} className="text-ink-900" weight="duotone" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-300">0{i+1}</span>
                </div>
                <h3 className="font-display text-2xl md:text-3xl text-ink-900 mt-8 leading-tight">{u.title}</h3>
                <p className="text-ink-500 text-sm leading-relaxed mt-3">{u.desc}</p>
                <ArrowUpRight size={20} className="text-ink-300 mt-8 group-hover:text-ink-900 transition-colors" />
              </article>
            );
          })}
        </div>
      </section>

      {/* PROCESS */}
      <section id="how" className="px-6 md:px-12 lg:px-16 py-24 md:py-32 border-t border-ink-100" data-testid="how-section">
        <div className="grid md:grid-cols-12 gap-8 mb-16">
          <div className="md:col-span-7">
            <div className="font-mono text-xs uppercase tracking-[0.18em] text-ink-500 mb-4">03 / process</div>
            <h2 className="font-display text-5xl md:text-6xl lg:text-7xl text-ink-900">
              Four moves<br />mute → masterpiece.
            </h2>
          </div>
        </div>

        <div className="grid md:grid-cols-12 gap-y-10 md:gap-y-16">
          {steps.map((s) => {
            const Ic = s.icon;
            return (
              <React.Fragment key={s.n}>
                <div className="md:col-span-2 md:border-t border-ink-100 md:pt-5">
                  <div className="font-display text-6xl md:text-7xl text-ink-900 leading-none">{s.n}</div>
                </div>
                <div className="md:col-span-5 md:border-t border-ink-100 md:pt-5">
                  <Ic size={22} className="text-ink-900 mb-4" weight="duotone"/>
                  <h3 className="font-display text-2xl md:text-3xl text-ink-900 leading-tight">{s.title}</h3>
                </div>
                <div className="md:col-span-5 md:border-t border-ink-100 md:pt-7 text-ink-500 text-base leading-relaxed">
                  {s.desc}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="px-6 md:px-12 lg:px-16 py-24 md:py-32 border-t border-ink-100" data-testid="pricing-section">
        <div className="grid md:grid-cols-12 gap-8 mb-16">
          <div className="md:col-span-7">
            <div className="font-mono text-xs uppercase tracking-[0.18em] text-ink-500 mb-4">04 / pricing</div>
            <h2 className="font-display text-5xl md:text-6xl lg:text-7xl text-ink-900">
              Honest pricing,<br />studio quality.
            </h2>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-px bg-ink-100 border border-ink-100">
          {pricing.map((p) => (
            <div
              key={p.name}
              className={`p-8 md:p-10 ${p.featured ? "bg-ink-900 text-white" : "bg-white"}`}
              data-testid={`pricing-${p.name.toLowerCase()}`}
            >
              <div className="flex items-baseline justify-between">
                <h3 className={`font-display text-3xl ${p.featured ? "text-white" : "text-ink-900"}`}>{p.name}</h3>
                {p.featured && (
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/60 border border-white/40 px-2 py-0.5">
                    popular
                  </span>
                )}
              </div>
              <div className="mt-8 flex items-baseline gap-1">
                <span className={`font-display text-5xl md:text-6xl ${p.featured ? "text-white" : "text-ink-900"}`}>{p.price}</span>
                {p.suffix && <span className={`text-base ${p.featured ? "text-white/60" : "text-ink-500"}`}>{p.suffix}</span>}
              </div>
              <p className={`text-sm mt-2 ${p.featured ? "text-white/60" : "text-ink-500"}`}>{p.desc}</p>
              <div className={`h-px my-8 ${p.featured ? "bg-white/15" : "bg-ink-100"}`}/>
              <ul className={`space-y-3 text-sm ${p.featured ? "text-white/90" : "text-ink-700"}`}>
                {p.features.map(f => (
                  <li key={f} className="flex gap-3 items-start">
                    <Check size={16} className={p.featured ? "text-white mt-0.5" : "text-ink-900 mt-0.5"}/> {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={cta}
                className={`mt-10 w-full justify-center ${p.featured ? "btn-ghost bg-white text-ink-900 border-white hover:bg-ink-25" : "btn-primary"}`}
                data-testid={`pricing-cta-${p.name.toLowerCase()}`}
              >
                {p.cta} <ArrowUpRight size={14} weight="bold"/>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="px-6 md:px-12 lg:px-16 pt-24 md:pt-32 pb-16 border-t border-ink-100" data-testid="final-cta">
        <div className="font-mono text-xs uppercase tracking-[0.18em] text-ink-500 mb-8">— the cut</div>
        <h2
          className="font-display text-ink-900 leading-[0.85]"
          style={{ fontSize: "clamp(4.5rem, 15vw, 16rem)" }}
        >
          GIVE IT<br/>A VOICE.
        </h2>
        <button onClick={cta} className="btn-primary mt-12 text-base px-8 py-5" data-testid="final-cta-btn">
          {user ? "Open the studio" : "Start free in 30 seconds"} <ArrowUpRight size={20} weight="bold"/>
        </button>
      </section>

      {/* FOOTER */}
      <footer className="px-6 md:px-12 lg:px-16 py-10 border-t border-ink-100" data-testid="footer">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 bg-ink-900 rounded-full"></div>
            <span className="font-display text-xl text-ink-900">o*</span>
            <span className="font-mono text-[10px] text-ink-300 uppercase tracking-[0.18em] ml-3">© 2026 · all rights reserved</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-ink-500 font-mono uppercase tracking-[0.15em]">
            <a href="#" className="hover:text-ink-900 transition-colors">Privacy</a>
            <a href="#" className="hover:text-ink-900 transition-colors">Terms</a>
            <a href="mailto:hello@ostar.studio" className="hover:text-ink-900 transition-colors">hello@ostar.studio</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
