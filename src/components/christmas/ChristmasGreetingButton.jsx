import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

// Lightweight internal snow-globe particles (pure CSS transform animation)
const GLOBE_FLAKES = [
  { left: "18%", size: 2.5, delay: "0s", dur: "4.6s" },
  { left: "36%", size: 2.0, delay: "-1.4s", dur: "5.2s" },
  { left: "54%", size: 3.0, delay: "-2.8s", dur: "4.1s" },
  { left: "70%", size: 2.2, delay: "-0.7s", dur: "4.9s" },
  { left: "82%", size: 2.6, delay: "-3.4s", dur: "5.5s" },
  { left: "26%", size: 1.8, delay: "-2.1s", dur: "5.8s" },
  { left: "62%", size: 1.9, delay: "-4.0s", dur: "4.4s" },
];

/**
 * Floating circular living Santa Snow-Globe orb (icon-only, clean & minimal).
 * Clicking opens the full Christmas greeting experience from any public page.
 */
const ChristmasGreetingButton = ({ onClick }) => {
  const [isShaking, setIsShaking] = useState(false);
  const timerRef = useRef(null);

  const triggerShake = () => {
    window.clearTimeout(timerRef.current);
    setIsShaking(true);
    timerRef.current = window.setTimeout(() => setIsShaking(false), 680);
  };

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      className="xmas-fab-wrap"
    >
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={triggerShake}
        onFocus={triggerShake}
        className={`xmas-globe-launcher ${isShaking ? "is-shaking" : ""}`}
        aria-label="Open Christmas greeting"
        title="Christmas Wishes"
      >
        <span className="xmas-globe-orb-outer" aria-hidden="true">
          <span className="xmas-globe-aura" />
          <span className="xmas-globe-orb">
            <img
              src="/christmas/santa-avatar.jpg"
              alt=""
              className="xmas-globe-photo"
              width="60"
              height="60"
              decoding="async"
              draggable={false}
            />
            <span className="xmas-globe-warmth" />
            <span className="xmas-globe-snow">
              {GLOBE_FLAKES.map((f, i) => (
                <i
                  key={i}
                  style={{
                    left: f.left,
                    width: `${f.size}px`,
                    height: `${f.size}px`,
                    animationDelay: f.delay,
                    animationDuration: f.dur,
                  }}
                />
              ))}
            </span>
            <span className="xmas-globe-glass" />
          </span>
          <span className="xmas-globe-beacon" />
        </span>
      </button>
    </motion.div>
  );
};

export default ChristmasGreetingButton;
