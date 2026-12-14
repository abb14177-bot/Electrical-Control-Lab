const WireRouting = (() => {
  function route(from,to,obstacles) {
    const xs=[...new Set([from.x,to.x,...obstacles.flatMap(r=>[r.left,r.right])])].sort((a,b)=>a-b);
    const ys=[...new Set([from.y,to.y,...obstacles.flatMap(r=>[r.top,r.bottom])])].sort((a,b)=>a-b);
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
    while(pending.size){
      let current=-1;
      for(const node of pending)if(current===-1||distances[node]<distances[current])current=node;
      if(current===end){
        const result=[];
        for(let i=end;i!==-1;i=previous[i])result.push(point(i));
        return result.reverse();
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
        const distance=distances[current]+Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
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
