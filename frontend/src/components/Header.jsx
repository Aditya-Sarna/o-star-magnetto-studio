import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { SignOut, House } from "@phosphor-icons/react";

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="px-5 md:px-10 pt-6">
      <div className="shell-pill flex items-center justify-between px-6 py-3">
        <Link to="/" className="flex items-center gap-3" data-testid="logo-home-link">
          <House size={18} weight="duotone" className="text-white"/>
          <span className="font-display text-xl text-white leading-none">O*</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-m-text3 ml-2 hidden sm:inline">studio</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 font-mono text-[11px] uppercase tracking-[0.16em] text-m-text2">
          <a href="/" className="hover:text-white transition-colors" data-testid="nav-home">Home</a>
          {/* These point to static Framer-exported pages. The directories
              /about, /projects, /journal, /contact-us under public/ are
              symlinks into public/marketing/<name>/, so they're served as the
              Framer SPA bundle and Framer's runtime correctly matches the
              route from window.location.pathname (e.g. "/projects").
              Plain <a> ensures a full browser navigation and bypasses React
              Router (which would otherwise fall through to <Landing/>). */}
          <a href="/about" className="hover:text-white transition-colors" data-testid="nav-about">About</a>
          <a href="/projects" className="hover:text-white transition-colors" data-testid="nav-projects">Projects</a>
          <a href="/journal" className="hover:text-white transition-colors" data-testid="nav-journal">Journal</a>
          <a href="/contact-us" className="hover:text-white transition-colors" data-testid="nav-contact">Contact</a>
          {/* Studio is always shown — even when not logged in. Unauth users will
              be redirected to /login by ProtectedRoute. */}
          <Link to="/dashboard" className="hover:text-white transition-colors text-white" data-testid="nav-dashboard">Studio</Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              {user.picture && (
                <img src={user.picture} alt="" className="w-7 h-7 rounded-full border border-m-line" data-testid="user-avatar"/>
              )}
              <span className="hidden sm:inline font-mono text-[10px] tracking-[0.16em] uppercase text-m-text3" data-testid="user-email">
                {user.email}
              </span>
              <button onClick={logout} className="btn-m-ghost py-2 px-3" data-testid="logout-btn">
                <SignOut size={12}/> Out
              </button>
            </>
          ) : (
            <button onClick={() => navigate("/login")} className="btn-m py-2 px-4" data-testid="header-signin-btn">
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
