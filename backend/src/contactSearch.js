/** Shared contact matching for admin customer / deal search. */

export function phoneDigitsOnly(query) {
  return String(query ?? "").replace(/\D/g, "");
}

/**
 * SQL WHERE fragment + params for matching a contact row.
 * Avoids `LIKE '%%'` when the query has no digits (that matched every phone).
 */
export function buildContactSearchSql({
  query,
  nameColumn,
  emailColumn,
  phoneColumn,
  extraClauses = [],
  paramStart = 1,
}) {
  const q = String(query ?? "").trim();
  const pattern = `%${q}%`;
  const phoneDigits = phoneDigitsOnly(q);

  const clauses = [
    `${nameColumn} ILIKE $${paramStart}`,
    `${emailColumn} ILIKE $${paramStart}`,
    `${phoneColumn} ILIKE $${paramStart}`,
    ...extraClauses,
  ];

  const params = [pattern];
  let next = paramStart + 1;

  if (phoneDigits.length >= 3) {
    clauses.push(
      `regexp_replace(COALESCE(${phoneColumn}, ''), '\\D', '', 'g') LIKE $${next}`,
    );
    params.push(`%${phoneDigits}%`);
    next += 1;
  }

  return {
    whereSql: clauses.join(" OR "),
    params,
    nextParam: next,
  };
}

export function contactBlobMatches(query, fields) {
  const q = String(query ?? "").trim();
  if (!q || q.length < 2) return false;
  const hay = q.toLowerCase();
  const phoneDigits = phoneDigitsOnly(q);
  const blob = fields
    .map((f) => String(f ?? ""))
    .join(" ")
    .toLowerCase();
  if (blob.includes(hay)) return true;
  if (phoneDigits.length >= 3) {
    for (const f of fields) {
      const phone = String(f ?? "").replace(/\D/g, "");
      if (phone.length >= 3 && phone.includes(phoneDigits)) return true;
    }
  }
  return false;
}
