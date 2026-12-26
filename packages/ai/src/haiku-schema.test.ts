import { describe, expect, it } from "vitest"
import { APICallError, asSchema } from "ai"
import { z } from "zod"
import { haikuSchema, isSchemaTooBig, limitNullable, MAX_NULLABLE_FIELDS } from "./haiku-schema"

const schema = z.object({
  title: z.string(),
  note: z.string().nullable().describe("A note. Else null."),
  ops: z.array(z.object({ op: z.string(), css: z.string().nullable(), size: z.enum(["s", "m"]).nullable() })),
})
const check = async (value: unknown) => haikuSchema(schema, "loose").validate!(value)

describe("limitNullable", () => {
  it("leaves a schema within the limit alone", async () => {
    expect(await haikuSchema(schema, "strict").jsonSchema).toEqual(await asSchema(schema).jsonSchema)
  })

  it("makes the nullable fields past the limit optional, inside lists too", async () => {
    const wide = z.object({
      ...Object.fromEntries(Array.from({ length: MAX_NULLABLE_FIELDS }, (_, i) => [`f${i}`, z.string().nullable()])),
      last: z.string().nullable().describe("A note. Else null."),
      ops: z.array(z.object({ op: z.string(), size: z.enum(["s", "m"]).nullable() })),
    })
    const input = (await asSchema(wide).jsonSchema) as Record<string, any>
    const out = limitNullable(input) as Record<string, any>
    expect(out.required).toEqual([...Array.from({ length: MAX_NULLABLE_FIELDS }, (_, i) => `f${i}`), "ops"])
    expect(out.properties.f0).toEqual(input.properties.f0)
    expect(out.properties.last).toEqual({ type: "string", description: "A note. Else left out." })
    expect(out.properties.ops.items.required).toEqual(["op"])
    expect(out.properties.ops.items.properties.size).toMatchObject({ type: "string", enum: ["s", "m"] })
    expect(input.required).toContain("last")
  })

  it("takes null out of a field that is optional already, without using up the limit", async () => {
    const out = limitNullable((await asSchema(z.object({ a: z.string().nullable().optional(), b: z.string().nullable() })).jsonSchema) as Record<string, any>) as Record<string, any>
    expect(out.properties.a).toEqual({ type: "string" })
    expect(out.required).toEqual(["b"])
  })
})

describe("haikuSchema", () => {
  it("reads a field the model left out as null", async () => {
    expect(await check({ title: "a", ops: [{ op: "x", css: "b" }] })).toEqual({
      success: true,
      value: { title: "a", note: null, ops: [{ op: "x", css: "b", size: null }] },
    })
  })

  it("reads values sent as JSON strings, also inside each other", async () => {
    const ops = JSON.stringify([{ op: "x", css: "b", size: null }])
    expect(await check({ title: "a", note: null, ops })).toEqual({
      success: true,
      value: { title: "a", note: null, ops: [{ op: "x", css: "b", size: null }] },
    })
  })

  it("keeps a text that looks like JSON", async () => {
    const answer = { title: "[1]", note: '{"a":1}', ops: [] }
    expect(await check(answer)).toEqual({ success: true, value: answer })
  })

  it("still refuses a missing required field and a wrong type", async () => {
    expect(await check({ ops: [] })).toMatchObject({ success: false })
    expect(await check({ title: 5, ops: [] })).toMatchObject({ success: false })
    expect(await check({ title: "a", ops: "[{" })).toMatchObject({ success: false })
    expect(await check(null)).toMatchObject({ success: false })
  })

  it("leaves the model's answer as it was", async () => {
    const answer = { title: "a", ops: [] }
    await check(answer)
    expect(answer).toEqual({ title: "a", ops: [] })
  })
})

describe("isSchemaTooBig", () => {
  const refused = (statusCode: number, message: string) => new APICallError({ message, statusCode, url: "", requestBodyValues: {} })

  it("knows Claude's schema refusals from other errors", () => {
    expect(isSchemaTooBig(refused(400, "The compiled grammar is too large, which would cause performance issues."))).toBe(true)
    expect(isSchemaTooBig(refused(400, "Schemas contains too many parameters with union types (17 parameters …)"))).toBe(true)
    expect(isSchemaTooBig(refused(400, "Your credit balance is too low to access the Anthropic API."))).toBe(false)
    expect(isSchemaTooBig(refused(529, "Overloaded"))).toBe(false)
  })
})
