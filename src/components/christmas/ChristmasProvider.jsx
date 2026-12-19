import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  lazy,
  Suspense,
} from "react";
import { useLocation } from "react-router-dom";
import ChristmasSnowfall from "./ChristmasSnowfall";
import ChristmasGreetingButton from "./ChristmasGreetingButton";
import { christmasBgm } from "./christmasAudio";
import "./christmas.css";

// Lazy-load the full cinematic intro so Three.js & GSAP stay out of the main bundle & SSR.
const ChristmasIntro = lazy(() => import("./ChristmasIntro"));

const STORAGE_KEY = "skiez_christmas_intro_seen_v2";

const ChristmasContext = createContext(null);

const isAdminPath = (pathname) => pathname.startsWith("/admin");

function readHasSeenIntro() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeHasSeenIntro() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Ignore storage quota or private browsing restrictions.
  }
}

export const ChristmasProvider = ({ children }) => {
  const location = useLocation();
  const isAdmin = isAdminPath(location.pathname);

  // `mounted` stays false during SSR and first hydration pass to avoid mismatches.
  const [mounted, setMounted] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [introMode, setIntroMode] = useState("auto"); // "auto" | "replay"
  const [sessionKey, setSessionKey] = useState(0);
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const autoCheckedRef = useRef(false);

  // Mount & reduced-motion detection (async tick keeps React 19 lint clean).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(Boolean(mql?.matches));

    const timer = window.setTimeout(() => {
      syncMotion();
      setMounted(true);
    }, 0);

    mql?.addEventListener?.("change", syncMotion);
    return () => {
      window.clearTimeout(timer);
      mql?.removeEventListener?.("change", syncMotion);
    };
  }, []);

  const stopBgm = useCallback(() => {
    christmasBgm.stop();
    setBgmPlaying(false);
  }, []);

  const startBgm = useCallback(async () => {
    const started = await christmasBgm.start(() => {
      setBgmPlaying(false);
    });
    setBgmPlaying(started);
    return started;
  }, []);

  const toggleBgm = useCallback(async () => {
    if (bgmPlaying) {
      stopBgm();
    } else {
      await startBgm();
    }
  }, [bgmPlaying, startBgm, stopBgm]);

  // Preload the lazy ChristmasIntro chunk immediately on mount (SSR-safe)
  useEffect(() => {
    if (!mounted || isAdmin) return;
    import("./ChristmasIntro").catch(() => {});
  }, [mounted, isAdmin]);

  // First-visit automatic launch on public routes (instant + StrictMode-safe)
  useEffect(() => {
    if (!mounted || isAdmin || autoCheckedRef.current) return;

    if (!readHasSeenIntro()) {
      const timer = window.setTimeout(() => {
        autoCheckedRef.current = true;
        setIntroMode("auto");
        setSessionKey((k) => k + 1);
        setIntroOpen(true);
      }, 0);
      return () => window.clearTimeout(timer);
    }

    autoCheckedRef.current = true;
  }, [mounted, isAdmin]);

  // Automatically hide overlay & stop music if navigating to any admin route.
  useEffect(() => {
    if (!isAdmin || !introOpen) return;
    const timer = window.setTimeout(() => {
      stopBgm();
      setIntroOpen(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isAdmin, introOpen, stopBgm]);

  const closeIntro = useCallback(() => {
    stopBgm();
    writeHasSeenIntro();
    setIntroOpen(false);
  }, [stopBgm]);

  // On first-visit autoplay, browsers block unmuted audio until first tap/key — unlock smoothly.
  useEffect(() => {
    if (!introOpen || bgmPlaying) return;
    const unlock = (e) => {
      // Do not unlock when clicking Close / Skip / Enter Website buttons
      if (e.target?.closest?.("button")) return;
      if (christmasBgm.isPlaying) return;
      startBgm().catch(() => {});
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [introOpen, bgmPlaying, startBgm]);

  const openReplay = useCallback(() => {
    if (isAdmin) return;
    // Unlock AudioContext inside the click gesture, then let ChristmasIntro start BGM
    // on the exact same frame the popup opens so audio and visuals stay perfectly synced.
    christmasBgm.prime();
    setIntroMode("replay");
    setSessionKey((k) => k + 1);
    setIntroOpen(true);
  }, [isAdmin]);

  useEffect(() => {
    // Stop playback on unmount without closing AudioContext (keeps React StrictMode clean).
    return () => {
      christmasBgm.stop();
    };
  }, []);

  const value = useMemo(
    () => ({
      mounted,
      isAdmin,
      introOpen,
      introMode,
      bgmPlaying,
      reducedMotion,
      openReplay,
      closeIntro,
      toggleBgm,
      startBgm,
      stopBgm,
    }),
    [
      mounted,
      isAdmin,
      introOpen,
      introMode,
      bgmPlaying,
      reducedMotion,
      openReplay,
      closeIntro,
      toggleBgm,
      startBgm,
      stopBgm,
    ]
  );

  const showPublicEffects = mounted && !isAdmin;

  return (
    <ChristmasContext.Provider value={value}>
      {children}

      {showPublicEffects && (
        <>
          {/* Unmount background snowfall while full-screen intro is open to save GPU/CPU */}
          {!introOpen && (
            <>
              <ChristmasSnowfall active reducedMotion={reducedMotion} />
              <ChristmasGreetingButton onClick={openReplay} />
            </>
          )}

          {introOpen && (
            <Suspense fallback={null}>
              <ChristmasIntro
                key={sessionKey}
                mode={introMode}
                reducedMotion={reducedMotion}
                onStartBgm={startBgm}
                onClose={closeIntro}
              />
            </Suspense>
          )}
        </>
      )}
    </ChristmasContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useChristmas = () => {
  const ctx = useContext(ChristmasContext);
  if (!ctx) {
    throw new Error("useChristmas must be used within a ChristmasProvider");
  }
  return ctx;
};
