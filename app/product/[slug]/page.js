import { notFound } from "next/navigation";
import ProductDetail from "../../../components/ProductDetail";
import { getData } from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { products } = await getData();
  const product = products.find((item) => item.id === params.slug);
  if (!product) return { title: "Product not found | VNESS" };
  const description = (product.description || `${product.name} from VNESS.`).slice(0, 160);
  const image = product.images?.[0] || product.media?.find((item) => item.type === "image")?.url;
  return {
    title: `${product.name} | VNESS`,
    description,
    alternates: { canonical: `https://vness-store.vercel.app/product/${encodeURIComponent(product.id)}` },
    openGraph: {
      title: `${product.name} | VNESS`,
      description,
      url: `https://vness-store.vercel.app/product/${encodeURIComponent(product.id)}`,
      siteName: "VNESS",
      type: "website",
      ...(image ? { images: [{ url: image }] } : {}),
    },
    twitter: { card: "summary_large_image", title: `${product.name} | VNESS`, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function ProductPage({ params }) {
  const { products } = await getData();
  const product = products.find((item) => item.id === params.slug);
  if (!product) notFound();
  return <ProductDetail product={product} />;
}
