export const categories = [
  "Actions", "Forms", "Navigation", "Overlays", "Feedback",
  "Data display", "Layout", "Marketing", "Motion", "Other",
];

const definitions = [
  ["Actions", "button", "Button", "action trigger call to action cta"],
  ["Actions", "toggle", "Toggle", "pressed button toggle button segment"],
  ["Actions", "toggle-group", "Toggle group", "segmented control segment radio toolbar"],
  ["Actions", "copy-button", "Copy button", "clipboard copy"],
  ["Forms", "input", "Text input", "textbox text field entry form"],
  ["Forms", "textarea", "Textarea", "multiline long text comment entry"],
  ["Forms", "select", "Select", "dropdown picker choose option listbox"],
  ["Forms", "combobox", "Combobox", "autocomplete searchable select typeahead search suggestions"],
  ["Forms", "checkbox", "Checkbox", "checkmark tick multiple options"],
  ["Forms", "switch", "Switch", "on off setting toggle boolean"],
  ["Forms", "radio-group", "Radio group", "single choice exclusive option radio"],
  ["Forms", "slider", "Slider", "range scrubber value threshold adjust"],
  ["Forms", "date-picker", "Date picker", "choose day schedule booking calendar date range"],
  ["Forms", "calendar", "Calendar", "dates scheduling month day date picker"],
  ["Forms", "time-picker", "Time picker", "hour minute schedule time"],
  ["Forms", "input-otp", "OTP input", "verification one time password 2fa pin code"],
  ["Forms", "file-upload", "File upload", "dropzone drag files attachments picker browse"],
  ["Forms", "color-picker", "Color picker", "colour palette swatch hue hex"],
  ["Forms", "number-input", "Number input", "numeric stepper quantity increment decrement spinbutton"],
  ["Forms", "form", "Form", "validation field label error submission"],
  ["Navigation", "tabs", "Tabs", "tabbed panel sections views segmented navigation"],
  ["Navigation", "breadcrumb", "Breadcrumb", "hierarchy ancestry path trail location parent pages"],
  ["Navigation", "pagination", "Pagination", "page numbers results next previous"],
  ["Navigation", "sidebar", "Sidebar", "aside sidenav shell dashboard side navigation"],
  ["Navigation", "navigation-menu", "Navigation menu", "navbar appbar menu header site links"],
  ["Navigation", "stepper", "Stepper", "wizard onboarding progress stages multi step"],
  ["Navigation", "command", "Command palette", "keyboard shortcuts quick launcher cmd k omnibox spotlight"],
  ["Navigation", "link", "Link", "anchor hyperlink navigation"],
  ["Overlays", "dialog", "Dialog", "modal popup focus trap confirmation overlay window"],
  ["Overlays", "alert-dialog", "Alert dialog", "confirm destructive delete modal warning confirmation"],
  ["Overlays", "drawer", "Drawer", "slideover slide out panel bottom sheet offcanvas"],
  ["Overlays", "dropdown-menu", "Dropdown menu", "contextual actions menu dropdown"],
  ["Overlays", "context-menu", "Context menu", "right click menu contextual actions"],
  ["Overlays", "popover", "Popover", "floating anchored panel flyout popup"],
  ["Overlays", "tooltip", "Tooltip", "hover hint tip explanation help label"],
  ["Overlays", "hover-card", "Hover card", "hover preview information card"],
  ["Feedback", "alert", "Alert", "banner status warning notice error inline message"],
  ["Feedback", "toast", "Toast", "snackbar notifications brief status success transient"],
  ["Feedback", "progress", "Progress", "meter completion progressbar loading indicator"],
  ["Feedback", "skeleton", "Skeleton", "placeholder shimmer loading layout"],
  ["Feedback", "spinner", "Spinner", "loader busy loading wheel activity indicator"],
  ["Feedback", "empty", "Empty state", "no results blank missing onboarding placeholder"],
  ["Data display", "table", "Table", "rows columns grid tabular data"],
  ["Data display", "data-table", "Data table", "sortable filterable paginated grid rows columns"],
  ["Data display", "chart", "Chart", "graph dashboard metrics analytics visualization bar line pie"],
  ["Data display", "avatar", "Avatar", "profile image person user photo initials"],
  ["Data display", "badge", "Badge", "chip tag pill label status count"],
  ["Data display", "card", "Card", "surface tile content panel summary"],
  ["Data display", "timeline", "Timeline", "chronology activity history events"],
  ["Data display", "tree-view", "Tree view", "hierarchical folders file explorer nested expandable"],
  ["Layout", "accordion", "Accordion", "expand collapse collapsible disclosure sections faq"],
  ["Layout", "collapsible", "Collapsible", "disclosure expandable hide show content"],
  ["Layout", "carousel", "Carousel", "slider slideshow gallery swipe images slides"],
  ["Layout", "separator", "Separator", "divider horizontal rule split border"],
  ["Layout", "scroll-area", "Scroll area", "scrollbar overflow scrollable container"],
  ["Layout", "resizable", "Resizable", "split pane resize panels divider drag"],
  ["Layout", "aspect-ratio", "Aspect ratio", "ratio responsive media size"],
  ["Marketing", "hero", "Hero", "landing page headline above fold banner marketing"],
  ["Marketing", "pricing", "Pricing", "subscription plans comparison billing tiers"],
  ["Marketing", "testimonials", "Testimonials", "reviews social proof quotes customer feedback"],
  ["Marketing", "footer", "Footer", "bottom site navigation copyright sitemap"],
];

