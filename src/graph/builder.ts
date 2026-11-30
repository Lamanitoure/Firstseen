import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { pickLocalizedText, pickOriginalText } from "../core/iso";
import { getCertaintyRankMap } from "../core/reference";
import { executeStatements, type CypherStatement, type RelateDb } from "./relate";

export function buildSeedStatements(
  trends: Trend[],
  config: AppConfig
): CypherStatement[] {
  const statements: CypherStatement[] = [];
  const defaultLocale = config.default_locale;
  const certaintyRanks = getCertaintyRankMap(config);

  const createdPlatforms = new Set<string>();
  const createdCountries = new Set<string>();
  const createdMotifs = new Set<string>();
  const createdCreators = new Set<string>();
  const createdAccounts = new Set<string>();
  const createdAccountLinks = new Set<string>();

  for (const platform of config.platforms) {
    if (!createdPlatforms.has(platform.id)) {
      createdPlatforms.add(platform.id);
      statements.push({
        query: "CREATE (:Platform {id: $id, name: $name})",
        params: { id: platform.id, name: platform.name },
      });
    }
  }

  for (const trend of trends) {
    const trendName = pickOriginalText(trend.names, trend.name_origin_locale);
    statements.push({
      query: "CREATE (:Trend {id: $id, kind: $kind, name_original: $name_original})",
      params: {
        id: trend.id,
        kind: trend.kind,
        name_original: trendName,
      },
    });

    for (const motif of trend.motifs) {
      if (!createdMotifs.has(motif)) {
        createdMotifs.add(motif);
        statements.push({
          query: "CREATE (:Motif {id: $id})",
          params: { id: motif },
        });
      }
      statements.push({
        query:
          "MATCH (t:Trend {id: $trend_id}), (m:Motif {id: $motif_id}) CREATE (t)-[:USES_MOTIF]->(m)",
        params: { trend_id: trend.id, motif_id: motif },
      });
    }

    const creatorUidByLocalId = new Map<string, string>();
    for (const creator of trend.creators) {
      const uid = creator.ref ? `ref:${creator.ref}` : `local:${trend.id}:${creator.id}`;
      creatorUidByLocalId.set(creator.id, uid);
      if (!createdCreators.has(uid)) {
        createdCreators.add(uid);
        statements.push({
          query:
            "CREATE (:Creator {uid: $uid, id: $id, display: $display, global_ref: $global_ref})",
          params: {
            uid,
            id: creator.id,
            display: creator.display,
            global_ref: creator.ref ?? "",
          },
        });
      }
    }

    for (const content of trend.contents) {
      const contentUid = `${trend.id}:${content.id}`;
      const titleDefault = pickLocalizedText(content.title, defaultLocale, defaultLocale);
      const rank = certaintyRanks.get(content.certainty) ?? 1;

      statements.push({
        query:
          "CREATE (:Content {uid: $uid, id: $id, title_default: $title_default, published: $published, date_precision: $date_precision, certainty: $certainty, certainty_rank: $certainty_rank, availability: $availability, url: $url, archive_url: $archive_url})",
        params: {
          uid: contentUid,
          id: content.id,
          title_default: titleDefault,
          published: content.published,
          date_precision: content.date_precision,
          certainty: content.certainty,
          certainty_rank: rank,
          availability: content.availability,
          url: content.url,
          archive_url: content.archive_url ?? "",
        },
      });

      statements.push({
        query:
          "MATCH (c:Content {uid: $uid}), (t:Trend {id: $trend_id}) CREATE (c)-[:PART_OF]->(t)",
        params: { uid: contentUid, trend_id: trend.id },
      });

      if (!createdPlatforms.has(content.platform)) {
        createdPlatforms.add(content.platform);
        statements.push({
          query: "CREATE (:Platform {id: $id, name: $name})",
          params: { id: content.platform, name: content.platform },
        });
      }
      statements.push({
        query:
          "MATCH (c:Content {uid: $uid}), (p:Platform {id: $platform}) CREATE (c)-[:POSTED_ON]->(p)",
        params: { uid: contentUid, platform: content.platform },
      });

      const accountUid = `${content.platform}:${content.account.toLowerCase()}`;
      if (!createdAccounts.has(accountUid)) {
        createdAccounts.add(accountUid);
        statements.push({
          query:
            "CREATE (:Account {uid: $uid, platform: $platform, handle: $handle})",
          params: {
            uid: accountUid,
            platform: content.platform,
            handle: content.account,
          },
        });
      }

      statements.push({
        query:
          "MATCH (c:Content {uid: $uid}), (a:Account {uid: $account_uid}) CREATE (c)-[:POSTED_BY]->(a)",
        params: { uid: contentUid, account_uid: accountUid },
      });

      const creatorUid = creatorUidByLocalId.get(content.creator);
      if (creatorUid) {
        const linkKey = `${accountUid}->${creatorUid}`;
        if (!createdAccountLinks.has(linkKey)) {
          createdAccountLinks.add(linkKey);
          const creatorObj = trend.creators.find((cr) => cr.id === content.creator);
          statements.push({
            query:
              "MATCH (a:Account {uid: $account_uid}), (cr:Creator {uid: $creator_uid}) CREATE (a)-[:BELONGS_TO {identity_source: $identity_source}]->(cr)",
            params: {
              account_uid: accountUid,
              creator_uid: creatorUid,
              identity_source: creatorObj?.identity_source ?? "",
            },
          });
        }
      }

      if (content.country) {
        const code = content.country.toUpperCase();
        if (!createdCountries.has(code)) {
          createdCountries.add(code);
          statements.push({
            query: "CREATE (:Country {code: $code})",
            params: { code },
          });
        }
        statements.push({
          query:
            "MATCH (c:Content {uid: $uid}), (co:Country {code: $code}) CREATE (c)-[:DOCUMENTED_IN {meaning: $meaning}]->(co)",
          params: {
            uid: contentUid,
            code,
            meaning: content.country_meaning ?? "documented_in",
          },
        });
      }
    }

    for (const content of trend.contents) {
      const childUid = `${trend.id}:${content.id}`;
      for (const edge of content.derives_from) {
        const parentUid = `${trend.id}:${edge.id}`;
        statements.push({
          query:
            "MATCH (child:Content {uid: $child_uid}), (parent:Content {uid: $parent_uid}) CREATE (child)-[:DERIVES_FROM {type: $type}]->(parent)",
          params: {
            child_uid: childUid,
            parent_uid: parentUid,
            type: edge.type,
          },
        });
      }
    }

    for (const claim of trend.claims) {
      const claimUid = `${trend.id}:${claim.id}`;
      const textDefault = pickLocalizedText(claim.text, defaultLocale, defaultLocale);
      statements.push({
        query:
          "CREATE (:Claim {uid: $uid, id: $id, certainty: $certainty, text_default: $text_default})",
        params: {
          uid: claimUid,
          id: claim.id,
          certainty: claim.certainty,
          text_default: textDefault,
        },
      });

      statements.push({
        query:
          "MATCH (k:Claim {uid: $uid}), (t:Trend {id: $trend_id}) CREATE (k)-[:ABOUT]->(t)",
        params: { uid: claimUid, trend_id: trend.id },
      });

      const creatorUid = creatorUidByLocalId.get(claim.by);
      if (creatorUid) {
        statements.push({
          query:
            "MATCH (k:Claim {uid: $uid}), (cr:Creator {uid: $creator_uid}) CREATE (k)-[:MADE_BY {local_id: $local_id}]->(cr)",
          params: {
            uid: claimUid,
            creator_uid: creatorUid,
            local_id: claim.by,
          },
        });
      }

      for (const contraId of claim.contradicted_by) {
        const contraUid = `${trend.id}:${contraId}`;
        statements.push({
          query:
            "MATCH (k:Claim {uid: $uid}), (c:Content {uid: $contra_uid}) CREATE (k)-[:CONTRADICTED_BY]->(c)",
          params: { uid: claimUid, contra_uid: contraUid },
        });
      }
    }
  }

  return statements;
}

export function populateRelateDb(
  db: RelateDb,
  trends: Trend[],
  config: AppConfig
): void {
  const statements = buildSeedStatements(trends, config);
  executeStatements(db, statements);
}

function formatCypherLiteral(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(String(value));
}

/**
 * Render a deterministic, parameter-free openCypher seed script suitable for
 * inspecting the full First Seen graph or recreating graph/firstseen.rl via Relate CLI.
 */
export function buildDeterministicCypherScript(
  trends: Trend[],
  config: AppConfig
): string {
  const statements = buildSeedStatements(trends, config);
  const lines: string[] = [
    "// First Seen — Deterministic Relate openCypher Graph Seed",
    `// Schema version: ${config.schema_version} | Trends: ${trends.length}`,
    "",
  ];

  for (const stmt of statements) {
    let rendered = stmt.query;
    if (stmt.params) {
      const entries = Object.entries(stmt.params).sort(
        (a, b) => b[0].length - a[0].length
      );
      for (const [key, val] of entries) {
        rendered = rendered.replaceAll(`$${key}`, formatCypherLiteral(val));
      }
    }
    lines.push(`${rendered};`);
  }

  return `${lines.join("\n")}\n`;
}
