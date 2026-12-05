export function cleanResumeText(value) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/\*{1,3}|_{1,3}|`/g, "")
    .replace(/^\s*(?:(?:professional|career)\s+)?(?:summary|experience|skills|key skills)\s*[:.]\s*/gim, "")
    .replace(/^\s*(?:(?:professional|career)\s+)?(?:summary|experience|skills|key skills)\s*$/gim, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function cleanResumeLines(value) {
  return cleanResumeText(value)
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-•+]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

export function conciseResumeSummary(value, maxWords = 50) {
  const text = cleanResumeText(value).replace(/\s+/g, " ");
  const words = text.split(" ").filter(Boolean);
  if (words.length <= maxWords) return text;
  return `${words.slice(0, maxWords).join(" ").replace(/[,:;-]+$/, "")}...`;
}