const aliases = {
  "text-field": "input", "text-input": "input", "text-area": "textarea",
  "native-select": "select", "autocomplete": "combobox", "auto-complete": "combobox",
  "range-slider": "slider", "checkbox-group": "checkbox", "radio": "radio-group", "radio-button": "radio-group",
  "segmented-control": "toggle-group", "modal": "dialog", "sheet": "drawer", "offcanvas": "drawer",
  "dropdown": "dropdown-menu", "menu": "dropdown-menu", "snackbar": "toast", "sonner": "toast",
  "notification": "toast", "notifications": "toast", "loader": "spinner", "loading": "spinner",
  "loading-indicator": "spinner", "divider": "separator", "command-palette": "command",
  "breadcrumbs": "breadcrumb", "tab": "tabs", "nav-bar": "navigation-menu", "navbar": "navigation-menu",
  "app-bar": "navigation-menu", "pin-input": "input-otp", "otp-input": "input-otp",
  "chip": "badge", "tag": "badge", "progress-bar": "progress", "linear-progress": "progress",
  "dropzone": "file-upload", "file-input": "file-upload", "drop-zone": "file-upload",
  "empty-state": "empty", "tree": "tree-view", "data-grid": "data-table", "scrollarea": "scroll-area",
  "hovercard": "hover-card", "number-field": "number-input", "splitter": "resizable",
};

export const slug = value => String(value ?? "").normalize("NFKD").replace(/([a-z\d])([A-Z])/g, "$1-$2")
  .toLowerCase().replace(/[^a-z\d]+/g, "-").replace(/^-|-$/g, "");

const concepts = new Map(definitions.map(([category, family, title, description]) => [family, { category, family, title, terms: description }]));

export function classify(name, { fallback = "Other", kind } = {}) {
  const id = slug(name);
  const known = Object.hasOwn(aliases, id) ? aliases[id] : id;
  const exact = concepts.get(known);
  if (exact) return exact;
  const inferred = definitions.find(([, key]) => key.length >= 4 && new RegExp(`(?:^|-)${key}(?:-|$)`).test(id));
  const marketing = /^(hero|pricing|footer|testimonials|features|landing)(-|$)/.test(id);
  const category = marketing ? "Marketing" : fallback !== "Other" ? fallback : inferred?.[0] ?? (kind === "block" ? "Layout" : "Other");
  return { category, family: id, title: id.split("-").map(part => part[0]?.toUpperCase() + part.slice(1)).join(" "), terms: inferred?.[3] ?? "" };
}
