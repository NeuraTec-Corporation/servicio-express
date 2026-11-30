import {currentUser} from '@/lib/auth';
import {canManage} from '@/lib/access';
import {db,tenantId} from '@/lib/db';
export async function GET(){const TENANT=await tenantId();const u=await currentUser();if(!u||u.must_change)return new Response(null,{status:401});const users=await db()`SELECT u.code,u.display_name,m.office FROM app_users u JOIN space_members m ON m.user_id=u.id JOIN client_spaces w ON w.id=m.space_id WHERE w.active_tenant=${TENANT} AND u.active=true AND m.role='technician'`;return Response.json({users:canManage(u.role)?users:users.filter(v=>v.office===u.office)})}
