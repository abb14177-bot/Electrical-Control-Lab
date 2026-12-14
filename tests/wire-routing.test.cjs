const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const W=runInNewContext(readFileSync(require.resolve('../wire-routing.js'),'utf8')+'\nWireRouting');
test('routes along cabinet edges while keeping device faces clear',()=>{
  const from={x:0,y:5}, to={x:30,y:5};
  const obstacles=[{left:8,right:19,top:0,bottom:11}];
  const path=W.route(from,to,obstacles);
  assert.equal(path[0].x,0);
  assert.equal(path.at(-1).x,30);
  assert(path.some(p=>p.y===0||p.y===11));
  for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]];
    assert(a.x===b.x||a.y===b.y);
    assert(!(a.y===b.y&&a.y>0&&a.y<11&&Math.min(a.x,b.x)<19&&Math.max(a.x,b.x)>8));
    assert(!(a.x===b.x&&a.x>8&&a.x<19&&Math.min(a.y,b.y)<11&&Math.max(a.y,b.y)>0));
  }
});
