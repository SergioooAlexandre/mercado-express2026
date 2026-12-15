import { useEffect } from "react";

// Leitor USB HID: captura a digitação rápida do leitor mesmo sem foco no campo de busca.
export function useBarcodeScanner({ onScan, minLength = 6, enabled = true, maxGapMs = 140 }) {
  useEffect(() => {
    if (!enabled) return;

    let buffer = "";
    let last = 0;

    const handleKey = (event) => {
      const target = event.target;
      const typing =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (typing) return;

      if (event.key === "Enter") {
        const code = buffer.trim();
        buffer = "";
        if (code.length >= minLength) {
          event.preventDefault();
          onScan(code);
        }
        return;
      }

      if (event.key.length !== 1) return;

      const now = Date.now();
      if (now - last > maxGapMs) buffer = "";
      last = now;
      buffer += event.key;
      if (buffer.length > 64) buffer = buffer.slice(-64);
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onScan, minLength, enabled, maxGapMs]);
}

export const isPixPayload = (code) => /^000201/.test(String(code || "")) || /br\.gov\.bcb\.pix/i.test(String(code || ""));