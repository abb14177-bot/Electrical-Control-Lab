const WireRouting = (() => {
  function route(from,to,obstacles,lanes=[]) {
    const xs=[...new Set([from.x,to.x,...obstacles.flatMap(r=>lanes.length?[r.left-2,r.left,r.right,r.right+2]:[r.left,r.right])])].sort((a,b)=>a-b);
    const ys=[...new Set([from.y,to.y,...obstacles.flatMap(r=>lanes.length?[r.top-2,r.top,r.bottom,r.bottom+2]:[r.top,r.bottom])])].sort((a,b)=>a-b);
    const width=xs.length;
    const size=width*ys.length;
    const id=(point)=>ys.indexOf(point.y)*width+xs.indexOf(point.x);
    const point=(i)=>({x:xs[i%width],y:ys[Math.floor(i/width)]});
    const start=id(from),end=id(to);
    const distances=Array(size).fill(Infinity);
    const previous=Array(size).fill(-1);
    const visited=new Set();
    const pending=new Set([start]);
    distances[start]=0;
    function blocked(a,b){
      return obstacles.some(r=>a.x===b.x
        ? a.x>r.left&&a.x<r.right&&Math.min(a.y,b.y)<r.bottom&&Math.max(a.y,b.y)>r.top
        : a.y>r.top&&a.y<r.bottom&&Math.min(a.x,b.x)<r.right&&Math.max(a.x,b.x)>r.left);
    }
    const used={vertical:new Map(),horizontal:new Map()};
    for(const [u,v] of lanes){
      const vertical=u.x===v.x;
      const map=vertical?used.vertical:used.horizontal;
      const fixed=vertical?u.x:u.y;
      const position=u=>vertical?u.y:u.x;
      if(!map.has(fixed))map.set(fixed,[]);
      map.get(fixed).push([Math.min(position(u),position(v)),Math.max(position(u),position(v))]);
    }
    function sharing(a,b){
      const vertical=a.x===b.x;
      const map=vertical?used.vertical:used.horizontal;
      const spans=map.get(vertical?a.x:a.y);
      if(!spans)return 0;
      const from=vertical?a.y:a.x, to=vertical?b.y:b.x;
      const low=Math.min(from,to),high=Math.max(from,to);
      return 2*spans.reduce((extra,[start,end])=>extra+Math.max(0,Math.min(high,end)-Math.max(low,start)),0);
    }
    while(pending.size){
      let current=-1;
      for(const node of pending)if(current===-1||distances[node]<distances[current])current=node;
      if(current===end){
        const result=[];
        for(let i=end;i!==-1;i=previous[i])result.push(point(i));
        result.reverse();
        return result.filter((p,i)=>{
          if(i===0||i===result.length-1)return true;
          const a=result[i-1], b=result[i+1];
          return (a.x!==p.x||p.x!==b.x)&&(a.y!==p.y||p.y!==b.y);
        });
      }
      pending.delete(current);
      visited.add(current);
      const a=point(current);
      const adjacent=[current-width,current+width];
      if(current%width>0)adjacent.push(current-1);
      if(current%width<width-1)adjacent.push(current+1);
      for(const next of adjacent){
        if(next<0||next>=size||visited.has(next))continue;
        const b=point(next);
        if(blocked(a,b))continue;
        const distance=distances[current]+Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+sharing(a,b);
        if(distance>=distances[next])continue;
        distances[next]=distance;
        previous[next]=current;
        pending.add(next);
      }
    }
    return null;
  }
  return {route};
})();
