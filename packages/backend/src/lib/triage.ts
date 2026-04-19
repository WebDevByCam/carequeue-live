/**
 * Deterministic triage scoring — pure rule-based, no AI dependency.
 *
 * Score range: 0–100 (higher = more urgent, seen first).
 *
 * Factors:
 *   1. Priority level (base)        → urgent 60, normal 30, low 10
 *   2. Age modifier                 → pediatric (<12) +15, elderly (>65) +10
 *   3. Keyword scan on complaint    → chest pain / breathing / bleeding +15
 *
 * Designed to be explainable in an interview:
 *   "We assign a base score from the stated priority, then bump it
 *    for vulnerable age groups and high-risk keywords. The GSI sorts
 *    by (100 - score) so DynamoDB returns the most urgent first."
 */

import type { Priority, TriageLevel } from "@carequeue/shared";

const BASE_SCORES: Record<Priority, number> = {
  urgent: 60,
  normal: 30,
  low: 10,
};

const HIGH_RISK_KEYWORDS = [
  "chest pain",
  "breathing",
  "shortness of breath",
  "bleeding",
  "unconscious",
  "seizure",
  "stroke",
  "anaphylaxis",
  "allergic reaction",
];

export function computeTriageScore(
  priority: Priority,
  age: number,
  chiefComplaint: string
): number {
  let score = BASE_SCORES[priority];

  // Age modifier
  if (age < 12) score += 15;
  else if (age > 65) score += 10;

  // Keyword modifier
  const complaintLower = chiefComplaint.toLowerCase();
  const hasHighRisk = HIGH_RISK_KEYWORDS.some((kw) => complaintLower.includes(kw));
  if (hasHighRisk) score += 15;

  // Clamp to 0–100
  return Math.min(100, Math.max(0, score));
}

/**
 * Derive a human-readable triage level from a numeric score.
 *   critical ≥ 70, urgent ≥ 45, standard ≥ 20, low < 20
 */
export function triageLevelFromScore(score: number): TriageLevel {
  if (score >= 70) return "critical";
  if (score >= 45) return "urgent";
  if (score >= 20) return "standard";
  return "low";
}

/**
 * Build the composite sort key for the GSI.
 * Format: zero-padded (100 - triageScore) + "#" + ISO timestamp
 *
 * Example: score 85 at 2026-04-18T10:30:00Z → "015#2026-04-18T10:30:00.000Z"
 *
 * DynamoDB sorts strings lexicographically ASC, so:
 *   - Lower prefix = higher urgency (seen first)
 *   - Same score → earlier timestamp wins (FIFO)
 */
export function buildTriageSort(triageScore: number, createdAt: string): string {
  const inverted = (100 - triageScore).toString().padStart(3, "0");
  return `${inverted}#${createdAt}`;
}
