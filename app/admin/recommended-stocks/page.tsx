import { AdminEditorial } from "@/components/admin-editorial";
export const metadata = { title: "Recommended Stocks" };
export default function Recommendations() {
  return <AdminEditorial kind="recommendation" title="Recommended stocks." />;
}
