/**
 * Field-length limits. Mirrors backend/app/schemas.py — keep them in sync.
 * The backend enforces them too (422); these give instant feedback in forms.
 */
export const limits = {
  nameMax: 120,
  subjectMax: 200,
  textMax: 20_000,
  titleMax: 200,
};
