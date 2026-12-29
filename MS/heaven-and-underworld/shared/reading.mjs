export function readingParagraphs({ interpretation, reading }) {
  return [...new Set([interpretation, reading?.core, reading?.perspective].filter(Boolean))];
}
