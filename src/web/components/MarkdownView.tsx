import { Component, type ReactNode } from "react";
import { Link, Tooltip, TooltipTrigger } from "react-aria-components";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { messages } from "../text/messages";
import { Icon } from "./Icon";

// Markdown of objective, result and chat (REQ-048; TechSpec 4.3, 5; UI-003 "Markdown"): GFM via react-markdown and
// remark-gfm. Never executable (REQ-060): HTML becomes visible text, addresses only http:, https:, mailto:, no
// dangerouslySetInnerHTML. Nothing is fetched (REQ-061): an image is a link with the image symbol and a tooltip.
// Tables and code blocks scroll horizontally in an area of their own. Rendering never throws to the screen: on an
// error the raw text is shown (DER-34-02).

const TOOLTIP_DELAY_MS = 600;
const SAFE_URL = /^(https?|mailto):/i;

/** The address if it uses http:, https: or mailto:, otherwise "" (react-markdown `urlTransform`). */
export function safeUrl(url: string): string {
  const trimmed = url.trim();
  return SAFE_URL.test(trimmed) ? trimmed : "";
}

type MdNode = { type: string; value?: string; children?: MdNode[] };

/** Remark plugin: every HTML node becomes a text node with the same source, so it is shown and never parsed. */
function remarkHtmlAsText() {
  const visit = (node: MdNode) => {
    if (node.type === "html") node.type = "text";
    node.children?.forEach(visit);
  };
  return (tree: MdNode) => visit(tree);
}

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

const components: Components = {
  a: ({ href, children }) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <>{children}</>
    ),
  img: ({ src, alt = "" }) => (typeof src === "string" && src !== "" ? <ImageLink src={src} alt={alt} /> : <>{alt}</>),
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
};

/** Shows the raw text if rendering the Markdown fails (DER-34-02). */
class RawTextFallback extends Component<{ text: string; children: ReactNode }, { failed: boolean }> {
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

export function MarkdownView({ text }: { text: string }) {
  return (
    <RawTextFallback text={text}>
      <div className="markdown">
        <Markdown remarkPlugins={[remarkGfm, remarkHtmlAsText]} urlTransform={safeUrl} components={components}>
          {text}
        </Markdown>
      </div>
    </RawTextFallback>
  );
}
