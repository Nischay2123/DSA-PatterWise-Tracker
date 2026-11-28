import hljs from "highlight.js/lib/core";
import java from "highlight.js/lib/languages/java";
import sql from "highlight.js/lib/languages/sql";
import c from "highlight.js/lib/languages/c";
import bash from "highlight.js/lib/languages/bash";
import plaintext from "highlight.js/lib/languages/plaintext";

hljs.registerLanguage("java", java);
hljs.registerLanguage("sql", sql);
hljs.registerLanguage("c", c);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("text", plaintext);

export type Lang = "java" | "sql" | "c" | "bash" | "text";

// hljs returns one HTML string whose spans may cross newlines (a block
// comment, a text block). Split it into per-line HTML by closing every open
// span at a newline and reopening it on the next line.
export function highlightLines(code: string, lang: Lang = "java"): string[] {
  const html = hljs.highlight(code.replace(/\n$/, ""), { language: lang, ignoreIllegals: true }).value;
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
