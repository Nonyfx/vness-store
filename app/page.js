import Shop from "../components/Shop";
import { getData } from "../lib/store";
export const dynamic = "force-dynamic";

export default async function Page() {
  return <Shop data={await getData()} />;
}
