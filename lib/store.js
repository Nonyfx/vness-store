import { Redis } from "@upstash/redis";
import products from "../data/products.json";
import site from "../data/site.json";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token, cache: "no-store" }) : null;
const KEY = "vness:data";

export async function getData() {
  try {
    if (redis) {
      const d = await redis.get(KEY);
      if (d && d.products && d.site) return { ...d, site: { ...site, ...d.site, categories: d.site.categories || site.categories, commitmentFee: d.site.commitmentFee ?? site.commitmentFee, freeDeliveryEnabled: d.site.freeDeliveryEnabled ?? site.freeDeliveryEnabled } };
    }
  } catch (e) {}
  return { products, site };
}

export async function saveData(d) {
  if (!redis) throw new Error("Database not connected yet");
  await redis.set(KEY, d);
}
