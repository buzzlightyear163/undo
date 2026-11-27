import { Buffer } from "buffer";
(window as any).Buffer = (window as any).Buffer || Buffer;

import { StrictMode, Suspense, lazy, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import "@fontsource-variable/inter-tight/index.css";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "./undo.css";
import { SiteProvider } from "./lib/site";
import { Footer, Header } from "./components/Chrome";
import Home from "./pages/Home";

const Launch = lazy(() => import("./pages/Launch"));
const Explore = lazy(() => import("./pages/Explore"));
const CoinPage = lazy(() => import("./pages/Coin"));
const Burns = lazy(() => import("./pages/Burns"));
const Treasury = lazy(() => import("./pages/Treasury"));
const Docs = lazy(() => import("./pages/Docs"));
const Setup = lazy(() => import("./pages/Setup"));

const TITLES: Record<string, string> = {
  "/": "UNDO · Undo any buy until bonding",
  "/launch": "Launch a coin · UNDO",
  "/live": "Explore · UNDO",
  "/burns": "Burns · UNDO",
  "/treasury": "Treasury · UNDO",
  "/docs": "Docs · UNDO",
  "/setup": "Setup · UNDO",
};

function ScrollTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    else {
      const el = document.getElementById(hash.slice(1));
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
    if (!pathname.startsWith("/c/")) document.title = TITLES[pathname] ?? "UNDO";
  }, [pathname, hash]);
  return null;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SiteProvider>
        <ScrollTop />
        <Header />
        <Suspense fallback={<main className="u-page" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/launch" element={<Launch />} />
            <Route path="/live" element={<Explore />} />
            <Route path="/c/:mint" element={<CoinPage />} />
            <Route path="/burns" element={<Burns />} />
            <Route path="/treasury" element={<Treasury />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/how-it-works" element={<Docs />} />
            <Route path="/setup" element={<Setup />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </Suspense>
        <Footer />
      </SiteProvider>
    </BrowserRouter>
  </StrictMode>,
);
