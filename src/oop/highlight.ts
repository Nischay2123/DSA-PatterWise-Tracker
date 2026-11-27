import hljs from "highlight.js/lib/core";
import java from "highlight.js/lib/languages/java";

hljs.registerLanguage("java", java);

// hljs returns one HTML string whose spans may cross newlines (a block
// comment, a text block). Split it into per-line HTML by closing every open
// span at a newline and reopening it on the next line.
export function highlightLines(code: string): string[] {
  const html = hljs.highlight(code.replace(/\n$/, ""), { language: "java", ignoreIllegals: true }).value;
  const lines: string[] = [];
  const open: string[] = [];
  let cur = "";
  for (const part of html.split(/(<span[^>]*>|<\/span>|\n)/)) {
    if (!part) continue;
    if (part === "\n") {
      lines.push(cur + "</span>".repeat(open.length));
      cur = open.join("");
    } else if (part.startsWith("<span")) {
      open.push(part);
      cur += part;
    } else if (part === "</span>") {
      open.pop();
      cur += part;
    } else cur += part;
  }
  lines.push(cur);
  return lines;
}

/** "3, 5-7" -> {3,5,6,7} */
export function parseLines(spec?: string | number): Set<number> {
  const out = new Set<number>();
  for (const part of String(spec ?? "").split(",")) {
    const m = part.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    for (let i = +m[1]; i <= +(m[2] ?? m[1]); i++) out.add(i);
  }
  return out;
}
