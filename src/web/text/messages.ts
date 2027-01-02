// All texts of the web-ui (REQ-068). Keys are MSG/TERM ids or `screen.element`; wording only from the UI/UX Design
// (docs/ux/screens/*/screen.md, docs/ux/DESIGN.md, docs/ux/uiux-design.md). English also on German systems.

export const messages = {
  "AppHeader.brand": "Ramifold",
  "AppHeader.projectFolder": (displayPath: string) => `Project folder: ${displayPath}`,
  "AppHeader.dataNotice": "Data notice",
  "AppHeader.simulatedAi": "Simulated AI",
  "AppHeader.simulatedAiTooltip": "AI answers are simulated and do not come from a real AI.",
  "AppHeader.readOnly": "Read-only",
  "AppHeader.breadcrumb": "Breadcrumb",
  "AppHeader.projects": "Projects",
  "AppHeader.export": "Export",
  "Banner.dismiss": "Dismiss",

  // MSG-001, variants after the start (finding of `connected`) and on request (`409 agent_unavailable`, chat `not_sent`);
  // "too old" is the same text at the start and on request.
  "MSG-001.startNotFound":
    "Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.",
  "MSG-001.tooOld":
    'Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.',
  "MSG-001.notInstalled":
    "Claude Code is not installed. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal.",
  "MSG-001.notSignedIn": 'Claude Code is not signed in. Open a terminal, run "claude" and sign in, then send your message again.',

  // MSG-002 with the short text of its cause (uiux-design.md "Ursachen beim Speichern", KL-01; `unknown` KL-04). Every
  // short text ends with its own full stop, which is the one after "<cause>".
  "MSG-002": (cause: string) => `Your change was not saved. Cause: ${cause} Your input is still here; you can try again.`,
  "MSG-002.no_permission": "Ramifold has no permission to write to the project folder.",
  "MSG-002.read_only_file_system": "The project folder is on a read-only file system.",
  "MSG-002.disk_full": "The disk is full.",
  "MSG-002.file_system_error": "A file system error occurred. Details are in the terminal and the error log.",
  "MSG-002.unknown": "An unknown error occurred. Details are in the terminal and the error log.",
  // MSG-003 (REQ-069, TechSpec 2.7 UI-003.disabled) with number and title of the node of the running request: "message"
  // after "Send", "request" after "Suggest sub-items", "Summarize with AI" and "Use in result".
  "MSG-003.message": (number: string | null, title: string) =>
    `AI request running in ${number === null ? title : `${number} ${title}`}. Your message was not sent.`,
  "MSG-003.request": (number: string | null, title: string) =>
    `AI request running in ${number === null ? title : `${number} ${title}`}. Your request was not sent.`,
  // MSG-005 (read-only, TechSpec 2.12) with the title of the plan, and the line "Affected: …" when the rejected action
  // was about a node (the root without number).
  "MSG-005": (planTitle: string) =>
    `"${planTitle}" was changed outside Ramifold. What this window shows may be out of date. Nothing was saved, and this project is read-only until you restart Ramifold. Copy any text you want to keep now: restarting discards everything that is not saved, including the text in this window. Reloading this window is not enough. Then restart Ramifold in the terminal to load the changed version.`,
  "MSG-005.affected": (number: string | null, title: string) => (number === null ? `Affected: ${title}` : `Affected: ${number} ${title}`),
  "MSG-004": "This node no longer exists. It was deleted in another window. Your text stays here so you can copy it.",
  // MSG-007 (only chat messages) with the short text of its cause (MSG-015.<code>), which ends with its own full stop.
  "MSG-007": (cause: string) => `The AI answer is incomplete. Cause: ${cause} Your message is kept; use "Send again" to ask again.`,
  "MSG-008": "Session was rebuilt from the saved chat history.",
  "MSG-009": "The AI returned no usable suggestions. The plan is unchanged. Try again.",
  // MSG-010 after the export (TechSpec 2.13) with the path of PLAN.md relative to the project folder.
  "MSG-010": (relativePath: string) => `Exported to ${relativePath}. Each export overwrites this file.`,
  "MSG-011":
    "This result is being edited in another window. If you closed that window just now, it can take a moment (up to about 15 seconds) until you can edit here.",
  // MSG-017 (TechSpec v0.31 2.5, 2.17): the AI draft was discarded in another window before this window used it.
  "MSG-017": "This draft was discarded in another window. The node was reloaded. Your text stays here so you can copy it.",
  // MSG-018 (#534): `409 reference_outdated` on "Send".
  "MSG-018":
    "Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the references in your message and send it again.",
  // MSG-019 (#536): "Send" with a reference to a node that the loaded tree no longer has.
  "MSG-019": "Your message was not sent. It refers to a deleted node. Remove the reference and send it again.",
  // MSG-015 with the short text of its cause (uiux-design.md "Ursachen (CC-12)", 14 AI codes). Every short text ends with
  // its own full stop, which is the one after "<cause>". For `not_authenticated` the step to sign in replaces
  // "Try again." (H-01, AC-REQ-004-03). The short texts `MSG-015.<code>` are also the causes of MSG-007 and of the marks
  // at chat messages ("incomplete – <cause>").
  // MSG-013 (server-down, TechSpec 2.2): permanent banner above the header and in open dialogs.
  "MSG-013":
    "Ramifold is no longer running. Start it again in the terminal, then reload this window or open the address it shows. This window does not reconnect by itself, even if Ramifold starts again on the same port. Text you typed stays in this window; copy it before you reload or close it.",
  "MSG-015": (cause: string) => `The AI request failed. Cause: ${cause} The plan is unchanged. Try again.`,
  "MSG-015.notAuthenticated":
    'The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.',
  "MSG-015.agent_not_found": "Claude Code was not found or could not be started.",
  "MSG-015.agent_too_old": "Claude Code is too old (needs v2.1.248 or newer).",
  "MSG-015.not_authenticated": "Claude Code is not signed in.",
  "MSG-015.network": "There is no connection to the AI provider.",
  "MSG-015.usage_limit": "The usage limit of the AI provider was reached.",
  "MSG-015.provider_error": "The AI provider reported an error.",
  "MSG-015.agent_exited": "Claude Code stopped unexpectedly.",
  "MSG-015.agent_protocol": "Ramifold could not understand the output of Claude Code.",
  "MSG-015.timeout": "Claude Code did not respond in time and was stopped.",
  "MSG-015.instance_stopped": "Ramifold was stopped during the request.",
  "MSG-015.unusable_result": "The AI answer was not in the expected format.",
  "MSG-015.aborted_by_planner": "You stopped the request.",
  "MSG-015.external_change": "The project was changed outside Ramifold.",
  "MSG-015.unknown": "An unknown error occurred. Details are in the terminal and the error log.",
  // MSG-016 after a failed summary with the short text of its cause (the short texts of MSG-015, "Ursachen (CC-12)");
  // an empty or unusable summary has the short text of `unusable_result`. For `not_authenticated` the step to sign in
  // replaces "Try again." (H-01, AC-REQ-004-03).
  "MSG-016": (cause: string) => `The AI request failed. Cause: ${cause} Your draft and the saved result are unchanged. Try again.`,
  "MSG-016.notAuthenticated":
    'The AI request failed. Cause: Claude Code is not signed in. Your draft and the saved result are unchanged. Open a terminal, run "claude" and sign in, then try again.',

  "ModalDialog.close": "Close",

  "ToastRegion.close": "Close",

  "MarkdownView.image": "Image",
  "MarkdownView.imageTooltip": "Images are not loaded. Opens in a new tab.",

  "StatusBadge.open": "No result yet",
  "StatusBadge.concept": "Concept",
  "StatusBadge.fixed": "Fixed plan",
  "StatusBadge.notSent": "not sent",
  "StatusBadge.incomplete": "incomplete",
  "StatusBadge.notSaved": "not saved",
  "StatusBadge.aborted": "aborted",

  "UI-001.heading": "Projects",
  "UI-001.loading": "Loading projects…",
  "UI-001.empty": "No project in this folder yet.",
  "UI-001.newProject": "New project",
  "UI-001.columnTitle": "Title",
  "UI-001.columnCreated": "Created",
  "UI-001.untitled": "(untitled)",
  "UI-001.pageTitle": (folderName: string) => `Projects – ${folderName} – Ramifold`,
  // Prefix of the page title in the state server-down (A-UX-16).
  "pageTitle.stopped": (title: string) => `Stopped – ${title}`,
  "UI-001.columnActions": "Actions",
  "UI-001.notReadable": "Not readable",
  "UI-001.details": "Details",
  "UI-001.error": "The projects could not be loaded. Restart Ramifold and try again.",

  "UI-002.title": "New project",
  "UI-002.titleLabel": "Title (required)",
  "UI-002.objectiveLabel": "Objective",
  "UI-002.cancel": "Cancel",
  "UI-002.create": "Create project",
  "UI-002.creating": "Creating…",
  "UI-002.titleRequired": "A title is required.",
  "UI-002.titleTooLong": "The title can be at most 200 characters.",

  "UI-003.projectCreated": "Project created",
  "UI-003.pageTitle": (planTitle: string, folderName: string) => `${planTitle} – ${folderName} – Ramifold`,
  "UI-003.loadingPlan": "Loading plan…",
  "UI-003.plan": "Plan",
  "UI-003.showPlan": "Show plan",
  "UI-003.hidePlan": "Hide plan",
  "UI-003.collapsePlan": "Collapse plan",
  "UI-003.expandPlan": "Expand plan",
  "UI-003.progressCount": (fixed: number, total: number) => `${fixed} of ${total} fixed`,
  "UI-003.collapseResult": "Collapse result",
  "UI-003.expandResult": "Expand result",
  "UI-003.resizeResult": "Resize result",
  "UI-003.objectiveMore": "more",
  "UI-003.objectiveLess": "less",
  "UI-003.moreActions": "More actions",
  "UI-003.deleteNode": "Delete node …",
  // Accessible names of the tree row arrow; set explicitly, React Aria would localize them by the browser language.
  "UI-003.expand": "Expand",
  "UI-003.collapse": "Collapse",
  "UI-003.draft": "Draft",
  "UI-003.aiDraftNotice": "There is an unsaved AI draft for this node.",
  "UI-003.reviewAiDraft": "Review AI draft",
  "UI-003.draftInThisWindow": "You have unsaved changes to this result.",
  "UI-003.continueEditing": "Continue editing",
  "UI-003.aiRunning": "AI running",
  "UI-003.objective": "Objective",
  "UI-003.noObjective": "No objective.",
  "UI-003.loadingNode": "Loading node…",
  "UI-003.result": "Result",
  "UI-003.noResult": "No result yet.",
  "UI-003.newSection": (time: string) => `New, ${time}`,
  "UI-003.newSectionSeen": "Seen",
  "UI-003.chat": "Chat",
  "UI-003.noMessages": "No messages yet.",
  "UI-003.senderYou": "You",
  "UI-003.senderAi": "AI",
  "UI-003.message": "Message",
  "UI-003.send": "Send",
  "UI-003.sendHint": "Enter sends, Shift+Enter adds a line, # refers to a node.",
  "UI-003.sendAgain": "Send again",
  "UI-003.referenceChanged": "changed since",
  "UI-003.referenceDeleted": "deleted",
  "UI-003.deletedReference": (number: string, title: string) => `Deleted, #${number} ${title}`,
  "UI-003.nodeOptions": "Nodes",
  "UI-003.noMatchingNode": "No matching node",
  "UI-003.referenceAdded": (name: string) => `Reference ${name} added`,
  "UI-003.referenceRemoved": (name: string) => `Reference ${name} removed`,
  "UI-003.referenceSelected": (name: string) => `Reference ${name} selected. Delete removes it.`,
  "UI-003.useInResult": "Use in result",
  "UI-003.appendAsSection": "Append as section",
  "UI-003.appendAsSectionDescription": "Opens the result editor with this answer added at the end",
  "UI-003.replaceResult": "Replace result",
  "UI-003.replaceResultDescription": "Opens the result editor with this answer; the saved result stays until you save",
  // "Use in result" not available (TechSpec 2.17 "Gesperrt"): short text beside the button and tooltip with the reason.
  "UI-003.useInResultSummaryRunning": "Summary running",
  "UI-003.useInResultSummaryRunningReason": "Not available: a summary is running for this node",
  "UI-003.useInResultOtherWindow": "Edited in another window",
  "UI-003.useInResultOtherWindowReason": "Not available: this result is being edited in another window",
  "UI-003.useInResultReadOnlyReason": "Not available: this project is read-only until you restart Ramifold",
  // A change of the result that the AI proposes (#547): heading per state, lines, actions and why they are not available.
  "UI-003.resultChange.open": "Proposed change to result",
  "UI-003.resultChange.outdated": "Proposed change to result",
  "UI-003.resultChange.applied": "Applied as concept",
  "UI-003.resultChange.discarded": "Discarded",
  "UI-003.resultChange.replaced": "Replaced by a newer change",
  "UI-003.resultChangeOutdated": "The result has changed since. Ask the AI again.",
  "UI-003.resultChangeCounts": (added: number, removed: number) =>
    `${added} ${added === 1 ? "line" : "lines"} added, ${removed} ${removed === 1 ? "line" : "lines"} removed`,
  "UI-003.showChanges": "Show changes",
  "UI-003.unchangedLines": (n: number) => `${n} unchanged ${n === 1 ? "line" : "lines"}`,
  "UI-003.line.added": "added",
  "UI-003.line.removed": "removed",
  "UI-003.discardChange": "Discard",
  "UI-003.applyChange": "Apply",
  "UI-003.applyServerDownReason": "Not available: Ramifold is no longer running",
  "UI-003.applyUnsavedChangesReason": "Not available: you have unsaved changes to this result",
  "UI-003.applyFixedPlanReason": "Not available: the saved result is a fixed plan",
  // Questions of the AI (#558, #559, #561): heading per state, options, the way through several questions and sending.
  "UI-003.questions.open": "Question",
  "UI-003.questionOf": (number: number, count: number) => `Question ${number} of ${count}`,
  "UI-003.questions.answered": "Questions answered",
  "UI-003.questions.closed": "Questions closed",
  "UI-003.recommended": "Recommended",
  "UI-003.ownAnswer": "Own answer",
  "UI-003.ownAnswerField": "Your own answer",
  "UI-003.previousQuestion": "Back",
  "UI-003.nextQuestion": "Next",
  "UI-003.skipQuestion": "Skip",
  "UI-003.skipped": "Skipped",
  "UI-003.answerNeeded": "Answer at least one question to send.",
  "UI-003.sendAnswers": "Send answers",
  "UI-003.questionClosesHint": "Sending a message below closes this question.",
  "UI-003.questionsCloseHint": "Sending a message below closes these questions.",
  "UI-003.showQuestions": "Show questions",
  "UI-003.questionsNoLongerOpen": "These questions are no longer open.",
  "UI-003.answersNotSent": "Your answers were not sent:",
  "UI-003.suggestSubItems": "Suggest sub-items",
  "UI-003.aiRequestRunning": (number: string | null, title: string) =>
    number === null ? `AI request running in ${title}` : `AI request running in ${number} ${title}`,
  "UI-003.stop": "Stop",
  "UI-003.summaryRunning": (number: string | null, title: string) =>
    `AI request running in ${number === null ? title : `${number} ${title}`}. A summary is being created. The saved result stays untouched until it arrives.`,
  "UI-003.showContext": "Show context",
  "UI-003.rename": "Rename",
  "UI-003.editObjective": "Edit objective",
  "UI-003.addChild": "Add child",
  "UI-003.nodeAdded": "Node added",
  "UI-003.moveUp": "Move up",
  "UI-003.moveDown": "Move down",
  "UI-003.movedToPosition": (position: number) => `Moved to position ${position}`,
  "UI-003.saved": "Saved",
  "UI-003.nodeDeleted": "Node deleted",
  "UI-003.editResult": "Edit result",
  "UI-003.openResultInLargeView": "Open result in large view",
  "UI-003.summarizeWithAi": "Summarize with AI",
  "UI-003.beingEditedInAnotherWindow": "being edited in another window",
  "UI-003.checkAgain": "Check again",
  "UI-003.backflow": (children: readonly { number: string; title: string }[]) => {
    const names = children.map((child) => `${child.number} ${child.title}`).join(", ");
    return children.length === 1
      ? `Child ${names} was fixed after this result was last saved.`
      : `Children ${names} were fixed after this result was last saved.`;
  },

  "UI-004.edit": "Edit",
  "UI-004.close": "Close",
  "UI-004.saved": (time: string) => `Saved ${time}`,
  "UI-004.aiDraft": "AI draft, not saved yet",
  "UI-004.unsavedChanges": "Unsaved changes",
  "UI-004.newResult": "New result, not saved yet",
  "UI-004.summaryRunning": (number: string | null, title: string) =>
    `AI request running in ${number === null ? title : `${number} ${title}`}. A summary is being created. The draft stays untouched until it arrives.`,
  "UI-004.startedFromMessage": (time: string) => `Started from the message of ${time}`,
  "UI-004.resultLabel": "Result (Markdown)",
  "UI-004.preview": "Preview",
  "UI-004.nothingToPreview": "Nothing to preview.",
  "UI-004.resultRequired": "The result cannot be empty.",
  "UI-004.discardDraft": "Discard draft",
  "UI-004.saveAsConcept": "Save as concept",
  "UI-004.saveAsFixedPlan": "Save as fixed plan",
  "UI-004.saving": "Saving…",
  "UI-004.savedAsConcept": "Saved as concept",
  "UI-004.savedAsFixedPlan": "Saved as fixed plan",
  "UI-004.discardTitle": "Discard the draft?",
  // Text of the mockup UI-004-discard-draft-confirm.png (decision on inbox #419); without number for the root node.
  "UI-004.discardText": (number: string | null, title: string) =>
    `The unsaved changes to the result of ${number === null ? title : `${number} ${title}`} are lost. The saved result stays as it is.`,
  "UI-004.keepEditing": "Keep editing",

  "UI-005.title": (number: string | null, title: string) => `Suggested sub-items for ${number === null ? title : `${number} ${title}`}`,
  "UI-005.count": (n: number) =>
    `${n} suggestions from the AI. Nothing is added to the plan until you add it. Suggestions you do not add stay open.`,
  "UI-005.suggestion": (n: number) => `Suggestion ${n}`,
  "UI-005.titleLabel": "Title (required)",
  "UI-005.objectiveLabel": "Objective",
  "UI-005.selectSuggestion": (n: number) => `Select suggestion ${n}`,
  "UI-005.possibleDuplicate": (number: string, title: string) => `Possible duplicate of ${number} ${title}`,
  "UI-005.selectAll": "Select all",
  "UI-005.selectedCount": (k: number, n: number) => `${k} of ${n} selected`,
  "UI-005.addSelected": (n: number) => `Add selected (${n})`,
  "UI-005.adding": "Adding…",
  "UI-005.fixTitles": "Fix the titles marked above to add the selection.",
  "UI-005.titleRequired": "A title is required.",
  "UI-005.titleTooLong": "The title can be at most 200 characters.",
  "UI-005.added": (n: number) => `Added ${n} sub-items`,
  "UI-005.noSuggestionsLeft": "No suggestions left",
  "UI-005.discard": "Discard",
  "UI-005.discardAll": "Discard all",
  "UI-005.discardAllTitle": "Discard all suggestions?",
  "UI-005.keep": "Keep",
  "UI-005.close": "Close",
  "UI-005.showSuggestions": (n: number) => `Show suggestions (${n})`,

  "UI-006.addChildTitle": (number: string | null, title: string) =>
    number === null ? `Add child to ${title}` : `Add child to ${number} ${title}`,
  "UI-006.renameTitle": (number: string | null, title: string) =>
    number === null ? `Rename ${title}` : `Rename ${number} ${title}`,
  "UI-006.editObjectiveTitle": (number: string | null, title: string) =>
    number === null ? `Edit objective of ${title}` : `Edit objective of ${number} ${title}`,
  "UI-006.titleLabel": "Title (required)",
  "UI-006.objectiveLabel": "Objective",
  "UI-006.cancel": "Cancel",
  "UI-006.addNode": "Add node",
  "UI-006.saveTitle": "Save title",
  "UI-006.saveObjective": "Save objective",
  "UI-006.saving": "Saving…",
  "UI-006.titleRequired": "A title is required.",
  "UI-006.titleTooLong": "The title can be at most 200 characters.",

  "UI-007.title": (number: string | null, title: string) => (number === null ? `Delete ${title}?` : `Delete ${number} ${title}?`),
  "UI-007.text": "This permanently deletes the following. There is no undo.",
  "UI-007.nodeCount": (n: number) => `${n} ${n === 1 ? "node" : "nodes"} (this node and all sub-nodes)`,
  "UI-007.chatCount": (n: number) => `${n} ${n === 1 ? "chat" : "chats"} with at least one message`,
  "UI-007.fixedPlanCount": (n: number) => `${n} ${n === 1 ? "fixed plan" : "fixed plans"}`,
  "UI-007.cancel": "Cancel",
  "UI-007.deletePermanently": "Delete permanently",
  "UI-007.deleting": "Deleting…",

  "UI-008.title": (number: string | null, title: string) => (number === null ? `Context for ${title}` : `Context for ${number} ${title}`),
  "UI-008.hint":
    "This is what Ramifold gives the AI for the next AI request of this node. Claude Code may add its own instructions, which are not shown here.",
  "UI-008.outline": "Plan outline",
  "UI-008.outlineSent": "Sent with the next AI request of this node.",
  "UI-008.outlineKnown": "Already known to the AI. Not sent again with the next request.",
  "UI-008.currentResult": "Result of this node",
  "UI-008.references": "Referenced nodes",
  "UI-008.context": "Context",
  "UI-008.loading": "Loading context…",
  "UI-008.error": "The context could not be loaded. Close this panel and try again.",
  "UI-008.close": "Close",

  "UI-009.title": "Your content is sent to the AI provider",
  "UI-009.intro":
    "Ramifold passes your objectives, results, chat messages, plan context and the project files the AI reads to Claude Code, which sends them to its AI provider (Anthropic). Ramifold itself sends nothing anywhere else and has no cloud.",
  "UI-009.details": "What exactly is sent",
  "UI-009.planContent": "Objectives, results and chat messages",
  "UI-009.context": "Context built from your plan",
  "UI-009.files": "Files from your project folder that the AI reads",
  "UI-009.sessionLogs": "Claude Code keeps session logs of your conversations in your home folder (~/.claude/) on this computer.",
  "UI-009.webSearch": "The AI can search the web and open web pages while it answers.",
  "UI-009.understand": "I understand and want to continue",
  "UI-009.cancel": "Cancel",
  "UI-009.continue": "Continue",
  "UI-009.saving": "Saving…",
  "UI-009.confirmed": "You confirmed this notice for this project folder.",
  "UI-009.close": "Close",

  "UI-010.title": "Replace the unsaved draft?",
  "UI-010.text": (number: string | null, title: string) =>
    `${number === null ? title : `${number} ${title}`} has an unsaved draft. If you summarize again, the new AI draft replaces it as soon as it arrives. Until then your draft stays untouched.`,
  "UI-010.keepDraft": "Keep my draft",
  "UI-010.summarizeAndReplace": "Summarize and replace",
  // Variant "Replace with the chat answer?" ("Use in result", TechSpec 2.17).
  "UI-010.adoptTitle": "Replace the unsaved changes?",
  "UI-010.adoptText": (number: string | null, title: string) =>
    `${number === null ? title : `${number} ${title}`} has unsaved changes or an unsaved AI draft. If you continue, the chat answer replaces them in the editor. Nothing is saved yet.`,
  "UI-010.adoptKeep": "Keep my changes",
  "UI-010.adoptReplace": "Replace with chat answer",

  "UI-011.title":(title: string) => `${title} cannot be opened`,
  "UI-011.titleUntitled": "This project cannot be opened",
  "UI-011.text": "Ramifold cannot read the data of this project. Ramifold did not change anything.",
  "UI-011.cause": "Cause",
  "UI-011.location": "Location",
  "UI-011.causeGitConflict": "Git conflict",
  "UI-011.causeDamaged": "Damaged data",
  "UI-011.causeNewerVersion": "Data from a newer Ramifold version",
  "UI-011.causeInconsistent": "Inconsistent data",
  "UI-011.instruction":
    "Resolve the problem in your project folder, restart Ramifold, and open the project again. Your other projects are not affected.",
  "UI-011.close": "Close",
} as const;
