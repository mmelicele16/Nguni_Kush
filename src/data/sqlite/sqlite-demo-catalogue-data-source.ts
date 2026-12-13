import fixtureData from "./synthetic-catalogue-fixtures.json";
import { getDevelopmentDatabase } from "./sqlite-core.mjs";
import type { DemoCatalogueData, DemoCatalogueDataSource, DemoCatalogueProduct } from "@/features/demo-catalogue/domain/models";

type Row = { id:string;reference_code:string;display_name:string;description:string;category_id:string;category:string;price:number;file:string;alt:string;position:number;material:string;finish:string;internal_review_status:"draft"|"submitted"|"changes_requested"|"internally_accepted"|"rejected"|"archived";regulated_gate:number;branch_id:string };
export class SqliteDemoCatalogueDataSource implements DemoCatalogueDataSource {
  constructor(private readonly db = getDevelopmentDatabase()) {}
  private async query(branchId?:string): Promise<DemoCatalogueProduct[]> {
    const where=branchId?"AND listing.branch_id=?":"";
    const args=branchId?[branchId]:[];
    const rows=await this.db.prepare(`SELECT r.id,r.reference_code,r.display_name,r.description,r.category_id,c.name AS category,d.synthetic_price_zar_cents AS price,m.original_filename AS file,m.alt_text AS alt,pm.position,
      json_extract(material.value_json,'$') AS material,json_extract(finish.value_json,'$') AS finish,r.status AS internal_review_status,d.regulated_gate,listing.branch_id
      FROM local_synthetic_catalogue d JOIN product_information_records r ON r.id=d.product_information_id JOIN product_information_categories c ON c.id=r.category_id
      JOIN product_information_media pm ON pm.record_id=r.id JOIN media_assets m ON m.id=pm.media_id
      LEFT JOIN product_information_attribute_values material ON material.record_id=r.id AND material.attribute_id='demo-attribute-material'
      LEFT JOIN product_information_attribute_values finish ON finish.record_id=r.id AND finish.attribute_id='demo-attribute-finish'
      JOIN local_synthetic_catalogue_listings listing ON listing.product_information_id=r.id AND listing.visible=1 ${where}
      ORDER BY r.reference_code,pm.position,listing.branch_id`).all(...args) as Row[];
    const map=new Map<string,DemoCatalogueProduct>();
    for(const row of rows){const id=row.id.replace(/^pim-/,'');const src=`/development-fixtures/catalogue/${row.file}`;const prior=map.get(id);if(prior){map.set(id,{...prior,branchIds:prior.branchIds.includes(row.branch_id)?prior.branchIds:[...prior.branchIds,row.branch_id],gallery:prior.gallery.some(image=>image.src===src)?prior.gallery:[...prior.gallery,{src,alt:row.alt}]});continue;}
      map.set(id,{id,reference:row.reference_code,name:row.display_name,description:row.description,categoryId:row.category_id,category:row.category,priceZarCents:row.price,image:src,gallery:[{src,alt:row.alt}],alt:row.alt,attributes:{material:row.material??"",finish:row.finish??"",fixture:true},internalReviewStatus:row.internal_review_status,branchIds:[row.branch_id],regulated:row.regulated_gate===1,developmentFixture:true});
    }
    return [...map.values()];
  }
  async list(input:{branchId?:string;search?:string;categoryId?:string;sort?:"featured"|"name"|"price-asc"|"price-desc"}={}):Promise<DemoCatalogueData>{
    const search=(input.search??"").trim().toLocaleLowerCase();const products=(await this.query(input.branchId)).filter(product=>(!input.categoryId||product.categoryId===input.categoryId)&&(!search||`${product.name} ${product.reference} ${product.category} ${product.description}`.toLocaleLowerCase().includes(search)));
    if(input.sort==="name") products.sort((a,b)=>a.name.localeCompare(b.name));else if(input.sort==="price-asc")products.sort((a,b)=>a.priceZarCents-b.priceZarCents);else if(input.sort==="price-desc")products.sort((a,b)=>b.priceZarCents-a.priceZarCents);
    return {categories:fixtureData.categories,products};
  }
  async get(id:string,branchId?:string){return (await this.query(branchId)).find(product=>product.id===id)??null;}
}
