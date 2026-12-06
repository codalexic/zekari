import { ZekariWorkspace } from "@/components/ZekariWorkspace";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <ZekariWorkspace demoOwner={process.env.DEMO_OWNER === "true"} />;
}
