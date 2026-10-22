/** Preserve Figma contours, holes, strokes and painted gradients as mesh data. */
import fs from 'node:fs';
import { DOMParser as XMLParser } from '@xmldom/xmldom';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { ShapeGeometry, Matrix3, Vector3, Color, SRGBColorSpace } from 'three';

// SVGLoader only needs tag queries; no browser or rendering automation is used.
globalThis.DOMParser = class {
  parseFromString(source, type) {
    const doc = new XMLParser().parseFromString(source, type);
    // Figma exports shared contours as <use> elements. Expand them in place so
    // SVGLoader sees the painted instance, rather than a path inside <defs>.
    const references = new Map(Array.from(doc.getElementsByTagName('*')).filter(node => node.hasAttribute('id')).map(node => [node.getAttribute('id'), node]));
    const instances = Array.from(doc.getElementsByTagName('use'));
    for (const instance of instances) {
      const href = instance.getAttribute('xlink:href') || instance.getAttribute('href');
      const original = references.get(href?.slice(1));
      if (!original) continue;
      const expanded = original.cloneNode(true);
      expanded.removeAttribute('id');
      for (const attribute of Array.from(instance.attributes)) {
        if (!['xlink:href', 'href'].includes(attribute.name)) expanded.setAttribute(attribute.name, attribute.value);
      }
      instance.parentNode.replaceChild(expanded, instance);
    }
    // Masks only clip the source's contour strokes; they are not model parts.
    if (instances.length) for (const mask of Array.from(doc.getElementsByTagName('mask'))) mask.parentNode.removeChild(mask);
    const visit = node => {
      node.querySelectorAll = query => {
        const tags = query.split(',').map(s => s.trim());
        return Array.from(node.getElementsByTagName('*')).filter(el => tags.includes(el.nodeName));
      };
      for (const child of Array.from(node.childNodes || [])) if (child.nodeType === 1) visit(child);
    };
    visit(doc);
    return doc;
  }
};
const keys=process.argv.slice(2).length ? process.argv.slice(2) : ['work','work-activity','project','referrals','community-briefcase','community','growth','domain-expert'];
const colorCache=new Map();
function color(c) {
  if (!colorCache.has(c)) {const rgb=new Color().setStyle(c).getRGB(new Color(),SRGBColorSpace);colorCache.set(c,[rgb.r,rgb.g,rgb.b]);}
  return colorCache.get(c);
}
function subdivide(geometry,limit=13) {
  const p=geometry.attributes.position.array, ix=geometry.index?.array || Array.from({length:p.length/3},(_,i)=>i);
  const points=Array.from({length:p.length/3},(_,i)=>[p[3*i],p[3*i+1]]);
  let faces=[];for(let i=0;i<ix.length;i+=3)faces.push([ix[i],ix[i+1],ix[i+2]]);
  const mids=new Map(),mid=(a,b)=>{const key=[Math.min(a,b),Math.max(a,b)].join(':');if(mids.has(key))return mids.get(key);const id=points.length;points.push([(points[a][0]+points[b][0])/2,(points[a][1]+points[b][1])/2]);mids.set(key,id);return id;};
  for(let pass=0;pass<7;pass++) {
    let changed=false,next=[];
    for(const [a,b,c] of faces) {
      const edges=[[a,b,c],[b,c,a],[c,a,b]].map(([a,b,c])=>({a,b,c,l:Math.hypot(points[a][0]-points[b][0],points[a][1]-points[b][1])})).sort((a,b)=>b.l-a.l);
      const e=edges[0];
      if(e.l>limit){const m=mid(e.a,e.b);next.push([e.a,m,e.c],[m,e.b,e.c]);changed=true;}else next.push([a,b,c]);
    }
    faces=next;if(!changed)break;
  }
  // Close adaptive T junctions before bending onto a solid. A straight SVG
  // edge can become a crease in 3D, so adjacent triangles must share vertices.
  for(let pass=0;pass<20;pass++) {
    let changed=false,next=[];
    for(const [a,b,c] of faces) {
      let split=false;
      for(const [x,y,z] of [[a,b,c],[b,c,a],[c,a,b]]) {
        const m=mids.get([Math.min(x,y),Math.max(x,y)].join(':'));
        if(m!==undefined){next.push([x,m,z],[m,y,z]);split=changed=true;break;}
      }
      if(!split)next.push([a,b,c]);
    }
    faces=next;if(!changed)break;
  }
  return {points,faces};
}
function painter(path,paint,opacity) {
  const transformInverse=path.userData.transform.clone().invert();
  const id=paint.match(/^url\(#(.+)\)$/)?.[1],gradient=path.userData.gradients[id];
  if(!gradient){const rgb=color(paint);return p=>[...rgb,opacity];}
  const inverse=gradient.gradientTransform?.clone().invert() || new Matrix3();
  const stops=gradient.stops.map(s=>({...s,rgb:color(s.color)}));
  return p=>{
    const v=new Vector3(p[0],p[1],1).applyMatrix3(transformInverse).applyMatrix3(inverse);
    let t;
    if(gradient.type==='radialGradient')t=Math.hypot(v.x-gradient.cx,v.y-gradient.cy)/gradient.r;
    else {const dx=gradient.x2-gradient.x1,dy=gradient.y2-gradient.y1;t=((v.x-gradient.x1)*dx+(v.y-gradient.y1)*dy)/(dx*dx+dy*dy);}
    t=Math.max(0,Math.min(1,t));
    let a=stops[0],b=stops.at(-1);
    if(t<=a.offset)b=a;
    else if(t>=b.offset)a=b;
    else for(let i=1;i<stops.length;i++)if(t<=stops[i].offset){a=stops[i-1];b=stops[i];break;}
    const f=b.offset===a.offset?0:(t-a.offset)/(b.offset-a.offset);
    return [...a.rgb.map((v,i)=>v+(b.rgb[i]-v)*f),(a.opacity+(b.opacity-a.opacity)*f)*opacity];
  };
}
function splitGradientStops(data,path,paint) {
  const id=paint.match(/^url\(#(.+)\)$/)?.[1],g=path.userData.gradients[id];
  if(!g || g.type!=='linearGradient')return;
  const a=path.userData.transform.clone().invert(),b=g.gradientTransform?.clone().invert()||new Matrix3();
  const dx=g.x2-g.x1,dy=g.y2-g.y1;
  const t=(x,y)=>{const p=new Vector3(x,y,1).applyMatrix3(a).applyMatrix3(b);return ((p.x-g.x1)*dx+(p.y-g.y1)*dy)/(dx*dx+dy*dy);};
  const c=t(0,0),ax=t(1,0)-c,ay=t(0,1)-c;
  for(const stop of g.stops){
    const next=[];
    for(const face of data.faces){
      const values=face.map(i=>ax*data.points[i][0]+ay*data.points[i][1]+c-stop.offset);
      if(Math.min(...values)>=-1e-8 || Math.max(...values)<=1e-8){next.push(face);continue;}
      for(const sign of [-1,1]){
        const polygon=[];
        for(let j=0;j<3;j++){
          const i=face[j],k=face[(j+1)%3],vi=values[j]*sign,vk=values[(j+1)%3]*sign;
          if(vi>=0)polygon.push(i);
          if((vi>=0)!==(vk>=0)){const f=vi/(vi-vk);polygon.push(data.points.length);data.points.push(data.points[i].map((v,n)=>v+(data.points[k][n]-v)*f));}
        }
        for(let j=1;j<polygon.length-1;j++)next.push([polygon[0],polygon[j],polygon[j+1]]);
      }
    }
    data.faces=next;
  }
}
function clipViewBox(data,width,height) {
  for(const [axis,edge,sign] of [[0,0,1],[0,width,-1],[1,0,1],[1,height,-1]]){
    const next=[];
    for(const face of data.faces){
      const polygon=[];
      for(let j=0;j<3;j++){
        const i=face[j],k=face[(j+1)%3],vi=(data.points[i][axis]-edge)*sign,vk=(data.points[k][axis]-edge)*sign;
        if(vi>=0)polygon.push(i);
        if((vi>=0)!==(vk>=0)){const f=vi/(vi-vk);polygon.push(data.points.length);data.points.push(data.points[i].map((v,n)=>v+(data.points[k][n]-v)*f));}
      }
      for(let j=1;j<polygon.length-1;j++)next.push([polygon[0],polygon[j],polygon[j+1]]);
    }
    data.faces=next;
  }
}
fs.mkdirSync('.artifacts/vector-models',{recursive:true});
for(const key of keys) {
  const source=fs.readFileSync(`assets/art-${key}.svg`,'utf8');
  const oldWarn=console.warn;console.warn=()=>{};
  const {paths,xml}=new SVGLoader().parse(source);console.warn=oldWarn;
  const primitives=[],summary=[];
  paths.forEach((path,index)=>{
    const node=path.userData.node,style=path.userData.style;
    // Figma's doubled contour strokes are clipped to one side by a mask.
    // Preserve their visible width when those masks become solid surfaces.
    if (node.hasAttribute('mask') && style.strokeWidth) style.strokeWidth *= .5;
    for(let el=node.parentNode;el?.nodeType===1;el=el.parentNode)if(['mask','clipPath','defs'].includes(el.nodeName))return;
    let opacity=1,blur=0,multiply=false;
    for(let el=node;el?.nodeType===1;el=el.parentNode){
      if(el.hasAttribute('opacity'))opacity*=Number(el.getAttribute('opacity'));
      multiply ||= /mix-blend-mode:\s*multiply/.test(el.getAttribute('style')||'');
      if(el.hasAttribute('filter')){const id=el.getAttribute('filter').match(/#([^)]*)/)?.[1];const filter=xml.ownerDocument.getElementById(id);const gaussian=filter?.getElementsByTagName('feGaussianBlur')?.[0];blur=Number(gaussian?.getAttribute('stdDeviation')||0);}
    }
    const allPoints=path.subPaths.flatMap(p=>p.getPoints(8));
    const bounds=[Math.min(...allPoints.map(p=>p.x)),Math.min(...allPoints.map(p=>p.y)),Math.max(...allPoints.map(p=>p.x)),Math.max(...allPoints.map(p=>p.y))];
    summary.push({index,bounds:bounds.map(v=>+v.toFixed(1)),fill:style.fill,stroke:style.stroke,blur,multiply});
    const add=(geometry,paint,alpha,type,contours=[])=>{
      const data=subdivide(geometry,type==='stroke'?25:12);
      splitGradientStops(data,path,paint);
      const [, ,width,height]=xml.getAttribute('viewBox').split(/\s+/).map(Number);
      clipViewBox(data,width,height);
      const shade=painter(path,paint,opacity*alpha);
      primitives.push({index,type,blur,multiply,contours,...data,colors:data.points.map(shade)});
      geometry.dispose();
    };
    if(style.fill && style.fill!=='none') {
      const shapes=path.toShapes();
      if(shapes.length)add(new ShapeGeometry(shapes,8),style.fill,style.fillOpacity,'fill',shapes.flatMap(shape=>{const p=shape.extractPoints(8);return [p.shape,...p.holes].map(loop=>loop.map(p=>[p.x,p.y]));}));
    }
    if(style.stroke && style.stroke!=='none' && style.strokeWidth>0) {
      for(const sub of path.subPaths){const geometry=SVGLoader.pointsToStroke(sub.getPoints(8),style,5);if(geometry)add(geometry,style.stroke,style.strokeOpacity,'stroke');}
    }
  });
  fs.writeFileSync(`.artifacts/vector-models/${key}.json`,JSON.stringify({key,viewBox:xml.getAttribute('viewBox').split(/\s+/).map(Number),primitives}));
  fs.writeFileSync(`.artifacts/vector-models/${key}-indices.json`,JSON.stringify(summary,null,2));
  console.log(key,paths.length,'paths',primitives.reduce((s,p)=>s+p.faces.length,0),'triangles');
}
