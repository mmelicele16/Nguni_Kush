import { PublicInformationPage, PendingApprovedContent } from "@/features/storefront/components/public-information-page";
export const metadata = { title: "Privacy · Nguni_Kush", description: "Privacy information has not been approved for publication." };
export default function PrivacyPage() { return <PublicInformationPage eyebrow="Privacy" title="Privacy information"><PendingApprovedContent /></PublicInformationPage>; }
