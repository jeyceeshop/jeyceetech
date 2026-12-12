import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrderNumber,saveOrderNumber,recentOrderNumber,forgetOrders} from '../src/order-drafts.js';

test('remember only the last short reference, never store legacy private links or order details',()=>{
 const candidate=createOrderNumber(new Date('2026-11-01T02:00:00Z'));
 assert.match(candidate,/^JC-20261031-[A-F0-9]{24}$/);
 const state=new Map();
 const storage={getItem:k=>state.get(k)||null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)};
 const order={number:'JC-0001',productKey:'sample--pro',price:90,name:'Persona privada',phone:'61234567',email:'private@example.test',brief:'Texto privado'};
 assert.equal(saveOrderNumber({...order,number:candidate},storage),false);
 assert.equal(recentOrderNumber(storage),null);
 assert.equal(saveOrderNumber(order,storage),true);
 assert.equal(recentOrderNumber(storage),order.number);
 saveOrderNumber({...order,number:'JC-0002'},storage);
 assert.deepEqual(JSON.parse([...state.values()][0]),[{number:'JC-0002'}]);
 assert.equal(forgetOrders(storage),true);
 assert.equal(recentOrderNumber(storage),null);
 assert.equal(saveOrderNumber(order,{setItem(){throw Error('blocked');}}),false);
 assert.equal(recentOrderNumber({getItem(){return '{bad json';}}),null);
 assert.equal(recentOrderNumber({getItem(){return JSON.stringify([{number:candidate}]);}}),null);
});
