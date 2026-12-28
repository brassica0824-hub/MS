import { topics } from '../shared/catalog.mjs';
import { generate, geminiMode } from './gemini.mjs';
import { showTopics } from './show-content.mjs';
import { slang } from './slang.mjs';

export function createPublicEpisodeGenerator() {
  const episodes = new Map();
  let retryAfter = 0;

  return function publicEpisode(topic, index) {
    if (geminiMode() !== 'free') return null;
    const chapter = showTopics[topic]?.[index];
    if (!chapter) return null;
    const id = `${topic}:${index}`;
    if (episodes.has(id)) return episodes.get(id);
    if (Date.now() < retryAfter) return null;

    // Build the entire provider payload from published catalog content.
    const pending = generate('publicEpisode', {
      topic: topics[topic].label, chapter: chapter.title, seedScene: chapter.scene, slang
    }, {
      key: process.env.GEMINI_FREE_API_KEY.trim(),
      model: process.env.GEMINI_FREE_MODEL || 'gemini-2.5-flash-lite'
    }).then(episode => {
      if (!episode) {
        episodes.delete(id);
        retryAfter = Date.now() + 60_000;
      }
      return episode;
    });

    episodes.set(id, pending);
    return pending;
  };
}
