import { createHighlighter } from "shiki";
import { transformerNotationHighlight } from "@shikijs/transformers";

// ```diff blocks: remove the leading +/- from the code and add back with CSS
const transformerDiffLines = {
  name: "diff-lines",
  preprocess(code, options) {
    if (options.lang !== "diff") return;
    const lines = code.split("\n");
    this.meta.diffKinds = lines.map((line) => ({ "+": "add", "-": "remove" })[line[0]]);

    const stripped = lines.map((line) => (/^[+\- ]/.test(line) ? line.slice(1) : line));
    const indent = Math.min(
      ...stripped.filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length),
    );
    return stripped.map((line) => line.slice(indent)).join("\n");
  },
  pre(node) {
    if (this.meta.diffKinds) this.addClassToHast(node, "has-diff");
  },
  line(node, line) {
    const kind = this.meta.diffKinds?.[line - 1];
    if (kind) this.addClassToHast(node, ["diff", kind]);
  },
};

async function shikiHighlight(code, lang) {
  /** @type {import("shiki").BundledLanguage} */
  const defaultLangs = ["diff", "http", "json", "sh", "bash", "yaml", "html", "js"];
  const highlighter = await createHighlighter({
    langs: [...defaultLangs, "text"],
    themes: ["dark-plus", "light-plus"],
  });

  return highlighter.codeToHtml(code, {
    lang: defaultLangs.includes(lang) ? lang : "text",
    themes: {
      light: "light-plus",
      dark: "dark-plus",
    },
    transformers: [
      transformerNotationHighlight(), // `// [!code highlight]` at the end of a line
      transformerDiffLines,
    ],
  });
}
async function readStdin() {
  const chunks = [];

  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }

  return chunks.join("");
}
if (import.meta.url === new URL(process.argv[1], "file:").href) {
  try {
    const args = await readStdin();
    const { code, lang } = JSON.parse(args);
    const highlighted = await shikiHighlight(code, lang);
    process.stdout.write(highlighted);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  }
}