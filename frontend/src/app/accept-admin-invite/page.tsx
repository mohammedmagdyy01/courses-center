import { AcceptAdminInvitationForm } from "./accept-admin-invitation-form";

type AcceptAdminInvitePageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function AcceptAdminInvitePage({ searchParams }: AcceptAdminInvitePageProps) {
  const { token } = await searchParams;
  return <AcceptAdminInvitationForm token={token ?? ""} />;
}
