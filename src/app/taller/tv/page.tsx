import {authenticated,currentUser} from '@/lib/auth';
import {redirect} from 'next/navigation';
import SpaceScope from '../../space-scope';
import WorkshopBoard from '../../workshop-board';
export const dynamic='force-dynamic';
export default async function WorkshopTV(){
  if(!await authenticated())redirect('/');
  const user=await currentUser();if(!user)redirect('/');return <SpaceScope user={user}><WorkshopBoard tv/></SpaceScope>;
}
