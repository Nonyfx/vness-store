import TrackOrder from "../../components/TrackOrder";

export const dynamic = "force-dynamic";
export const metadata = { title: "Track your order | VNESS", description: "Check the payment and delivery progress of your VNESS order." };

export default async function Page({ searchParams }) {
  const params = await searchParams;
  return <TrackOrder initialOrder={typeof params?.order === "string" ? params.order : ""} />;
}
