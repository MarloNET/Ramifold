import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarkdownView, safeUrl } from "../../src/web/components/MarkdownView";

// MarkdownView (task #89, REQ-048, -060, -061; TechSpec 4.3, 5): GFM without HTML, URL filter, images as links.

const render = (text: string) => renderToStaticMarkup(<MarkdownView text={text} />);

/** Heading, nested list, table, code block, inline code, link and bold (AC-REQ-048-01, -02). */
const ALL_ELEMENTS = [
  "## Embedding-Modell",
  "",
  "- **BAAI/bge-m3**",
  "  - multilingual",
  "  - dense and sparse",
  "- `intfloat/multilingual-e5-large`",
  "",
  "| Model | License |",
  "|---|---|",
  "| bge-m3 | MIT |",
  "",
  "```ts",
  'const model = "bge-m3";',
  "```",
  "",
  "See [MTEB](https://huggingface.co/spaces/mteb/leaderboard).",
].join("\n");

describe("MarkdownView", () => {
  it("renders heading, nested list, table, code block, inline code, link and bold without control characters", () => {
    const html = render(ALL_ELEMENTS);
    expect(html).toContain("<h2>Embedding-Modell</h2>");
    expect(html.replace(/>\n</g, "><")).toContain(
      "<ul><li><strong>BAAI/bge-m3</strong><ul><li>multilingual</li><li>dense and sparse</li></ul></li>",
    );
    expect(html).toContain("<code>intfloat/multilingual-e5-large</code>");
    expect(html).toMatch(/<table>.*<th>Model<\/th>.*<td>MIT<\/td>.*<\/table>/s);
    expect(html).toMatch(/<pre[^>]*><code class="language-ts">const model = &quot;bge-m3&quot;;\n<\/code><\/pre>/);
    expect(html).toContain('<a href="https://huggingface.co/spaces/mteb/leaderboard" target="_blank" rel="noopener noreferrer">MTEB</a>');
    for (const control of ["##", "|---|", "**", "```", "](", "`intfloat"]) expect(html).not.toContain(control);
  });

  it("wraps tables and code blocks in their own horizontally scrolling area that the keyboard reaches", () => {
    const html = render(ALL_ELEMENTS);
    expect(html).toMatch(/<div class="markdown__scroll" tabindex="0"><table>/);
    expect(html).toMatch(/<pre class="markdown__scroll" tabindex="0">/);
  });

  it("shows HTML as visible text, never as element (REQ-060)", () => {
    const html = render('Hello <script>alert(1)</script> and <img src=x onerror="alert(2)">\n\n<div onclick="alert(3)">block</div>');
    expect(html).not.toMatch(/<script|<img|<div onclick/);
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(2)&quot;&gt;");
    expect(html).toContain("&lt;div onclick=&quot;alert(3)&quot;&gt;block&lt;/div&gt;");
  });

  it.each(["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x", "file:///etc/passwd", "/api/plans", "#top"])(
    "a link to %s keeps its text but loses the address",
    (url) => {
      const html = render(`[click](${url.replace(/[()<>]/g, "")})`);
      expect(html).not.toContain("<a");
      expect(html).not.toContain("href");
      expect(html).toContain("click");
    },
  );

  it.each(["http://example.com/a", "https://example.com/a", "mailto:team@example.com"])("a link to %s is kept", (url) => {
    expect(render(`[go](${url})`)).toContain(`<a href="${url}" target="_blank" rel="noopener noreferrer">go</a>`);
  });

  it("an image becomes a link with the image symbol and the alt text; no img element (DER-34-01)", () => {
    const html = render("Sketch: ![Architektur](https://example.com/a.png)");
    expect(html).not.toContain("<img");
    expect(html).toMatch(
      /<a [^>]*href="https:\/\/example\.com\/a\.png"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>.*data-icon="image-link".*Architektur<\/a>/,
    );
  });

  it("an image with an empty alt text is the link Image (DER-34-01)", () => {
    const html = render("![](https://example.com/a.png)");
    expect(html).not.toContain("<img");
    expect(html).toMatch(/data-icon="image-link".*Image<\/a>/);
  });

  it("an image with a forbidden address shows only its alt text", () => {
    const html = render("![Arch](javascript:alert(1))");
    expect(html).not.toMatch(/<img|<a|href/);
    expect(html).toContain("Arch");
  });

  it("incomplete Markdown of a stream shows the raw text of the line (DER-34-02)", () => {
    expect(render("Architecture: ![Arch](http")).toBe('<div class="markdown"><p>Architecture: ![Arch](http</p></div>');
  });
});

describe("safeUrl", () => {
  it.each([
    ["https://example.com", "https://example.com"],
    ["  http://example.com ", "http://example.com"],
    ["MAILTO:a@example.com", "MAILTO:a@example.com"],
    ["javascript:alert(1)", ""],
    [" javascript:alert(1)", ""],
    ["java\tscript:alert(1)", ""],
    ["//example.com", ""],
    ["relative/path", ""],
    ["", ""],
  ])("%j -> %j", (url, expected) => {
    expect(safeUrl(url)).toBe(expected);
  });
});
