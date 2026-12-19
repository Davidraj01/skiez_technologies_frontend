import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";

// Pure GPU opacity + transform transitions (no expensive filter:blur repaints on text)
const revealVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.36,
      delay,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

const ChristmasGreetingModal = ({ visible, mode, onEnterSite }) => {
  return (
    <div
      className="xmas-greeting-stage"
      role="dialog"
      aria-modal="true"
      aria-labelledby="xmas-greeting-heading"
    >
      <AnimatePresence>
        {visible && (
          <motion.div
            key="greeting-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="xmas-greeting-card"
          >
            <motion.h1
              id="xmas-greeting-heading"
              custom={0.04}
              initial="hidden"
              animate="visible"
              variants={revealVariants}
              className="xmas-greeting-title"
            >
              Merry Christmas!
            </motion.h1>

            <motion.p
              custom={0.12}
              initial="hidden"
              animate="visible"
              variants={revealVariants}
              className="xmas-greeting-message"
            >
              Wishing You a Season Filled With Happiness, Love, Peace and Success.
            </motion.p>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.32, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="xmas-greeting-divider"
              aria-hidden="true"
            />

            <motion.p
              custom={0.26}
              initial="hidden"
              animate="visible"
              variants={revealVariants}
              className="xmas-greeting-signature"
            >
              Warm Christmas Wishes from Skiez Digital
            </motion.p>

            <motion.div
              custom={0.34}
              initial="hidden"
              animate="visible"
              variants={revealVariants}
              className="xmas-greeting-actions"
            >
              <button type="button" onClick={onEnterSite} className="xmas-cta-primary">
                <span>{mode === "replay" ? "Return to Page" : "Enter Website"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChristmasGreetingModal;
