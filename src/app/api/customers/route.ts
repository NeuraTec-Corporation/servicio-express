import {canUse} from '@/lib/permissions';
import {currentUser} from '@/lib/auth';
import {canManage,orderVisible,phoneKey} from '@/lib/access';
import {db,tenantId} from '@/lib/db';
export async function GET(request:Request){const TENANT=await tenantId();const u=await currentUser();if(!u||u.must_change)return new Response(null,{status:401});const key=phoneKey(new URL(request.url).searchParams.get('phone')??'');if(!/^[0-9]{7,15}$/.test(key))return Response.json({customer:null});const [c]=await db()`SELECT id,name,display_phone FROM customers WHERE tenant_id=${TENANT} AND phone_key=${key}`;if(!c)return Response.json({customer:null});if(!canUse(u,'scope.all_offices')){const orders=await db()`SELECT data FROM work_orders WHERE tenant_id=${TENANT} AND customer_id=${c.id}`;if(!orders.some(o=>orderVisible(u,o.data)))return Response.json({customer:null})}return Response.json({customer:{name:c.name,phone:c.display_phone}})}
