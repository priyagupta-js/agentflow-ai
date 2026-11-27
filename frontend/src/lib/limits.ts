/**
 * Field-length contracts. Mirrors backend/app/models/limits.py — keep in sync.
 * (The OpenAPI schema enforces them server-side; these give instant form feedback.)
 */
export const limits = {
  subjectMax: 200,
  bodyMax: 20_000,
  nameMax: 120,
  reviewNoteMax: 2_000,
  kbTitleMax: 200,
  kbContentMax: 50_000,
  kbTagMax: 50,
  kbTagsMaxCount: 20,
  searchQueryMax: 500,
} as const;
