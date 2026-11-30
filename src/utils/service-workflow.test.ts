import test from 'node:test';
import assert from 'node:assert/strict';
import {isPublicService,serviceRequestOptions,serviceRequestTransitions} from './service-workflow.js';

test('QA20: admin and provider request editors share a terminal closed lifecycle',()=>{
 assert.deepEqual(serviceRequestOptions('new'),['new','contacted','closed']);
 assert.deepEqual(serviceRequestOptions('contacted'),['contacted','closed']);
 assert.deepEqual(serviceRequestOptions('closed'),['closed']);
 assert.deepEqual(serviceRequestTransitions.closed,[]);
});
test('QA20: homepage uses current visibility rather than administrative active flags',()=>{
 const s={categoryId:'category',isActive:true},cats=[{id:'category',isActive:true}];
 assert.equal(isPublicService(s,cats),true);
 assert.equal(isPublicService({...s,publiclyVisible:false},cats),false);
 assert.equal(isPublicService(s,[{...cats[0],isActive:false}]),false);
 assert.equal(isPublicService({...s,publiclyVisible:true},cats),true);
});
