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

  "ModalDialog.close": "Close",

  "ToastRegion.close": "Close",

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
