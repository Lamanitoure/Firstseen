import { z } from "zod";
import {
  ClaimSchema,
  ContentSchema,
  CreatorSchema,
  LocalizedTextSchema,
  TrendSchema,
  type Claim,
  type Content,
  type Creator,
  type Trend,
} from "../schema/trend.schema";

export const TrendMetadataSchema = z.object({
  kind: z.string().min(1),
  names: LocalizedTextSchema,
  name_origin_locale: z.string().trim().min(1),
  aliases: z.array(z.string()),
  motifs: z.array(z.string()),
  summary: LocalizedTextSchema,
});

export type TrendMetadata = z.infer<typeof TrendMetadataSchema>;

export const ArchiveOperationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("create_trend"), trend: TrendSchema }),
  z.object({
    type: z.literal("update_metadata"),
    expected: TrendMetadataSchema,
    set: TrendMetadataSchema,
  }),
  z.object({ type: z.literal("add_creator"), creator: CreatorSchema }),
  z.object({
    type: z.literal("update_creator"),
    id: z.string().min(1),
    expected: CreatorSchema,
    set: CreatorSchema,
  }),
  z.object({ type: z.literal("remove_creator"), id: z.string().min(1), expected: CreatorSchema }),
  z.object({ type: z.literal("add_content"), content: ContentSchema }),
  z.object({
    type: z.literal("update_content"),
    id: z.string().min(1),
    expected: ContentSchema,
    set: ContentSchema,
  }),
  z.object({ type: z.literal("remove_content"), id: z.string().min(1), expected: ContentSchema }),
  z.object({ type: z.literal("add_claim"), claim: ClaimSchema }),
  z.object({
    type: z.literal("update_claim"),
    id: z.string().min(1),
    expected: ClaimSchema,
    set: ClaimSchema,
  }),
  z.object({ type: z.literal("remove_claim"), id: z.string().min(1), expected: ClaimSchema }),
]);

export type ArchiveOperation = z.infer<typeof ArchiveOperationSchema>;

function validateProposalComposition(
  proposal: { operations: ArchiveOperation[] },
  context: z.RefinementCtx
): void {
  const creation = proposal.operations.filter((operation) => operation.type === "create_trend");
  if (creation.length > 0 && (creation.length !== 1 || proposal.operations.length !== 1)) {
    context.addIssue({
      code: "custom",
      message: "A create_trend proposal cannot be mixed with other operations.",
    });
  }
}

export const ArchiveProposalCommandSchema = z
  .object({
    targetTrendId: z.string().min(1),
    operations: z.array(ArchiveOperationSchema).min(1),
  })
  .superRefine(validateProposalComposition);

export type ArchiveProposalCommand = z.infer<typeof ArchiveProposalCommandSchema>;

export const ArchiveProposalSchema = z
  .object({
    targetTrendId: z.string().min(1),
    baseTrendRevision: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
    operations: z.array(ArchiveOperationSchema).min(1),
  })
  .superRefine(validateProposalComposition);

export type ArchiveProposal = z.infer<typeof ArchiveProposalSchema>;

export class ProposalConflictError extends Error {}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function metadata(trend: Trend): TrendMetadata {
  return {
    kind: trend.kind,
    names: trend.names,
    name_origin_locale: trend.name_origin_locale,
    aliases: trend.aliases,
    motifs: trend.motifs,
    summary: trend.summary,
  };
}

function diffById<T extends { id: string }>(
  previous: T[],
  next: T[],
  kind: "creator" | "content" | "claim"
): ArchiveOperation[] {
  const previousById = new Map(previous.map((value) => [value.id, value]));
  const nextById = new Map(next.map((value) => [value.id, value]));
  const operations: ArchiveOperation[] = [];

  for (const value of next) {
    const before = previousById.get(value.id);
    if (!before) {
      operations.push(addOperation(kind, value as unknown as Creator | Content | Claim));
    }
    else if (!same(before, value)) {
      operations.push(
        updateOperation(
          kind,
          before as unknown as Creator | Content | Claim,
          value as unknown as Creator | Content | Claim
        )
      );
    }
  }
  for (const value of previous) {
    if (!nextById.has(value.id)) {
      operations.push(removeOperation(kind, value as unknown as Creator | Content | Claim));
    }
  }
  return operations;
}

