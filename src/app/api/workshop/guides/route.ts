import {currentUser} from '@/lib/auth';
import {canUse} from '@/lib/permissions';
import {repairGuideCatalog} from '@/lib/repair-guide-catalog';
import {safeGuideUrl} from '@/lib/repair-guides';
export const dynamic='force-dynamic';
export async function GET(){const user=await currentUser();if(!user)return Response.json({error:'Inicia sesión.'},{status:401});if(!canUse(user,'knowledge.read'))return Response.json({error:'No tienes acceso al conocimiento técnico.'},{status:403});return Response.json({guides:repairGuideCatalog.filter(g=>safeGuideUrl(g.url))},{headers:{'Cache-Control':'private, no-store'}});}
