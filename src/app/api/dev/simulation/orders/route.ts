import { NextResponse, connection } from "next/server";
import { can } from "@/features/identity/domain/permissions";
import { getRequestPrincipal,isLocalAuthAvailable } from "@/features/identity/server/local-auth";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
export async function GET(request:Request){await connection();const headers={"Cache-Control":"private, no-store"};if(!isLocalAuthAvailable())return NextResponse.json({message:"Simulation is unavailable."},{status:404,headers});const p=await getRequestPrincipal(request);if(!p)return NextResponse.json({message:"Sign in is required."},{status:401,headers});if(!can(p,"simulation.checkout"))return NextResponse.json({message:"Customer simulation access is not granted."},{status:403,headers});return NextResponse.json({orders:await getLocalSimulationDataSource().listOwnOrders(p.identityId)},{headers});}
