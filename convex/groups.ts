import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const create = mutation({
  args: {
    name: v.string(),
    members: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.members.length === 0) {
      throw new Error("Please add at least one member to the group");
    }

    const groupId = await ctx.db.insert("groups", {
      name: args.name,
      createdAt: Date.now(),
    });

    for (const memberName of args.members) {
      await ctx.db.insert("members", {
        groupId,
        name: memberName,
      });
    }

    return groupId;
  },
});

export const get = query({
  args: { id: v.id("groups") },
  handler: async (ctx, args) => {
    const group = await ctx.db.get(args.id);
    if (!group) {
      throw new Error("Group not found");
    }
    return group;
  },
});

export const getMembers = query({
  args: { groupId: v.id("groups") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("members")
      .withIndex("by_group", (q) => q.eq("groupId", args.groupId))
      .collect();
  },
});

export const getExpenses = query({
  args: { groupId: v.id("groups") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("expenses")
      .withIndex("by_group", (q) => q.eq("groupId", args.groupId))
      .collect();
  },
});

export const addExpense = mutation({
  args: {
    groupId: v.id("groups"),
    amount: v.number(),
    description: v.string(),
    paidById: v.id("members"),
    splitBetweenIds: v.array(v.id("members")),
  },
  handler: async (ctx, args) => {
    const group = await ctx.db.get(args.groupId);
    if (!group) {
      throw new Error("Group not found");
    }

    if (args.amount <= 0) {
      throw new Error("Amount must be greater than zero");
    }

    if (args.splitBetweenIds.length === 0) {
      throw new Error("Please select at least one person to split with");
    }

    return await ctx.db.insert("expenses", {
      groupId: args.groupId,
      amount: args.amount,
      description: args.description,
      paidById: args.paidById,
      splitBetweenIds: args.splitBetweenIds,
      createdAt: Date.now(),
    });
  },
});

export const addMember = mutation({
  args: {
    groupId: v.id("groups"),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const group = await ctx.db.get(args.groupId);
    if (!group) {
      throw new Error("Group not found");
    }

    if (!args.name.trim()) {
      throw new Error("Member name cannot be empty");
    }

    return await ctx.db.insert("members", {
      groupId: args.groupId,
      name: args.name.trim(),
    });
  },
});
