import {AsyncLocalStorage} from 'node:async_hooks';
export type DatabaseScope={read:string[];write:string[]};
const globalScopes=globalThis as unknown as {seDatabaseScope?:AsyncLocalStorage<DatabaseScope|'system'>;seResolvingDatabaseScope?:AsyncLocalStorage<boolean>};
export const databaseScope=globalScopes.seDatabaseScope??=new AsyncLocalStorage<DatabaseScope|'system'>();
export const resolvingDatabaseScope=globalScopes.seResolvingDatabaseScope??=new AsyncLocalStorage<boolean>();
/** Server-only: used after validating the IT backup-agent token. Never driven by request input. */
export function withSystemDatabase<T>(work:()=>Promise<T>){return databaseScope.run('system',work)}