function addOperation(
  kind: "creator" | "content" | "claim",
  value: Creator | Content | Claim
): ArchiveOperation {
  if (kind === "creator") return { type: "add_creator", creator: value as Creator };
  if (kind === "content") return { type: "add_content", content: value as Content };
  return { type: "add_claim", claim: value as Claim };
}

function updateOperation(
  kind: "creator" | "content" | "claim",
  expected: Creator | Content | Claim,
  set: Creator | Content | Claim
): ArchiveOperation {
  if (kind === "creator") return { type: "update_creator", id: expected.id, expected: expected as Creator, set: set as Creator };
  if (kind === "content") return { type: "update_content", id: expected.id, expected: expected as Content, set: set as Content };
  return { type: "update_claim", id: expected.id, expected: expected as Claim, set: set as Claim };
}

function removeOperation(
  kind: "creator" | "content" | "claim",
  expected: Creator | Content | Claim
): ArchiveOperation {
  if (kind === "creator") return { type: "remove_creator", id: expected.id, expected: expected as Creator };
  if (kind === "content") return { type: "remove_content", id: expected.id, expected: expected as Content };
  return { type: "remove_claim", id: expected.id, expected: expected as Claim };
}

/** Turns the editing form's complete view into a minimal, auditable change set. */
export function compileTrendProposal(existing: Trend | null, candidate: Trend): ArchiveOperation[] {
  if (!existing) return [{ type: "create_trend", trend: candidate }];
  const operations: ArchiveOperation[] = [];
  const beforeMetadata = metadata(existing);
  const afterMetadata = metadata(candidate);
  if (!same(beforeMetadata, afterMetadata)) {
    operations.push({
      type: "update_metadata",
      expected: beforeMetadata,
      set: afterMetadata,
    });
  }
  operations.push(
    ...diffById(existing.creators, candidate.creators, "creator"),
    ...diffById(existing.contents, candidate.contents, "content"),
    ...diffById(existing.claims, candidate.claims, "claim")
  );
  return operations;
}

function findExpected<T extends { id: string }>(items: T[], id: string, expected: T): number {
  const index = items.findIndex((item) => item.id === id);
  if (index < 0 || !same(items[index], expected)) {
    throw new ProposalConflictError(`The ${id} record changed after this proposal was created.`);
  }
  return index;
}

function addUnique<T extends { id: string }>(items: T[], value: T): void {
  if (items.some((item) => item.id === value.id)) {
    throw new ProposalConflictError(`The ${value.id} record already exists.`);
  }
  items.push(value);
}

/** Applies only the proposed operations to the latest record, never a snapshot. */
export function applyTrendProposal(
  current: Trend | null,
  operations: ArchiveOperation[]
): Trend {
  const create = operations.filter((operation) => operation.type === "create_trend");
  if (create.length > 0) {
    if (create.length !== 1 || operations.length !== 1 || current) {
      throw new ProposalConflictError("A new trend proposal is no longer applicable.");
    }
    return structuredClone(create[0].trend);
  }
  if (!current) throw new ProposalConflictError("The proposal target no longer exists.");

  const next = structuredClone(current);
  for (const operation of operations) {
    switch (operation.type) {
      case "update_metadata":
        if (!same(metadata(next), operation.expected)) {
          throw new ProposalConflictError("Trend metadata changed after this proposal was created.");
        }
        Object.assign(next, structuredClone(operation.set));
        break;
      case "add_creator": addUnique(next.creators, structuredClone(operation.creator)); break;
      case "update_creator": {
        const index = findExpected(next.creators, operation.id, operation.expected);
        next.creators[index] = structuredClone(operation.set);
        break;
      }
      case "remove_creator": next.creators.splice(findExpected(next.creators, operation.id, operation.expected), 1); break;
      case "add_content": addUnique(next.contents, structuredClone(operation.content)); break;
      case "update_content": {
        const index = findExpected(next.contents, operation.id, operation.expected);
        next.contents[index] = structuredClone(operation.set);
        break;
      }
      case "remove_content": next.contents.splice(findExpected(next.contents, operation.id, operation.expected), 1); break;
      case "add_claim": addUnique(next.claims, structuredClone(operation.claim)); break;
      case "update_claim": {
        const index = findExpected(next.claims, operation.id, operation.expected);
        next.claims[index] = structuredClone(operation.set);
        break;
      }
      case "remove_claim": next.claims.splice(findExpected(next.claims, operation.id, operation.expected), 1); break;
      case "create_trend": throw new ProposalConflictError("Invalid mixed proposal.");
    }
  }
  return next;
}
