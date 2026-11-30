import {currentUser} from '@/lib/auth';
import Workspace from './workspace';
import Login from './login';
import PasswordChange from './password-change';
import {redirect} from 'next/navigation';
import {loginFeedback} from '@/lib/login-feedback';
import ClientReadiness from './client-readiness';
import SpaceScope from './space-scope';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const query=await searchParams;
 // Older unhydrated forms defaulted to GET. Never authenticate from or echo that query.
 if(Object.hasOwn(query,'code')||Object.hasOwn(query,'password'))redirect('/');
 const user=await currentUser();
 return <><ClientReadiness signedIn={!!user}/>{user?(user.must_change?<PasswordChange code={user.code}/>:<SpaceScope user={user}><Workspace user={user}/></SpaceScope>):<Login version={(process.env.VERCEL_GIT_COMMIT_SHA??'local').slice(0,8)} initial={loginFeedback(query)}/>}</>;
}
