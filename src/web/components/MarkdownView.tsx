import { Component, createContext, useContext, type ReactNode } from "react";
import { Link, Tooltip, TooltipTrigger } from "react-aria-components";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { messages } from "../text/messages";
import { Icon } from "./Icon";
import { TOOLTIP_DELAY_MS } from "./IconButton";

// Markdown of objective, result and chat (REQ-048; TechSpec 4.3, 5; UI-003 "Markdown"): GFM via react-markdown and
// remark-gfm. Never executable (REQ-060): HTML becomes visible text, addresses only http:, https:, mailto:, no
// dangerouslySetInnerHTML; `node:` only for listed nodes of a caller that shows references (#534). Nothing is
// fetched (REQ-061): an image is a link with the image symbol and a tooltip.
// Tables and code blocks scroll horizontally in an area of their own. Rendering never throws to the screen: on an
// error the raw text is shown (DER-34-02).

const SAFE_URL = /^(https?|mailto):/i;

/** The address if it uses http:, https: or mailto:, otherwise "" (react-markdown `urlTransform`). */
export function safeUrl(url: string): string {
  const trimmed = url.trim();
  return SAFE_URL.test(trimmed) ? trimmed : "";
}

type Position = { start: { line?: number; offset?: number }; end: { offset?: number } };
type MdNode = { type: string; value?: string; children?: MdNode[]; position?: Position; data?: { hName: string } };
type HastNode = { type: string; tagName?: string; properties?: Record<string, unknown>; children?: HastNode[] };

/** Remark plugin: every HTML node becomes a text node with the same source, so it is shown and never parsed. */
function remarkHtmlAsText() {
  const visit = (node: MdNode) => {
    if (node.type === "html") node.type = "text";
    node.children?.forEach(visit);
  };
  return (tree: MdNode) => visit(tree);
}

/** Source before the position ends inside a link or image destination that is not closed yet: `[x](`, `![x](http…`. */
const OPEN_DESTINATION = /\]\([^)]*$/;

/**
 * Remark plugin: a GFM autolink literal inside a link or image whose destination is still open (`![Arch](https://ex`
 * while the line streams) stays the raw text of the line, never a link to the cut-off address (DER-34-02).
 */
function remarkOpenDestinationAsText() {
  return (tree: MdNode, file: { value: unknown }) => {
    const source = String(file.value);
    const visit = (node: MdNode) => {
      const from = node.position?.start.offset;
      node.children = node.children?.map((child) => {
        const start = child.position?.start.offset;
        const end = child.position?.end.offset;
        const literal = child.type === "link" && start !== undefined && !"[<".includes(source[start] ?? "[");
        if (literal && from !== undefined && end !== undefined && OPEN_DESTINATION.test(source.slice(from, start))) {
          return { type: "text", value: source.slice(start, end) };
        }
        visit(child);
        return child;
      });
    };
    visit(tree);
  };
}

const MARK_ELEMENT = "block-mark";
const MarkContext = createContext<ReactNode>(null);

/** Addresses `node:<id>` of the listed nodes (#534) and what a link to one shows; `label` is the text of the link. */
type NodeReferences = { nodeIds: readonly string[]; render: (nodeId: string, label: ReactNode) => ReactNode };
const NODE_URL = "node:";
const NodeReferencesContext = createContext<NodeReferences | undefined>(undefined);

