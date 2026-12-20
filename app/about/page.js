import { notFound } from "next/navigation";
import AboutPage from "../../components/AboutPage";
import { getData } from "../../lib/store";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About VNESS | Delivery & Returns",
  description: "Who VNESS is, how delivery works across Nigeria, and our returns policy.",
};

export default async function Page() {
  const { site } = await getData();
  if (!site.about?.enabled) notFound();
  return <AboutPage site={site} />;
}
