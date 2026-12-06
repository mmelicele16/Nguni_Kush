import { Suspense } from "react";
import { connection } from "next/server";
import { DemoCatalogue } from "@/features/demo-catalogue/components/demo-catalogue";
import { getDemoCatalogueDataSource } from "@/server/demo-catalogue";
import { getManagementDataSource } from "@/server/management";

type MerchandisePageProps = { searchParams: Promise<{ branchId?: string | string[] }> };
async function MerchandiseContent({searchParams}: MerchandisePageProps){
 await connection();const query=await searchParams;const requested=Array.isArray(query.branchId)?query.branchId[0]:query.branchId;
 const branchId=requested&&/^development-branch-0[1-4]$/.test(requested)?requested:undefined;
 const [data,branchRecords]=await Promise.all([Promise.resolve(getDemoCatalogueDataSource().list({branchId})),getManagementDataSource().listBranches()]);
 const branches=branchRecords.map(({id,displayName})=>({id,displayName}));
 return <DemoCatalogue products={data.products} categories={data.categories} branches={branches} branchId={branchId}/>;
}
export default function MerchandisePage(props: MerchandisePageProps){return <Suspense fallback={<main className="customer-shell" aria-busy="true"><p role="status">Loading demonstration catalogue…</p></main>}><MerchandiseContent {...props}/></Suspense>;}
