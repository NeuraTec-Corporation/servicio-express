import {currentUser} from '@/lib/auth';
export const dynamic='force-dynamic';
export async function GET(){const user=await currentUser();return Response.json(user?{user}:{error:'Sesión requerida'},{status:user?200:401,headers:{'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'}})}
