import React, { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { GoogleLogo, ArrowUpRight, ArrowLeft } from "@phosphor-icons/react";
import { toast } from "sonner";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function Login() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  useEffect(() => {
    if (params.get("error")) toast.error("Authentication failed. Please try again.");
  }, [params]);

  useEffect(() => {
    if (!loading && user) navigate("/dashboard", { replace: true });
  }, [user, loading, navigate]);

  const handleGoogle = () => {
    const redirectUrl = window.location.origin + "/dashboard";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen bg-m-bg text-m-text" data-testid="login-page">
      <div className="px-5 md:px-10 pt-6">
        <button
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-m-text3 hover:text-white transition-colors"
          data-testid="login-back-btn"
        >
          <ArrowLeft size={12}/> Back to site
        </button>
      </div>

      <div className="px-5 md:px-10 pt-10 md:pt-20 grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-m-text3 mb-8 flex items-center gap-3">
            <span className="w-10 h-px bg-m-line"></span>
            (01) — entry
          </div>
          <h1
            className="pixel-hero"
            style={{ fontSize: "clamp(3.5rem, 11vw, 12rem)" }}
            data-testid="login-headline"
          >
            ENTER<br/>THE<br/>STUDIO.
          </h1>
          <p className="mt-8 max-w-xl text-m-text2 text-base md:text-lg leading-relaxed">
            Sign in once and you&rsquo;re inside O*. Drop a silent clip or paste a YouTube link — our model watches, writes a presentation, and renders a finished video with the O* opening mark.
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="shell p-7 md:p-9">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3 mb-2">
              Authentication · Google
            </div>
            <div className="font-display text-2xl text-white mb-6">One tap, no password.</div>

            <button
              onClick={handleGoogle}
              className="btn-m w-full justify-center py-4"
              data-testid="google-signin-btn"
            >
              <GoogleLogo size={16} weight="bold"/> Continue with Google
              <ArrowUpRight size={14}/>
            </button>

            <div className="mt-6 pt-5 border-t border-m-line text-[11px] text-m-text3 leading-relaxed font-mono">
              By signing in you agree to O*&rsquo;s beta terms. We never sell your videos and you can delete projects at any time.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