function MarkdownLink({ href, children }: { href?: string; children?: ReactNode }) {
  const references = useContext(NodeReferencesContext);
  if (!href) return <>{children}</>;
  // Only addresses of listed nodes pass `urlTransform`.
  if (references !== undefined && href.startsWith(NODE_URL)) return <>{references.render(href.slice(NODE_URL.length), children)}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** Remark plugin: puts the mark before the top-level block that starts in `line`; without such a block there is none. */
function remarkMarkBeforeLine({ line }: { line: number | undefined }) {
  return (tree: MdNode) => {
    const at = tree.children?.findIndex((block) => block.position?.start.line === line) ?? -1;
    if (line !== undefined && at !== -1) tree.children?.splice(at, 0, { type: "blockMark", data: { hName: MARK_ELEMENT }, children: [] });
  };
}

const BLOCK_ELEMENTS = new Set(["p", "ul", "ol", "li", "div", "pre", "table", "blockquote", "hr", "h1", "h2", "h3", "h4", "h5", "h6"]);

/**
 * Rehype plugin: the checkbox of a GFM task list item and the text after it are wrapped in a label, so the disabled
 * checkbox is named by its item text (REQ-062).
 */
function rehypeLabelTaskCheckboxes() {
  const visit = (node: HastNode) => {
    const children = node.children;
    if (!children || node.tagName === "label") return;
    const at = children.findIndex((child) => child.tagName === "input" && child.properties?.type === "checkbox");
    if (at !== -1) {
      let end = at + 1;
      while (end < children.length && !BLOCK_ELEMENTS.has(children[end]?.tagName ?? "")) end++;
      children.splice(at, end - at, { type: "element", tagName: "label", properties: {}, children: children.slice(at, end) });
    }
    children.forEach(visit);
  };
  return (tree: HastNode) => visit(tree);
}

/** GFM footnotes: the "Footnotes" heading only for screen readers, no back reference (in-page addresses are removed). */
const remarkRehypeOptions = { footnoteLabelProperties: { className: ["visually-hidden"] }, footnoteBackContent: () => [] };

function ImageLink({ src, alt }: { src: string; alt: string }) {
  const tooltip = alt === "" ? `${messages["MarkdownView.imageTooltip"]}\n${src}` : messages["MarkdownView.imageTooltip"];
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY_MS}>
      <Link className="markdown__image-link" href={src} target="_blank" rel="noopener noreferrer">
        <Icon name="image-link" />
        {alt === "" ? messages["MarkdownView.image"] : alt}
      </Link>
      <Tooltip className="tooltip markdown__tooltip" placement="top">
        {tooltip}
      </Tooltip>
    </TooltipTrigger>
  );
}

const components = {
  // Through a context, so that the element stays mounted and keeps the focus when the view renders again.
  [MARK_ELEMENT]: () => <>{useContext(MarkContext)}</>,
  a: ({ href, children }) => <MarkdownLink href={href}>{children}</MarkdownLink>,
  img: ({ src, alt = "" }) =>
    typeof src === "string" && src !== "" ? <ImageLink src={src} alt={alt} /> : <>{alt === "" ? messages["MarkdownView.image"] : alt}</>,
  table: ({ children }) => (
    <div className="markdown__scroll" tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
  pre: ({ children }) => (
    <pre className="markdown__scroll" tabIndex={0}>
      {children}
    </pre>
  ),
} as Components;

/** Shows the raw text if rendering the Markdown fails (DER-34-02). */
export class RawTextFallback extends Component<{ text: string; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidUpdate(previous: { text: string }) {
    if (this.state.failed && previous.text !== this.props.text) this.setState({ failed: false });
  }

  override render() {
    return this.state.failed ? <div className="plain-text">{this.props.text}</div> : this.props.children;
  }
}

export function MarkdownView({
  text,
  markBeforeLine = null,
  references,
}: {
  text: string;
  /** The marker "New" (TechSpec 2.17) before the top-level block that starts in this line of `text` (1-based). */
  markBeforeLine?: { line: number; mark: ReactNode } | null;
  /** Without it `node:` addresses stay blocked like every other unknown address. */
  references?: NodeReferences;
}) {
  const urlTransform = (url: string, key: string) =>
    key === "href" && references?.nodeIds.some((nodeId) => url === `${NODE_URL}${nodeId}`) ? url : safeUrl(url);
  return (
    <RawTextFallback text={text}>
      <div className="markdown">
        <MarkContext value={markBeforeLine?.mark}>
          <NodeReferencesContext value={references}>
            <Markdown
              remarkPlugins={[remarkGfm, remarkHtmlAsText, remarkOpenDestinationAsText, [remarkMarkBeforeLine, { line: markBeforeLine?.line }]]}
              rehypePlugins={[rehypeLabelTaskCheckboxes]}
              remarkRehypeOptions={remarkRehypeOptions}
              urlTransform={urlTransform}
              components={components}
            >
              {text}
            </Markdown>
          </NodeReferencesContext>
        </MarkContext>
      </div>
    </RawTextFallback>
  );
}
