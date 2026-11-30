// All texts of the web-ui (REQ-068). Keys are MSG/TERM ids or `screen.element`; wording only from the UI/UX Design
// (docs/ux/screens/*/screen.md, docs/ux/DESIGN.md, docs/ux/uiux-design.md). English also on German systems.

export const messages = {
  "AppHeader.brand": "Ramifold",
  "AppHeader.projectFolder": (displayPath: string) => `Project folder: ${displayPath}`,
  "AppHeader.dataNotice": "Data notice",
  "AppHeader.simulatedAi": "Simulated AI",
  "AppHeader.simulatedAiTooltip": "AI answers are simulated and do not come from a real AI.",
  "AppHeader.breadcrumb": "Breadcrumb",
  "AppHeader.projects": "Projects",

  // MSG-001, variants after the start (finding of `connected`); the variants on request follow with task #98.
  "MSG-001.startNotFound":
    "Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.",
  "MSG-001.tooOld":
    'Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.',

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
  // Accessible names of the tree row arrow; set explicitly, React Aria would localize them by the browser language.
  "UI-003.expand": "Expand",
  "UI-003.collapse": "Collapse",
  "UI-003.draft": "Draft",
  "UI-003.aiRunning": "AI running",
  "UI-003.objective": "Objective",
  "UI-003.noObjective": "No objective.",
  "UI-003.loadingNode": "Loading node…",
  "UI-003.result": "Result",
  "UI-003.noResult": "No result yet.",
  "UI-003.chat": "Chat",
  "UI-003.noMessages": "No messages yet.",
  "UI-003.senderYou": "You",
  "UI-003.senderAi": "AI",
  "UI-003.rename": "Rename",
  "UI-003.editObjective": "Edit objective",
  "UI-003.addChild": "Add child",
  "UI-003.nodeAdded": "Node added",
  "UI-003.moveUp": "Move up",
  "UI-003.moveDown": "Move down",
  "UI-003.movedToPosition": (position: number) => `Moved to position ${position}`,
  "UI-003.saved": "Saved",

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

  "UI-011.title": (title: string) => `${title} cannot be opened`,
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
