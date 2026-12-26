import { APICallError, asSchema, jsonSchema } from "ai"
import type { z } from "zod"

/**
 * Tallaby's answer schemas are full of nullable fields (the autofill has 17,
 * the website editor 27). Claude Haiku's strict JSON mode refuses a schema with
 * more than 16 of them, so for Haiku the ones past the limit are sent as
 * optional fields instead, and a field it leaves out is read as null.
 *
 * A schema can still be too big for that mode (the autofill is). Then it is
 * sent as a tool call instead, which Haiku mostly follows but isn't held to:
 * `haikuSchema` repairs the slips it makes there (measured live 2026-12-26).
 */

/** platform.claude.com › structured outputs › models up to 5.5. */
export const MAX_NULLABLE_FIELDS = 16

type JsonObject = Record<string, unknown>
const isObject = (value: unknown): value is JsonObject => typeof value === "object" && value !== null && !Array.isArray(value)

/** The schema without its null, or null when it isn't "something or null". */
function withoutNull(field: JsonObject): JsonObject | null {
  const { anyOf, type, ...rest } = field
  if (Array.isArray(anyOf)) {
    const others = anyOf.filter((option) => !(isObject(option) && option.type === "null"))
    if (others.length !== 1 || others.length === anyOf.length || !isObject(others[0])) return null
    return { ...others[0], ...rest }
  }
  if (Array.isArray(type) && type.length === 2 && type.includes("null")) return { ...rest, type: type.find((name) => name !== "null") }
  return null
}

/** Calls `visit` on every object schema inside `node`, itself included. */
function eachObject(node: unknown, visit: (properties: JsonObject, schema: JsonObject) => void): void {
  if (Array.isArray(node)) return node.forEach((item) => eachObject(item, visit))
  if (!isObject(node)) return
  if (isObject(node.properties)) visit(node.properties, node)
  Object.values(node).forEach((value) => eachObject(value, visit))
}

const requiredOf = (schema: JsonObject) => (Array.isArray(schema.required) ? (schema.required as string[]) : [])

/** Keeps the first 16 nullable fields; the others, and any that is optional already, become plain optional ones. */
export function limitNullable(input: JsonObject): JsonObject {
  const root = structuredClone(input)
  let nullable = 0
  eachObject(root, (properties, schema) => {
    for (const [name, field] of Object.entries(properties)) {
      const plain = isObject(field) ? withoutNull(field) : null
      if (!plain) continue
      const required = requiredOf(schema)
      if (required.includes(name) && ++nullable <= MAX_NULLABLE_FIELDS) continue
      if (typeof plain.description === "string") plain.description = plain.description.replace(/\bnull\b/gi, "left out")
      properties[name] = plain
      schema.required = required.filter((key) => key !== name)
    }
  })
  return root
}

/** A repaired string can hold another slip, so a few rounds; each must change something. */
const MAX_REPAIR_ROUNDS = 4

/** Fixes one issue in place: a field left out becomes null, and a value sent as a JSON string is read. True when it changed something. */
function repairIssue(root: unknown, issue: z.core.$ZodIssue): boolean {
  const key = issue.path.at(-1) as string | number | undefined
  if (key === undefined || key === "__proto__") return false
  let parent = root
  for (const step of issue.path.slice(0, -1)) {
    if (typeof parent !== "object" || parent === null) return false
    parent = (parent as JsonObject)[step as string]
  }
  if (typeof parent !== "object" || parent === null) return false
  const holder = parent as JsonObject
  const value = holder[key]
  if (value === undefined) {
    holder[key] = null
    return true
  }
  if (typeof value !== "string" || issue.code !== "invalid_type" || issue.expected === "string") return false
  try {
    const parsed: unknown = JSON.parse(value)
    if (typeof parsed === "string") return false
    holder[key] = parsed
    return true
  } catch {
    return false
  }
}

/** `schema` in the shape Claude Haiku accepts. Zod still decides what is a valid answer. */
export function haikuSchema<TSchema extends z.ZodType>(schema: TSchema, mode: "strict" | "loose") {
  const original = async () => (await asSchema(schema).jsonSchema) as JsonObject
  return jsonSchema<z.infer<TSchema>>(mode === "strict" ? async () => limitNullable(await original()) : original, {
    validate: (input) => {
      const value: unknown = structuredClone(input)
      let result = schema.safeParse(value)
      for (let round = 0; !result.success && round < MAX_REPAIR_ROUNDS; round++) {
        const changed = result.error.issues.map((issue) => repairIssue(value, issue)).some(Boolean)
        if (!changed) break
        result = schema.safeParse(value)
      }
      return result.success ? { success: true, value: result.data } : { success: false, error: result.error }
    },
  })
}

/** Claude refused the schema itself (nothing was generated or billed), so a bigger-schema mode may work. */
export function isSchemaTooBig(error: unknown): boolean {
  return APICallError.isInstance(error) && error.statusCode === 400 && /grammar is too large|too many parameters|too complex|too many optional/i.test(error.message)
}
