const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const F=runInNewContext(readFileSync(require.resolve('../faults.js'),'utf8')+'\nFaults');
test('intermittent contact alternates and can start at another phase',()=>{
  const fault=F.scenario('intermittent',['fuse','neutral'],()=>0);
  assert.equal(F.active({activeFaults:F.present(fault,0)},'neutral'),true);
  assert.equal(F.active({activeFaults:F.present(fault,4000)},'neutral'),false);
  assert.equal(F.active({activeFaults:F.present(fault,8000)},'neutral'),true);
  assert.equal(F.active({activeFaults:F.present(fault,0,6000)},'neutral'),false);
});
test('compatibility keeps legacy single faults and selects paired scenarios',()=>{
  assert.equal(F.active({fault:'fuse'},'fuse'),true);
  assert.equal(F.active({fault:'fuse',activeFaults:[]},'fuse'),false);
  assert.equal(F.active({},undefined),false);
  assert.equal(F.scenario('multiple',['fuse','neutral','pole']).keys.join(','),'fuse,neutral');
  assert.equal(F.scenario('complex',['fuse','weakContact']).keys.join(','),'weakContact');
});
