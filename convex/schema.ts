import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  groups: defineTable({
    name: v.string(),
    createdAt: v.number(),
  }),

  members: defineTable({
    groupId: v.id("groups"),
    name: v.string(),
  }).index("by_group", ["groupId"]),

  expenses: defineTable({
    groupId: v.id("groups"),
    amount: v.number(),
    description: v.string(),
    paidById: v.id("members"),
    splitBetweenIds: v.array(v.id("members")),
    createdAt: v.number(),
  }).index("by_group", ["groupId"]),
});
