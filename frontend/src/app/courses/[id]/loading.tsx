import { LoadingState, PageContainer } from "@/components/ui";

export default function Loading() {
  return (
    <main className="min-h-screen bg-background">
      <PageContainer width="content">
        <LoadingState label="Loading course..." className="min-h-[60vh]" />
      </PageContainer>
    </main>
  );
}
