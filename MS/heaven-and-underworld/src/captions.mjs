import { useCallback, useEffect, useState } from 'react';

export function useStageCaptions() {
  const [scene, setScene] = useState(null);
  const line = scene?.line;

  const present = useCallback(line => {
    setScene(old => {
      if (old?.line.speaker === line.speaker && old.line.text === line.text) return old;
      return { line, moving: true };
    });
  }, []);

  useEffect(() => {
    if (!scene?.moving) return;
    const duration = Math.min(4500, Math.max(950, Array.from(line.text).length * 48 + 650));
    const timer = window.setTimeout(() => setScene(old => {
      if (old !== scene) return old;
      return { ...old, moving: false };
    }), duration);
    return () => window.clearTimeout(timer);
  }, [scene, line]);

  function settle() {
    setScene(old => old && { ...old, moving: false });
  }

  return {
    line, visible: line ? [line] : [],
    speaking: scene?.moving ? line.speaker : null, present, settle,
    clear: () => setScene(null)
  };
}
