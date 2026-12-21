// Shared rules for student homework uploads.
export const HOMEWORK_BUCKET = "homework";
export const HOMEWORK_MAX_BYTES = 10 * 1024 * 1024; // matches the bucket's limit
export const HOMEWORK_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp", "application/pdf"];

export const HOMEWORK_TOPICS = {
  "Pre-Algebra": ["Integers", "Fractions & Decimals", "Ratios & Proportions", "Order of Operations", "Expressions & Equations", "Coordinate Plane"],
  "Algebra 1": ["Linear Equations", "Inequalities", "Slope & Graphing", "Systems of Equations", "Functions", "Polynomials & Factoring", "Quadratics"],
} as const;

/** A storage-safe file name: letters, digits, dot, dash, underscore. */
export function safeFileName(name: string): string {
  const cleaned = name.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").replace(/^[._]+/, "");
  return (cleaned || "homework").slice(-80);
}
