import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { SqliteProductInformationDataSource } from "@/data/sqlite/sqlite-product-information-data-source";
export { ProductInformationConflict, ProductInformationReferenceError, ProductInformationWorkflowError } from "@/data/sqlite/sqlite-product-information-data-source";
import type { ProductInformationDataSource } from "@/features/product-information/domain/models";
let source:ProductInformationDataSource|undefined;
export function getProductInformationDataSource(){source??=new SqliteProductInformationDataSource();return source;}
export function isProductInformationAvailable(){return isLocalRuntimeEnabled();}
