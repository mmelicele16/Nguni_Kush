import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { SqliteSimulationDataSource } from "@/data/sqlite/sqlite-simulation-data-source";
import type { SimulationDataSource } from "@/features/local-simulation/domain/models";
let source:SimulationDataSource|undefined;
export function getLocalSimulationDataSource(){if(!isLocalRuntimeEnabled())throw new Error("Local simulation is available only in development.");source??=new SqliteSimulationDataSource();return source;}
export const BUNDLE_RULE="Synthetic bundle: 10% off the least expensive line when the basket contains at least three distinct items and three total units.";
