export const workspaceViews = ["shop", "approvals", "orders", "limits"] as const;
export type WorkspaceView = (typeof workspaceViews)[number];

export function parseWorkspaceView(view: unknown): WorkspaceView {
  return view === "approvals" || view === "orders" || view === "limits" ? view : "shop";
}
