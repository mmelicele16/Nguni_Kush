import { SqliteDemoCatalogueDataSource } from "@/data/sqlite/sqlite-demo-catalogue-data-source";
import type { DemoCatalogueDataSource } from "@/features/demo-catalogue/domain/models";
let source:DemoCatalogueDataSource|undefined;
export function getDemoCatalogueDataSource(){source??=new SqliteDemoCatalogueDataSource();return source;}
