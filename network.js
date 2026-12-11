/* Resistive nodal solver with ideal contacts and complex RMS sources. */
const Network = (() => {
  function reduce(edges, nodes) {
    const parent = new Map(nodes.map(node => [node, node]));
    function root(n) {
      while (parent.get(n) !== n) n = parent.get(n);
      return n;
    }
    for (const [a,b,r] of edges) if (r === 0) parent.set(root(a), root(b));
    const links = new Map([...parent.keys()].map(n => [root(n), []]));
    for (const [a,b,r] of edges) {
      const u=root(a), v=root(b);
      if (r > 0 && u !== v) {
        links.get(u).push([v,1/r]);
        links.get(v).push([u,1/r]);
      }
    }
    return {root, links};
  }

  function component(links, first) {
    const nodes = new Set([first]);
    for (const node of nodes) for (const [neighbor] of links.get(node)) nodes.add(neighbor);
    return nodes;
  }

  function linear(matrix) {
    for (let i=0; i<matrix.length; i++) {
      const pivot = matrix[i][i];
      matrix[i] = matrix[i].map(v => v/pivot);
      for (let j=0; j<matrix.length; j++) {
        if (j === i) continue;
        const factor = matrix[j][i];
        matrix[j] = matrix[j].map((v,k) => v-factor*matrix[i][k]);
      }
    }
    return matrix.map(row => row.slice(matrix.length));
  }

  function solveIsland(links, island, fixed) {
    const free = [...island].filter(node => !fixed.has(node));
    const indices = new Map(free.map((node,i) => [node,i]));
    const matrix = free.map((node,i) => {
      const row = Array(free.length+2).fill(0);
      for (const [neighbor,g] of links.get(node)) {
        row[i]+=g;
        if (fixed.has(neighbor)) {
          const [real,imaginary]=fixed.get(neighbor);
          row[free.length]+=g*real;
          row[free.length+1]+=g*imaginary;
        } else {
          row[indices.get(neighbor)]-=g;
        }
      }
      return row;
    });
    return new Map([...fixed, ...linear(matrix).map((v,i) => [free[i],v])]);
  }

  function create(edges,nodes,sources) {
    const {root,links}=reduce(edges,nodes);
    const terminals=new Set(nodes);
    const parentNode=node=>terminals.has(node);
    const fixed=new Map();
    for (const [node,v] of Object.entries(sources)) {
      const key=root(node), existing=fixed.get(key);
      if (existing && Math.hypot(existing[0]-v[0],existing[1]-v[1])>1e-6) {
        return {shorted:true};
      }
      fixed.set(key,v);
    }
    const potentials=new Map(), islands=new Map();
    for (const key of links.keys()) {
      if (islands.has(key)) continue;
      const island=component(links,key);
      const references=new Map([...fixed].filter(([node])=>island.has(node)));
      const values=references.size ? solveIsland(links,island,references) : new Map();
      for (const node of island) {
        islands.set(node,island);
        potentials.set(node,values.get(node));
      }
    }
    function difference(a,b) {
      if(!parentNode(a)||!parentNode(b))return null;
      const u=potentials.get(root(a)), v=potentials.get(root(b));
      if(u && v)return [u[0]-v[0],u[1]-v[1]];
      return islands.get(root(a))===islands.get(root(b)) ? [0,0] : null;
    }
    function voltage(a,b){
      const delta=difference(a,b);
      return delta ? Math.hypot(...delta) : null;
    }
    function resistance(a,b) {
      if(!parentNode(a)||!parentNode(b))return Infinity;
      const u=root(a), v=root(b);
      if (u===v) return 0;
      const island=islands.get(u);
      if (!island.has(v)) return Infinity;
      const values=solveIsland(links,island,new Map([[u,[1,0]],[v,[0,0]]]));
      const current=links.get(u).reduce((sum,[node,g])=>sum+g*(1-values.get(node)[0]),0);
      return 1/current;
    }
    return {shorted:false,voltage,difference,resistance};
  }

  return {create};
})();
