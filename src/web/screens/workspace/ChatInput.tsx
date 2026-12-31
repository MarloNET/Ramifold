import { baseKeymap } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { Slice, type Node } from "prosemirror-model";
import { EditorState, NodeSelection, Selection } from "prosemirror-state";
import { EditorView, type NodeView } from "prosemirror-view";
import "prosemirror-view/style/prosemirror.css";
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { TreeNodeDto } from "../../../shared/api-schemas";
import { isSubmitKey } from "../../components/keyboard-submit";
import { usePlanViewState } from "../../state/plan-view-store";
import { messages } from "../../text/messages";
import { chatSchema, copiedContent, pastedContent, readableText, readDraft, readText, writeDraft } from "./chat-draft";
import { NodeReferenceText, referenceName } from "./NodeReferenceLink";
import { closeSearch, convertNumbers, moveSelection, nodeOptions, pickNode, referenceSearch, rejectReference, searchAgain, searchIn, type ReferenceSearch } from "./reference-search";
import { ReferenceOptions } from "./ReferenceOptions";

// The field "Message" (#536, ADR-008): a multi-line text field in which a typed `#1` becomes a link to the node. It is a
// ProseMirror editor, so React renders only the empty element. Enter submits, Shift+Enter adds a line (`isSubmitKey`).
// A typed `#` opens the nodes to choose from (ReferenceOptions); then the arrow keys, Enter and Escape belong to them.

/** Later than the change: screen readers drop a message that comes together with the closing list (ADR-008). */
const ANNOUNCEMENT_DELAY_MS = 300;

/** ProseMirror takes over the text of an input method shortly after `compositionend`. */
const COMPOSITION_DELAY_MS = 50;

/** HTML copied from this field with a link or a rejected `#` (`toDOM` of the schema); without them its plain text says it all. */
const OWN_HTML = /<span data-(node-ref|no-reference)=/;

export type ChatInputHandle = {
  /** Turns all typed numbers that name a node into links; reports the changed draft with `onChange` before it returns. */
  convertNumbers(): void;
  focus(): void;
};

/** A link in the text: follows its node in the loaded tree; for a deleted node number and title of the time it was made. */
function Reference({ reference }: { reference: Node }) {
  const { nodeId, number, title } = reference.attrs as { nodeId: string; number: string; title: string };
  const node = usePlanViewState((s) => s.view?.nodes.find((candidate) => candidate.id === nodeId));
  if (node === undefined) {
    return (
      <span role="link">
        {/* Not the label of the link itself: that would have to repeat the visible text in its order (WCAG 2.5.3). */}
        <span role="img" aria-label={messages["UI-003.deletedReference"](number, title)} />
        <span aria-hidden="true">
          #{number} {title}
          <span className="node-reference__mark"> · {messages["UI-003.referenceDeleted"]}</span>
        </span>
      </span>
    );
  }
  return (
    <span role="link" aria-label={referenceName(node)} className="node-reference">
      <NodeReferenceText node={node} />
    </span>
  );
}

class ReferenceView implements NodeView {
  dom = document.createElement("span");
  #root: Root = createRoot(this.dom);
  constructor(reference: Node) {
    this.#root.render(<Reference reference={reference} />);
  }
  destroy() {
    // React forbids unmounting while it renders.
    queueMicrotask(() => this.#root.unmount());
  }
}

/** The word that ends at `pos`, as a range for `convertNumbers`. */
function wordBefore(doc: Node, pos: number): { from: number; to: number } {
  const { parent, parentOffset } = doc.resolve(pos);
  // A link counts as one character, so positions stay.
  const word = /\S*$/.exec(parent.textBetween(0, parentOffset, "", "\ufffc"))![0];
  return { from: pos - word.length, to: pos };
}

/**
 * Inserts pasted or, with `at`, dropped content from other programs as plain text; false for content of this field.
 * Before ProseMirror parses it: styles in foreign HTML violate the Content-Security-Policy.
 */
function insertForeign(view: EditorView, event: Event, data: DataTransfer | null, at?: { left: number; top: number }): boolean {
  const html = data?.getData("text/html") ?? "";
  const text = data?.getData("text/plain") ?? "";
  // During a composition the browser would insert the HTML itself, so nothing is inserted.
  if (!view.composing && (OWN_HTML.test(html) || (html === "" && text === ""))) return false;
  event.preventDefault();
  if (view.composing) return true;
  if (at) {
    const place = view.posAtCoords(at);
    if (!place) return true;
    view.focus();
    view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(place.pos))));
  }
  view.pasteText(text);
  return true;
}

function referencesOf(doc: Node): Node[] {
  const references: Node[] = [];
  doc.descendants((part) => void (part.type === chatSchema.nodes.reference && references.push(part)));
  return references;
}

