/* Neon_DB Setup Guide:
 * These prerequisites must be completed before using this utility.
 * 1. Install dependency: npm install @neondatabase/serverless.
 * 2. Configure environment: Add NEON_DB variable to your .env.local file.
*/
import 'server-only';
import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import { NextRequest, NextResponse } from 'next/server';

interface BaseOptions<T> {
    request: NextRequest;
    required?: string[];
    callback: (
        database: NeonQueryFunction<false, false>,
        input: T,
    ) => Promise<NextResponse | boolean>;
}

/** error request */
export interface BaseError {
    status: number,
    message: string,
}

/** executes a database operation within a transaction */
export async function base<T>({ request, required = [], callback }: BaseOptions<T>) {
    const client = neon(process.env.NEON_DB!);
    let transaction = false;
    try {
        // database connecting checking 
        if (!await client`SELECT 1 AS connected`) {
            throw { message: "Database Connection Failed" } as BaseError;
        }
        // search params transform
        const input: T = request.method === "GET"
            ? Object.fromEntries(new URL(request.url).searchParams) as T
            : await request.json().catch(() => ({}));
        // search params required input check
        if (required && required.length > 0) {
            const missingFields = required.filter(field => {
                const value = (input as any)[field];
                return value === undefined || value === null || value === "";
            });
            if (missingFields.length > 0) {
                throw { status: 400, message: `required fields: ${missingFields.join(", ")}` };
            }
        }
        // transaction start
        await client`BEGIN`;
        transaction = true;
        // execute callback logic
        const result = await callback(client, input);
        if (typeof result === "boolean") {
            if (!result) { throw { message: "Result Failed" } }
            else {
                await client`COMMIT`;
                return NextResponse.json({ success: true }, { status: 200 });
            }
        } else {
            await client`COMMIT`;
            return result;
        }
    } catch (error: any) {
        if (transaction) { await client`ROLLBACK`; }
        console.log(error);
        const {
            message = "Internal Server Error",
            status = 500,
        } = error
        return NextResponse.json({
            success: false,
            message,
        }, { status });
    }
}

