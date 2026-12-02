import {test} from 'node:test';import assert from 'node:assert/strict';
import {canUse,canExportCompany,defaultPermissions,officeAllowed,routePermission} from '../src/lib/permissions';
import {orderVisible,type Account} from '../src/lib/access';
import {canPrepare} from '../src/lib/spaces-policy';
test('Profile and user permissions preserve denials and do not grant cross-office visibility',()=>{
 const user={role:'technician',code:'SETEC001',display_name:'Técnico',office:'Principal',offices:['Principal','Sur'],permissions:{'management.read':true,'files.read':false}} as Account;
 assert.equal(canUse(user,'management.read'),true);assert.equal(canUse(user,'management.write'),false);assert.equal(canUse(user,'files.read'),false);
 assert.equal(officeAllowed(user,'Sur'),true);assert.equal(officeAllowed(user,'Ajena'),false);
 assert.equal(orderVisible(user,{office:'Sur',technician:'SETEC001'}),true);assert.equal(orderVisible(user,{office:'Sur',technician:'SETEC002'}),false);
 assert.equal(orderVisible({...user,permissions:{'workshop.all_orders':true}},{office:'Ajena',technician:'SETEC002'}),false);
 assert.equal(canUse({...user,role:'it'},'files.read'),true);
 assert.equal(defaultPermissions('staff')['workshop.technical'],false);assert.equal(defaultPermissions('owner')['backups.request'],true);
 assert.equal(routePermission('/api/management','POST'),'management.write');assert.equal(routePermission('/api/workshop/operations','POST','transfer'),'inventory.manage');
 assert.equal(routePermission('/api/workshop/operations','POST','settle'),'management.write');
 const restricted={...user,role:'manager',permissions:{'scope.all_offices':false,'spaces.prepare':false}} as Account;
 assert.equal(orderVisible(restricted,{office:'Ajena'}),false);assert.equal(canPrepare({...restricted,workspace_phase:'preparation'}),false);
 assert.equal(canExportCompany({...user,role:'owner',permissions:{'files.read':false}}),false);assert.equal(canExportCompany({...user,role:'it'}),true);
});
