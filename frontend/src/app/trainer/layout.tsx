import { WorkspaceShell } from "@/components/platform-navigation";

export default function TrainerLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell section="trainer">{children}</WorkspaceShell>;
}