/** What a screen reader hears about the links after a change: added, removed or selected; else "". */
function referenceNews(before: EditorState, after: EditorState, nodes: readonly TreeNodeDto[]): string {
  const name = (reference: Node) => {
    const { nodeId, number, title } = reference.attrs as { nodeId: string; number: string; title: string };
    const node = nodes.find((candidate) => candidate.id === nodeId);
    return node ? referenceName(node) : messages["UI-003.deletedReference"](number, title);
  };
  const [old, now] = [referencesOf(before.doc), referencesOf(after.doc)];
  const news = [
    ...old.filter((reference) => !now.includes(reference)).map((reference) => messages["UI-003.referenceRemoved"](name(reference))),
    ...now.filter((reference) => !old.includes(reference)).map((reference) => messages["UI-003.referenceAdded"](name(reference))),
  ];
  const { selection } = after;
  if (news.length === 0 && selection instanceof NodeSelection && !selection.eq(before.selection)) {
    return messages["UI-003.referenceSelected"](name(selection.node));
  }
  return news.join(". ");
}

export function ChatInput({
  ref,
  ...props
}: {
  labelId: string;
  hintId: string;
  draft: string;
  nodes: readonly TreeNodeDto[];
  onChange: (draft: string) => void;
  onSubmit: () => void;
  ref: Ref<ChatInputHandle>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(null);
  // The editor lives longer than one render.
  const latest = useRef(props);
  const reported = useRef(props.draft);
  const listId = useId();
  const [open, setOpen] = useState<{ search: ReferenceSearch; anchor: { left: number; top: number } } | null>(null);
  const [news, setNews] = useState({ text: "" });
  const [announcement, setAnnouncement] = useState("");

  /** Shows the list as the editor has it now, at the `#`. */
  const showSearch = () => {
    const view = viewRef.current!;
    const search = searchIn(view.state);
    setOpen(search && { search, anchor: view.coordsAtPos(search.from) });
  };

  const pick = (node: TreeNodeDto) => {
    const view = viewRef.current!;
    for (const tr of pickNode(view.state, node)) view.dispatch(tr);
    // The title can move the cursor to a line further down.
    view.dispatch(view.state.tr.scrollIntoView());
  };

  const convert = (range?: { from: number; to: number }) => {
    const view = viewRef.current!;
    for (const tr of convertNumbers(view.state, latest.current.nodes, range)) view.dispatch(tr);
  };

  const createState = (draft: string) => {
    const doc = readDraft(draft);
    return EditorState.create({
      doc,
      selection: Selection.atEnd(doc),
      plugins: [
        history(),
        referenceSearch(() => latest.current.nodes),
        keymap({
          "Mod-z": undo,
          "Mod-y": redo,
          "Shift-Mod-z": redo,
          "Shift-Enter": (state, dispatch) => {
            const word = wordBefore(state.doc, state.selection.from);
            const tr = state.tr.deleteSelection();
            dispatch?.(tr.split(tr.selection.from).scrollIntoView());
            convert(word);
            return true;
          },
        }),
        keymap(baseKeymap),
      ],
    });
  };

  useLayoutEffect(() => {
    latest.current = props;
  });

  useLayoutEffect(() => {
    const view: EditorView = new EditorView(
      { mount: host.current! },
      {
        state: createState(latest.current.draft),
        nodeViews: { reference: (node) => new ReferenceView(node) },
        dispatchTransaction(tr) {
          const before = view.state;
          view.updateState(before.apply(tr));
          showSearch();
          const { nodes } = latest.current;
          const noMatch = (search: ReferenceSearch | null) => search !== null && nodeOptions(search.query, nodes).options.length === 0;
          const noMatchNow = noMatch(searchIn(view.state));
          const text = referenceNews(before, view.state, nodes);
          if (text !== "") setNews({ text });
          else if (noMatchNow !== noMatch(searchIn(before))) setNews({ text: noMatchNow ? messages["UI-003.noMatchingNode"] : "" });
          if (!tr.docChanged) return;
          reported.current = writeDraft(view.state.doc);
          latest.current.onChange(reported.current);
        },
        handleKeyDown(view, event) {
          const search = searchIn(view.state);
          const options = search ? nodeOptions(search.query, latest.current.nodes).options : [];
          if (search && event.key === "Escape") {
            // Closes only the list, nothing behind it.
            event.stopPropagation();
            view.dispatch(rejectReference(view.state));
            return true;
          }
          if (search && event.key === "Tab") {
            view.dispatch(closeSearch(view.state));
            return false;
          }
          const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : null;
          if (step !== null && options.length > 0 && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
            view.dispatch(moveSelection(view.state, step, options));
            return true;
          }
          if (event.key !== "Enter" || event.shiftKey) return false;
          // As in a <textarea>, Enter with another key adds no line, nor does the Enter that ends an IME composition.
          if (!isSubmitKey(event, "enter")) return true;
          const chosen = search && options.find((node) => node.id === search.selected);
          if (chosen) {
            pick(chosen);
            return true;
          }
          if (search) view.dispatch(closeSearch(view.state));
          latest.current.onSubmit();
          return true;
        },
        // The double click has selected the word or space at the link.
        handleDoubleClickOn(view, _pos, node, nodePos) {
          if (node.type !== chatSchema.nodes.reference) return false;
          view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos)));
          return true;
        },
        transformCopied: (slice) => new Slice(copiedContent(slice.content, latest.current.nodes), slice.openStart, slice.openEnd),
        clipboardTextSerializer: (slice) => readableText(slice.content, latest.current.nodes),
        clipboardTextParser: (text) => new Slice(readText(text), 1, 1),
        // Open at both ends, so the first and last line join the text at the cursor, also after Ctrl+A.
        transformPasted: (slice) => Slice.maxOpen(pastedContent(slice.content, latest.current.nodes)),
        handlePaste(view, _event, slice) {
          // Nothing to paste, e.g. a picture: the selected text stays.
          if (slice.size === 0) return true;
          const { from } = view.state.selection;
          view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView().setMeta("paste", true));
          convert({ from, to: view.state.selection.to });
          return true;
        },
        handleDOMEvents: {
          paste: (view, event) => insertForeign(view, event, event.clipboardData),
          // A drag inside the field stays with ProseMirror.
          drop: (view, event) =>
            (view.composing || !view.dragging) && insertForeign(view, event, event.dataTransfer, { left: event.clientX, top: event.clientY }),
          compositionend: (view) => {
            setTimeout(() => {
              if (view.isDestroyed || view.composing || !view.hasFocus()) return;
              view.dispatch(searchAgain(view.state));
              // A space that belonged to the composition.
              const { $from } = view.state.selection;
              if (/[ \u3000\u00a0]$/.test($from.nodeBefore?.text ?? "")) convert(wordBefore(view.state.doc, $from.pos - 1));
            }, COMPOSITION_DELAY_MS);
          },
          blur: (view) => {
            if (searchIn(view.state)) view.dispatch(closeSearch(view.state));
          },
        },
        handleTextInput(view, from, _to, text, insertText) {
          if (view.composing || !/^[ \u3000\u00a0]$/.test(text)) return false;
          const word = wordBefore(view.state.doc, from);
          // First the space, then the link: undo gives back the text with its space.
          view.dispatch(insertText());
          convert(word);
          return true;
        },
      },
    );
    viewRef.current = view;
    const follow = () => {
      if (searchIn(view.state)) showSearch();
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
      view.destroy();
    };
  }, []);

  // A change of the draft from elsewhere, e.g. emptied by the answer to a message sent before the node was changed.
  useLayoutEffect(() => {
    if (props.draft === reported.current) return;
    reported.current = props.draft;
    viewRef.current!.updateState(createState(props.draft));
    showSearch();
  }, [props.draft]);

  // The tree changed, e.g. loaded anew after `409 reference_outdated`: the open list may have other options.
  useLayoutEffect(() => {
    const view = viewRef.current!;
    if (searchIn(view.state)) view.dispatch(searchAgain(view.state));
  }, [props.nodes]);

  useEffect(() => {
    const timer = setTimeout(() => setAnnouncement(news.text), ANNOUNCEMENT_DELAY_MS);
    return () => {
      clearTimeout(timer);
      // Emptied in between, so the same message is read again.
      setAnnouncement("");
    };
  }, [news]);

  useImperativeHandle(ref, () => ({ convertNumbers: () => convert(), focus: () => viewRef.current!.focus() }), []);

  const options = open ? nodeOptions(open.search.query, props.nodes).options : [];
  const index = options.findIndex((node) => node.id === open?.search.selected);
  return (
    <>
      <div
        ref={host}
        className="chat-composer__field"
        role="textbox"
        aria-multiline="true"
        aria-labelledby={props.labelId}
        aria-describedby={props.hintId}
        aria-autocomplete="list"
        aria-controls={options.length > 0 ? listId : undefined}
        aria-activedescendant={options[index] && `${listId}-${options[index].id}`}
      />
      {open && <ReferenceOptions id={listId} options={options} index={index} anchor={open.anchor} onPick={pick} />}
      {/* Orca stays silent on atomic regions, and "status" is atomic by default (ADR-008). */}
      <p className="visually-hidden" role="status" aria-atomic="false">
        {announcement}
      </p>
    </>
  );
}
