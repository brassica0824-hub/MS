import { useCallback, useEffect, useState } from 'react';

export function useStageCaptions() {
  const [scene, setScene] = useState(null);
  const line = scene?.lines[scene.index];
  const hasNext = Boolean(scene && scene.index < scene.lines.length - 1);

  const present = useCallback((lines, restart = false) => {
    if (!lines.length) return;
    setScene(old => {
      if (!restart && old && lines.length === old.lines.length && lines.every((line, index) =>
        line.speaker === old.lines[index].speaker && line.text === old.lines[index].text)) return old;
      return { lines, index: 0, moving: true };
    });
  }, []);

  useEffect(() => {
    if (!scene?.moving) return;
    const duration = Math.min(4500, Math.max(950, Array.from(line.text).length * 48 + 650));
    const timer = window.setTimeout(() => setScene(old => {
      if (old !== scene) return old;
      return hasNext ? { ...old, index: old.index + 1 } : { ...old, moving: false };
    }), duration);
    return () => window.clearTimeout(timer);
  }, [scene, line, hasNext]);

  function advance() {
    setScene(old => old && old.index < old.lines.length - 1 ? { ...old, index: old.index + 1, moving: true } : old);
  }

  function settle() {
    setScene(old => old && { ...old, index: old.lines.length - 1, moving: false });
  }

  return {
    line, visible: scene?.lines.slice(0, scene.index + 1) || [], hasNext,
    speaking: scene?.moving ? line.speaker : null, present, advance, settle,
    clear: () => setScene(null)
  };
}
