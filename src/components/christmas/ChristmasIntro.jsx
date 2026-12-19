import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import Santa3DScene from "./Santa3DScene";
import ChristmasGreetingModal from "./ChristmasGreetingModal";
import { BGM_DURATION_MS } from "./christmasAudio";

const POPUP_DURATION_MS = BGM_DURATION_MS;

const ChristmasIntro = ({
  mode = "auto",
  reducedMotion,
  onStartBgm,
  onClose,
}) => {
  // Show greeting card immediately on mount for instant, crisp, zero-lag arrival
  const [greetingVisible, setGreetingVisible] = useState(true);
  const [exitSignal, setExitSignal] = useState(0);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const closingRef = useRef(false);
  const autoCloseTimerRef = useRef(null);
  const fallbackTimerRef = useRef(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const initiateClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    window.clearTimeout(autoCloseTimerRef.current);
    setGreetingVisible(false);
    setIsFadingOut(true);

    if (reducedMotion) {
      fallbackTimerRef.current = window.setTimeout(() => onClose(), 320);
    } else {
      setExitSignal((s) => s + 1);
      fallbackTimerRef.current = window.setTimeout(() => onClose(), 900);
    }
  }, [reducedMotion, onClose]);

  const handleExitComplete = useCallback(() => {
    window.clearTimeout(fallbackTimerRef.current);
    onClose();
  }, [onClose]);

  // Start BGM & 10-second auto-close timer together on the exact mount frame
  useEffect(() => {
    onStartBgm?.();
    autoCloseTimerRef.current = window.setTimeout(() => {
      initiateClose();
    }, POPUP_DURATION_MS);

    return () => {
      window.clearTimeout(autoCloseTimerRef.current);
      window.clearTimeout(fallbackTimerRef.current);
    };
  }, [initiateClose, onStartBgm]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") initiateClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [initiateClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: isFadingOut ? 0 : 1 }}
      transition={{ duration: isFadingOut ? 0.45 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="xmas-intro-root"
      aria-label="Skiez Digital Christmas Celebration"
    >
      <Santa3DScene
        reducedMotion={reducedMotion}
        exitSignal={exitSignal}
        onExitComplete={handleExitComplete}
      />

      <div className="xmas-intro-vignette" aria-hidden="true" />
      <div className="xmas-cinema-bar is-top" aria-hidden="true" />
      <div className="xmas-cinema-bar is-bottom" aria-hidden="true" />

      <div className="xmas-topbar">
        <div className="xmas-brand-pill">
          <span className="xmas-brand-dot" aria-hidden="true" />
          <span className="xmas-brand-label">Skiez Digital • Season&apos;s Greetings</span>
        </div>

        <div className="xmas-controls">
          <button
            type="button"
            onClick={initiateClose}
            className="xmas-ctrl-btn"
            aria-label={mode === "replay" ? "Close Christmas greeting" : "Skip intro"}
          >
            <span className="xmas-ctrl-label-hide-xs">
              {mode === "replay" ? "Close" : "Skip"}
            </span>
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ChristmasGreetingModal
        visible={greetingVisible}
        mode={mode}
        onEnterSite={initiateClose}
      />
    </motion.div>
  );
};

export default ChristmasIntro;
