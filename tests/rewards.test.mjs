import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {plan} from '../tools/plan-rewards.mjs';
import {RAW} from '../site/market.mjs';

const customer='0:'+'ab'.repeat(32);
const provider='0:'+'cd'.repeat(32);
const job={provider,id:'render-1',amount:'1000000000',accepted:true,consented:true,paid:false};
const input={customer,budget:'1000000001',jobs:[job]};
test('group by provider using whole base units with customer-funded fees',()=>{
  const result=plan({...input,jobs:[job,{...job,id:'render-2',provider:provider.toUpperCase(),amount:'1'}]});
  assert.equal(result.networkFeePayer,customer);
  assert.equal(result.totalBaseUnits,'1000000001');
  assert.equal(result.remainingBaseUnits,'0');
  assert.deepEqual(result.recipients,[{recipient:provider,baseUnits:'1000000001'}]);
  assert.equal(plan({...input,budget:'100000000000000000',jobs:[{...job,amount:'1'}]}).remainingBaseUnits,'99999999999999999');
});
test('reject duplicate, paid, unauthorized, malformed, self-directed or over-budget orders',()=>{
  assert.throws(()=>plan({...input,jobs:[job,job]}));
  for (const change of [{paid:true},{accepted:false},{consented:false},{provider:customer},{provider:RAW},
    {provider:'0:123'},{amount:'1.2'},{amount:'0'},{amount:'1000000002'},{amount:1}]) {
    assert.throws(()=>plan({...input,jobs:[{...job,...change}]}));
  }
});
