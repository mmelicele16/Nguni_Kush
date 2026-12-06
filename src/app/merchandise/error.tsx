"use client";
import Link from "next/link";

export default function MerchandiseError({reset}:{error:Error&{digest?:string};reset:()=>void}){return <main className="demo-catalogue demo-catalogue__error" role="alert"><p className="demo-catalogue__eyebrow">Local catalogue unavailable</p><h1>The preview did not load.</h1><p>Your local records have not been changed. Retry the catalogue or return to the storefront.</p><div><button type="button" onClick={reset}>Try again</button><Link href="/">Return home</Link></div></main>;}
