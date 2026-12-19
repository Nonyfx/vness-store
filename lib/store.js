import { eq } from "drizzle-orm";
import site from "../data/site.json";
import { cms } from "./cms";
import { checkDatabaseConnection, db } from "./db";
import { storeConfig } from "./db/schema";

export const PRODUCT_CATALOG_VERSION = "catalog-v1";
const STORE_CONFIG_ID = "main";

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
      videos: data.videos || [],
      commitmentFee: data.commitmentFee ?? null,
      soldOut: data.soldOut ?? false,
    }));
}

export async function storeStorageAvailable() {
  return checkDatabaseConnection();
}

export async function getData() {
  const catalog = await getPublishedProducts();
  if (!db) return { products: catalog, site };
  try {
    const [saved] = await db.select().from(storeConfig).where(eq(storeConfig.id, STORE_CONFIG_ID)).limit(1);
    if (!saved) return { products: catalog, site };
    const data = {
      products: saved.products,
      site: saved.site,
      catalogVersion: saved.catalogVersion,
    };
    const products = data.catalogVersion === PRODUCT_CATALOG_VERSION
      ? data.products
      : [
          ...data.products.map((product) => {
            const contentProduct = catalog.find((item) => item.id === product.id);
            return contentProduct && !(product.images || []).length
              ? { ...contentProduct, ...product, images: contentProduct.images }
              : product;
          }),
          ...catalog.filter((catalogProduct) => !data.products.some((savedProduct) => savedProduct.id === catalogProduct.id)),
        ];
    return {
      ...data,
      products,
      site: {
        ...site,
        ...data.site,
        categories: data.site.categories || site.categories,
        commitmentFee: data.site.commitmentFee ?? site.commitmentFee,
        freeDeliveryEnabled: data.site.freeDeliveryEnabled ?? site.freeDeliveryEnabled,
      },
    };
  } catch (error) {
    console.error("[v0] Store data unavailable; using the published catalog", error);
    return { products: catalog, site };
  }
}

export async function saveData(data) {
  if (!db) throw new Error("Neon database is not configured for this environment.");
  await db.insert(storeConfig).values({
    id: STORE_CONFIG_ID,
    products: data.products,
    site: data.site,
    catalogVersion: data.catalogVersion || PRODUCT_CATALOG_VERSION,
    updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: storeConfig.id,
    set: {
      products: data.products,
      site: data.site,
      catalogVersion: data.catalogVersion || PRODUCT_CATALOG_VERSION,
      updatedAt: new Date(),
    },
  });
}
