// Strip unused streams for untextured materials and orthonormalise degenerate
// MikkTSpace frames (UV pole vertices on the iris and crown).
export function optimise(j,source){
  const keep=new Set(),views=new Set(),data=Buffer.from(source);
  const mark=list=>{for(const n of Object.values(list))keep.add(n)};
  const attribute=index=>{
    const a=j.accessors[index],v=j.bufferViews[a.bufferView];
    const start=(a.byteOffset||0)+(v.byteOffset||0);
    if(a.componentType!==5126||v.byteStride)throw Error('Unexpected non-float or interleaved Blender export');
    return new Float32Array(data.buffer,data.byteOffset+start,a.count*Number(a.type.at(-1)));
  };
  for(const mesh of j.meshes){
    for(const primitive of mesh.primitives){
      const attr=primitive.attributes;
      const mat=j.materials[primitive.material];
      if(!mat.normalTexture)delete attr.TANGENT;
      if(!mat.normalTexture&&!mat.pbrMetallicRoughness.baseColorTexture)delete attr.TEXCOORD_0;
      if(attr.TANGENT!==undefined){
        const normal=attribute(attr.NORMAL),tangents=attribute(attr.TANGENT);
        for(let i=0,k=0;i<tangents.length;i+=4,k+=3){
          if(Math.hypot(tangents[i],tangents[i+1],tangents[i+2])>.998)continue;
          const x=normal[k],y=normal[k+1],z=normal[k+2];
          const v=Math.abs(y)<.88?[z,0,-x]:[0,-z,y];
          const u=Math.hypot(...v);
          for(let n=0;n<3;n++)tangents[i+n]=v[n]/u;
          tangents[i+3]=tangents[i+3]<0?-1:1;
        }
      }
      mark(attr);
      keep.add(primitive.indices);for(const target of primitive.targets||[])mark(target);
    }
  }
  for(const s of j.skins)keep.add(s.inverseBindMatrices);
  for(const i of j.images)views.add(i.bufferView);
  const remap=new Map(),table=[],mapping=new Map(),list=[];
  j.accessors.forEach((v,i)=>{if(keep.has(i)){
    if(v.sparse){views.add(v.sparse.indices.bufferView);views.add(v.sparse.values.bufferView)}
    if(v.bufferView!==undefined)views.add(v.bufferView);
    remap.set(i,table.push(v)-1);
  }});
  const update=obj=>{for(const key of Object.keys(obj))obj[key]=remap.get(obj[key])};
  for(const mesh of j.meshes)for(const p of mesh.primitives){
    update(p.attributes);p.indices=remap.get(p.indices);
    for(const t of p.targets||[])update(t);
  }
  for(const s of j.skins)s.inverseBindMatrices=remap.get(s.inverseBindMatrices);
  const bin=[];let offset=0;
  j.bufferViews.forEach((v,i)=>{if(views.has(i)){
    const start=v.byteOffset||0;
    bin.push(data.subarray(start,start+v.byteLength));
    v.byteOffset=offset;
    mapping.set(i,list.push(v)-1);
    offset+=v.byteLength;
    const pad=(4-offset%4)%4;
    if(pad){bin.push(Buffer.alloc(pad));offset+=pad}
  }});
  for(const v of table){
    if(v.bufferView!==undefined)v.bufferView=mapping.get(v.bufferView);
    if(v.sparse)for(const node of [v.sparse.indices,v.sparse.values])node.bufferView=mapping.get(node.bufferView);
  }
  for(const i of j.images)i.bufferView=mapping.get(i.bufferView);
  j.bufferViews=list;j.accessors=table;
  return Buffer.concat(bin);
}
