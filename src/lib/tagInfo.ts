const MONTHS: Record<string, string> = {
  Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June",
  Jul: "July", Aug: "August", Sep: "September", Oct: "October", Nov: "November", Dec: "December",
};

const FIXED: Record<string, string> = {
  "Open now": "The Summer 2027 (April start) international application window is open today for at least one listed programme — see the summer deadline column for the closing date.",
  "Closed now": "The Summer 2027 international application window has already closed; the next chance is the Winter 2027/28 intake (dates in the row details).",
  "Dates unverified": "The official admission pages could not be read or have not published the 2027 window yet — check the university site before relying on this row.",
  "Tuition-free": "No tuition for non-EU students. A semester contribution (about €150–500) and living costs still apply.",
  "Tuition fee": "Non-EU tuition is charged per semester — a full funding plan is needed under Tanima’s tuition-free preference.",
  "Tuition unclear": "Official pages do not clearly state whether non-EU tuition applies to this programme.",
  "Summer ’27": "A summer-semester 2027 (April start) intake exists for Bangladeshi applicants — open or already closed; see the summer deadline column.",
  "Winter ’27": "A winter-semester 2027/28 (October start) intake exists for Bangladeshi applicants — the winter deadline is in the row details.",
  "uni-assist": "The application goes through uni-assist: either the full application, or a VPD pre-check certificate that is then uploaded to the university’s own portal. uni-assist charges €75 for the first application.",
};

/** Plain-language meaning of a university tag chip, or null for an unknown tag. */
export function describeTag(tag: string): string | null {
  const opens = /^Opens (\w{3}) ’(\d{2})$/.exec(tag);
  if (opens && MONTHS[opens[1]]) {
    return `The Summer 2027 international application window is not open yet; it opens in ${MONTHS[opens[1]]} 20${opens[2]}.`;
  }
  return FIXED[tag] ?? null;
}
