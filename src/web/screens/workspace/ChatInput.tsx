import { baseKeymap, splitBlock } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import type { Node } from "prosemirror-model";
import { EditorState, Selection } from "prosemirror-state";
import { EditorView, type NodeView } from "prosemirror-view";
import "prosemirror-view/style/prosemirror.css";
import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { TreeNodeDto } from "../../../shared/api-schemas";
import { isSubmitKey } from "../../components/keyboard-submit";
import { usePlanViewState } from "../../state/plan-view-store";
import { messages } from "../../text/messages";
import { readDraft, writeDraft } from "./chat-draft";
import { NodeReferenceText, referenceName } from "./NodeReferenceLink";
import { convertNumbers } from "./reference-search";

// The field "Message" (#536, ADR-008): a multi-line text field in which a typed `#1` becomes a link to the node. It is a
// ProseMirror editor, so React renders only the empty element. Enter submits, Shift+Enter adds a line (`isSubmitKey`).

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
  ignoreMutation = () => true;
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
        keymap({
          "Mod-z": undo,
          "Mod-y": redo,
          "Shift-Mod-z": redo,
          "Shift-Enter": (state, dispatch) => {
            const word = wordBefore(state.doc, state.selection.from);
            splitBlock(state, dispatch);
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
          view.updateState(view.state.apply(tr));
          if (!tr.docChanged) return;
          reported.current = writeDraft(view.state.doc);
          latest.current.onChange(reported.current);
        },
        handleKeyDown(_view, event) {
          if (event.key !== "Enter" || event.shiftKey) return false;
          // As in a <textarea>, Enter with another key adds no line, nor does the Enter that ends an IME composition.
          if (isSubmitKey(event, "enter")) latest.current.onSubmit();
          return true;
        },
        handleTextInput(view, from, _to, text, insertText) {
          if (!/^[ \u3000]$/.test(text)) return false;
          const word = wordBefore(view.state.doc, from);
          // First the space, then the link: undo gives back the text with its space.
          view.dispatch(insertText());
          convert(word);
          return true;
        },
      },
    );
    viewRef.current = view;
    return () => view.destroy();
  }, []);

  // A change of the draft from elsewhere, e.g. emptied by the answer to a message sent before the node was changed.
  useLayoutEffect(() => {
    if (props.draft === reported.current) return;
    reported.current = props.draft;
    viewRef.current!.updateState(createState(props.draft));
  }, [props.draft]);

  useImperativeHandle(ref, () => ({ convertNumbers: () => convert(), focus: () => viewRef.current!.focus() }), []);

  return (
    <div
      ref={host}
      className="chat-composer__field"
      role="textbox"
      aria-multiline="true"
      aria-labelledby={props.labelId}
      aria-describedby={props.hintId}
    />
  );
}
