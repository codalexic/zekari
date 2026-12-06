import { ZekariWorkspace } from "@/components/ZekariWorkspace";
import { parseWorkspaceView } from "@/lib/workspace-view";

export const dynamic = "force-dynamic";

export default function HomePage({ searchParams }: { searchParams?: { view?: string | string[] } }) {
  return <ZekariWorkspace demoOwner={process.env.DEMO_OWNER === "true"} initialView={parseWorkspaceView(searchParams?.view)} />;
}
