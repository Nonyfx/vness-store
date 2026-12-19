import { Redis } from "@upstash/redis";
import site from "../data/site.json";
import { cms } from "./cms";

export const PRODUCT_CATALOG_VERSION = "catalog-v1";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token, cache: "no-store" }) : null;
const KEY = "vness:data";

async function getPublishedProducts() {
  const entries = await cms.getEntries("products");
  return entries
    .filter((entry) => entry.data.status === "published")
    .map(({ slug, data }) => ({
      id: slug,
      name: data.name,
      category: data.category,
      price: data.price,
      images: data.images || [],
      commitmentFee: data.commitmentFee ?? null,
      soldOut: data.soldOut ?? false,
    }));
}

export async function getData() {
  const catalog = await getPublishedProducts();
  try {
    if (redis) {
      const d = await redis.get(KEY);
      if (d && d.products && d.site) {
        const products = d.catalogVersion === PRODUCT_CATALOG_VERSION
          ? d.products
          : [
              ...d.products.map((product) => {
                const contentProduct = catalog.find((item) => item.id === product.id);
                return contentProduct && !(product.images || []).length
                  ? { ...contentProduct, ...product, images: contentProduct.images }
                  : product;
              }),
              ...catalog.filter((product) => !d.products.some((saved) => saved.id === product.id)),
            ];
        return { ...d, products, site: { ...site, ...d.site, categories: d.site.categories || site.categories, commitmentFee: d.site.commitmentFee ?? site.commitmentFee, freeDeliveryEnabled: d.site.freeDeliveryEnabled ?? site.freeDeliveryEnabled } };
      }
    }
  } catch (error) {
    console.error("[v0] Store data unavailable; using the published catalog", error);
  }
  return { products: catalog, site };
}

export async function saveData(d) {
  if (!redis) throw new Error("Database not connected yet");
  await redis.set(KEY, d);
}
