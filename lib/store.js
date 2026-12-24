import { eq } from "drizzle-orm";
import site from "../data/site.json";
import { cms } from "./cms";
import { checkDatabaseConnection, db } from "./db";
import { storeConfig } from "./db/schema";
import { withMedia } from "./media";

export const PRODUCT_CATALOG_VERSION = "catalog-v1";
const STORE_CONFIG_ID = "main";

async function getPublishedProducts() {
  const entries = await cms.getEntries("products");
  return entries
    .filter((entry) => entry.data.status === "published")
    .map(({ slug, data }) => withMedia({
      id: slug,
      name: data.name,
      description: data.description || "",
      category: data.category,
      categories: Array.isArray(data.categories) && data.categories.length ? data.categories : [data.category].filter(Boolean),
      price: data.price,
      variants: data.variants || [],
      addons: data.addons || [],
      bundleItems: data.bundleItems || [],
      images: data.images || [],
      videos: data.videos || [],
      media: data.media,
      commitmentFee: data.commitmentFee ?? null,
      paymentOnDelivery: data.paymentOnDelivery !== false,
      freeShipping: data.freeShipping === true,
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
    const merged = data.catalogVersion === PRODUCT_CATALOG_VERSION
      ? data.products
      : [
          ...data.products.map((product) => {
            const contentProduct = catalog.find((item) => item.id === product.id);
            const hasMedia = (product.images || []).length || (product.videos || []).length || (product.media || []).length;
            return contentProduct && !hasMedia
              ? { ...contentProduct, ...product, images: contentProduct.images, media: contentProduct.media }
              : product;
          }),
          ...catalog.filter((catalogProduct) => !data.products.some((savedProduct) => savedProduct.id === catalogProduct.id)),
        ];
    const products = merged.map(withMedia);
    return {
      ...data,
      products,
      site: {
        ...site,
        ...data.site,
        about: { ...site.about, ...(data.site.about || {}), story: data.site.about?.story || site.about.story, delivery: data.site.about?.delivery || site.about.delivery, returns: data.site.about?.returns || site.about.returns },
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
