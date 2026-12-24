import { z } from "zod";
import { defineCollection, defineConfig, fields } from "v0-cms/config";

export default defineConfig({
  collections: {
    products: defineCollection({
      label: "Products",
      body: false,
      titleField: "name",
      sortBy: "name",
      schema: z.object({
        name: z.string().min(1).max(120),
        description: z.string().max(2000).optional(),
        category: z.enum(["Necklaces", "Rings", "Watches", "Clothing"]),
        categories: z.array(z.string().min(1).max(60)).optional(),
        price: z.number().int().min(0),
        images: z.array(fields.image()).default([]),
        commitmentFee: z.number().int().min(0).nullable().optional(),
        soldOut: z.boolean().default(false),
        status: z.enum(["draft", "published"]).default("published"),
      }),
    }),
  },
});
