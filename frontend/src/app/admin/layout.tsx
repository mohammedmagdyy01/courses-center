import { WorkspaceShell } from "@/components/platform-navigation";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell section="admin">{children}</WorkspaceShell>;
}
