/**
 * Canonical illustrative photograph paths for Northridge demo projects.
 * Stored under /public/images/demo-projects/ and labeled as demonstration imagery.
 */

export const DEMO_PROJECT_IMAGE_BY_NAME: Record<string, string> = {
  "mountain view va outpatient clinic expansion":
    "/images/demo-projects/mountain-view-va-clinic.jpg",
  "front range community college stem building":
    "/images/demo-projects/front-range-stem-building.jpg",
  "city of boulder civic campus renovation":
    "/images/demo-projects/boulder-civic-campus.jpg",
  "usace district hq renovation":
    "/images/demo-projects/usace-district-hq.jpg",
  "regional airport terminal concourse b":
    "/images/demo-projects/airport-concourse.jpg",
  "federal courthouse annex programming":
    "/images/demo-projects/federal-courthouse.jpg",
  "nist laboratory wing modernization":
    "/images/demo-projects/nist-lab-wing.jpg",
  "fort carson barracks complex design":
    "/images/demo-projects/fort-carson-barracks.jpg",
  "nas jacksonville utilities design":
    "/images/demo-projects/nas-jacksonville-utilities.jpg",
  "regional history museum expansion":
    "/images/demo-projects/regional-history-museum.jpg",
};

/** Resolve a photographic cover URL — never fall back to identical SVG placeholders. */
export function resolveDemoProjectCoverUrl(
  name: string,
  coverImageUrl: string | null | undefined,
): string | null {
  const key = name.trim().toLowerCase();
  const mapped = DEMO_PROJECT_IMAGE_BY_NAME[key];
  if (mapped) return mapped;

  for (const [needle, path] of Object.entries(DEMO_PROJECT_IMAGE_BY_NAME)) {
    if (key.includes(needle.slice(0, 28))) return path;
  }

  if (coverImageUrl && /\.(jpe?g|png|webp)$/i.test(coverImageUrl)) {
    return coverImageUrl;
  }

  // Reject SVG / icon placeholders so the UI cannot silently re-show them.
  return null;
}
