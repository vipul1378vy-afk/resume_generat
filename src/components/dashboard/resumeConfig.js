export const templateOptions = [
  { id: "classic", name: "Classic" },
  { id: "editorial", name: "Editorial" },
  { id: "split", name: "Split" },
  { id: "green-sidebar", name: "Green" },
  { id: "timeline", name: "Timeline" },
  { id: "simple-serif", name: "Serif" },
  { id: "compact", name: "Compact" },
];

export const templateName = (id) => ({
  modern: "Modern",
  minimal: "Minimal",
  executive: "Executive",
  ...Object.fromEntries(templateOptions.map(({ id: templateId, name }) => [templateId, name])),
})[id] || "Classic";
