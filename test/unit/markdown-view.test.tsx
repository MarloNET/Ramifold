import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MarkdownView, RawTextFallback, safeUrl } from "../../src/web/components/MarkdownView";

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

  it("a node: address renders through references only for listed ids; without references it stays blocked (#534)", () => {
    const listed = "01JDQ7Z8M3A6Y2W4X5V7T9R5A1";
    const text = `[#1](node:${listed}) [#2](node:01JDQ7Z8M3A6Y2W4X5V7T9R5B1) [x](https://example.org) ![y](node:${listed})`;
    const references = { nodeIds: [listed], render: (nodeId: string, label: ReactNode) => <b id={nodeId}>{label}</b> };
    expect(renderToStaticMarkup(<MarkdownView text={text} references={references} />)).toBe(
      `<div class="markdown"><p><b id="${listed}">#1</b> #2 <a href="https://example.org" target="_blank" rel="noopener noreferrer">x</a> y</p></div>`,
    );
    expect(render(text)).toBe(
      '<div class="markdown"><p>#1 #2 <a href="https://example.org" target="_blank" rel="noopener noreferrer">x</a> y</p></div>',
    );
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

  it("a corpus of links and images: javascript: never becomes a link, only http:, https:, mailto: in a new tab, images only as links (REQ-060)", () => {
    const corpus = [
      '<a href="javascript:alert(1)">html</a> [inline](javascript:alert%282%29) <javascript:alert(3)> [ref][r] [Ref][R2]',
      "![bad](javascript:alert(4)) ![pic](https://example.com/p.png) [s](https://example.com) [p](http://example.com) [m](mailto:a@example.com)",
      "",
      "[r]: javascript:alert(5)",
      "[R2]: JaVaScRiPt:alert(6)",
    ].join("\n");
    const html = render(corpus);
    expect(html).not.toMatch(/javascript:[^<]*"|<img|<script/i);
    expect(html).toContain("&lt;a href=&quot;javascript:alert(1)&quot;&gt;html&lt;/a&gt;");
    const hrefs = [...html.matchAll(/<a ([^>]*)>/g)].map(([, attrs]) => attrs);
    expect(hrefs.map((attrs) => /href="([^"]*)"/.exec(attrs!)?.[1])).toEqual([
      "https://example.com/p.png",
      "https://example.com",
      "http://example.com",
      "mailto:a@example.com",
    ]);
    for (const attrs of hrefs) expect(attrs).toMatch(/target="_blank".*rel="noopener noreferrer"/);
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

  it("an image with an empty alt text and a forbidden address shows the text Image without a link", () => {
    expect(render("![](javascript:x)")).toBe('<div class="markdown"><p>Image</p></div>');
  });

  it.each([
    "Architecture: ![Arch](http",
    "Architecture: ![Arch](https://exa",
    "Architecture: ![Arch](https://example.com/a.p",
    "Architecture: ![Arch](www.example.com/a.p",
    "See [x](https://a.com",
    "See [x]( https://a.com and https://b.com",
    "See [x](mailto:team@example.com",
  ])("incomplete Markdown of a stream shows the raw text of the line: %j (DER-34-02)", (line) => {
    expect(render(line)).toBe(`<div class="markdown"><p>${line}</p></div>`);
  });

  it("an address outside an open link or image destination still becomes a link", () => {
    const html = render("[a](https://a.com) and (see https://b.com");
    expect(html).toContain('<a href="https://a.com" target="_blank" rel="noopener noreferrer">a</a>');
    expect(html).toContain('<a href="https://b.com" target="_blank" rel="noopener noreferrer">https://b.com</a>');
  });

  it.each([
    ["tight", "- [ ] open task\n- [x] done task\n  - nested"],
    ["loose", "- [ ] open task\n\n- [x] done task\n\n  more"],
  ])("a checkbox of a %s task list is named by its item text (REQ-062)", (_kind, text) => {
    const html = render(text);
    expect(html).toMatch(/<label><input type="checkbox" disabled=""\/> open task<\/label>/);
    expect(html).toMatch(/<label><input type="checkbox" disabled="" checked=""\/> done task\n?<\/label>/);
    expect(html).not.toMatch(/<label>(?:(?!<\/label>)[^])*<(ul|p)>/);
  });

  it("a footnote heading is only for screen readers and has no back reference", () => {
    const html = render("Claim[^1]\n\n[^1]: note");
    expect(html).toContain('<h2 class="visually-hidden" id="footnote-label">Footnotes</h2>');
    expect(html).toMatch(/<p>note\s*<\/p>/);
    expect(html).not.toContain("↩");
    expect(html).not.toContain("sr-only");
  });
});

describe("markBeforeLine (TechSpec 2.17)", () => {
  const marked = (text: string, line: number) =>
    renderToStaticMarkup(<MarkdownView text={text} markBeforeLine={{ line, mark: <i>New</i> }} />).replace(/\n/g, "");

  it.each([
    ["heading", "Alt\n\n## Kosten", 3, "<p>Alt</p><i>New</i><h2>Kosten</h2>"],
    ["paragraph", "Alt\n\nNeu", 3, "<p>Alt</p><i>New</i><p>Neu</p>"],
    ["list", "Alt\n\n- Neu", 3, "<p>Alt</p><i>New</i><ul><li>Neu</li></ul>"],
    ["first block", "## Kosten", 1, "<i>New</i><h2>Kosten</h2>"],
    ["line ends \\r\\n", "Alt\r\n\r\nNeu", 3, "<p>Alt</p><i>New</i><p>Neu</p>"],
  ])("puts the mark before the top-level block that starts in the line: %s", (_name, text, line, html) => {
    expect(marked(text, line)).toBe(`<div class="markdown">${html}</div>`);
  });

  it.each([
    ["open code block", "```\nAlt\n\n## Kosten", 4],
    ["item of an earlier list", "- Alt\n\n- Neu", 3],
    ["second line of a paragraph", "Alt\nNeu", 2],
  ])("shows no mark where no top-level block starts: %s", (_name, text, line) => {
    expect(marked(text, line)).not.toContain("<i>");
  });
});

describe("RawTextFallback", () => {
  const fallback = (text: string, failed: boolean) => {
    const view = new RawTextFallback({ text, children: <MarkdownView text={text} /> });
    view.state = { failed };
    return view;
  };

  it("shows the raw text after a rendering error (DER-34-02)", () => {
    expect(RawTextFallback.getDerivedStateFromError()).toEqual({ failed: true });
    expect(renderToStaticMarkup(<>{fallback("**bold", true).render()}</>)).toBe('<div class="plain-text">**bold</div>');
  });

  it("shows the Markdown again when the text changes after an error", () => {
    const view = fallback("**bold**", true);
    const setState = vi.spyOn(view, "setState").mockImplementation(() => undefined);
    view.componentDidUpdate({ text: "**bold" });
    expect(setState).toHaveBeenCalledWith({ failed: false });
    setState.mockClear();
    view.componentDidUpdate({ text: "**bold**" });
    expect(setState).not.toHaveBeenCalled();
    view.state = { failed: false };
    expect(renderToStaticMarkup(<>{view.render()}</>)).toBe('<div class="markdown"><p><strong>bold</strong></p></div>');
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
