// The Desk's standard section titles. If a writer drops the "##", they still become headings.
const HEADINGS = ["What happened", "How it works", "Why it matters", "What's next", "What happens next", "The background"];
const norm = (s: string) => s.replace(/[’]/g, "'").toLowerCase();
const byName = new Map(HEADINGS.map((h) => [norm(h), h]));

/** Prepare a story for display. Only a line holding nothing but a standard title is touched. */
export function storyMarkdown(md: string): string {
  const lines = md.replace(/\r\n?/g, "\n").split("\n").map((line) => {
    const m = line.match(/^\s{0,3}(?:#{1,6}\s*)?(?:\*\*|__)?\s*([^*_#:]+?)\s*:?\s*(?:\*\*|__)?\s*:?\s*$/);
    const title = m && byName.get(norm(m[1]));
    return title ? { text: `## ${title}`, std: true } : { text: line, std: false };
  });
  // Leave out a standard title that has no text under it yet
  const isHeading = (t: string) => /^\s{0,3}#{1,2}\s/.test(t);
  return lines
    .flatMap((l, i) => {
      if (!l.std) return [l.text];
      const next = lines.slice(i + 1).find((n) => n.text.trim());
      return !next || isHeading(next.text) ? [] : ["", l.text, ""];
    })
    .join("\n");
}
