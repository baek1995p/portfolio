
//export const POST = async (request: NextRequest) => await base<any>({

import 'server-only';
import { base } from "@server/service";
import { NextRequest, NextResponse } from "next/server";



export const GET = async (request: NextRequest) => await base<any>({
    request,
    callback: async()=>{
        return false
    }
})