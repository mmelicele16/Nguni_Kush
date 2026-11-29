import { PublicInformationPage, PendingApprovedContent } from "@/features/storefront/components/public-information-page";
export const metadata = { title: "Terms · Nguni_Kush", description: "Terms have not been approved for publication." };
export default function TermsPage() { return <PublicInformationPage eyebrow="Terms" title="Terms of use"><PendingApprovedContent /></PublicInformationPage>; }
