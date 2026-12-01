import type { ValidationIssue } from "../core/validator";

export class SubmissionServiceError extends Error {
  readonly statusCode: number;
  readonly issues?: ValidationIssue[];

  constructor(message: string, statusCode: number, issues?: ValidationIssue[]) {
    super(message);
    this.statusCode = statusCode;
    this.issues = issues;
  }
}
