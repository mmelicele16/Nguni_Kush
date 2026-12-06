import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { DemoProductDetail } from "@/features/demo-catalogue/components/demo-catalogue";
import { getDemoCatalogueDataSource } from "@/server/demo-catalogue";
import { getManagementDataSource } from "@/server/management";

type MerchandiseItemPageProps = { params: Promise<{ productId: string }>; searchParams: Promise<{ branchId?: string | string[] }> };

async function MerchandiseItemContent({params,searchParams}: MerchandiseItemPageProps){
 await connection();const [{productId},query]=await Promise.all([params,searchParams]);const requested=Array.isArray(query.branchId)?query.branchId[0]:query.branchId;const branchId=requested&&/^development-branch-0[1-4]$/.test(requested)?requested:undefined;
 const product=getDemoCatalogueDataSource().get(productId,branchId);if(!product)notFound();
 const branch=branchId?await getManagementDataSource().getBranch(branchId):null;
 return <DemoProductDetail product={product} branchName={branch?.displayName??"Development branch placeholders"} branchId={branchId}/>;
}

export default function MerchandiseItemPage(props: MerchandiseItemPageProps) {
 return <Suspense fallback={<main className="customer-shell simulation-page" aria-busy="true"><p role="status">Loading item details…</p></main>}><MerchandiseItemContent {...props}/></Suspense>;
}
