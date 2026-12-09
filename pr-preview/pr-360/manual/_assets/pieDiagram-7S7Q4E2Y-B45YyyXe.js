import{t as e}from"./chunk-JWPE2WC7-Dvromuk6.js";import{Fn as t,Ft as n,It as r,Mn as i,P as a,Qt as o,an as s,cn as c,in as l,rn as u,sn as d,tn as f,vn as p,vt as m,xn as h,xt as g,yn as _,z as v}from"./mermaid.core-BlH7KVaN.js";import{t as y}from"./ordinal-BDEzSJ7C.js";import{t as b}from"./arc-BXyQP3Xo.js";import{n as x}from"./mermaid-parser.core-BaNe3Cjn.js";function S(e,t){return t<e?-1:t>e?1:t>=e?0:NaN}function C(e){return e}function w(){var e=C,t=S,i=null,a=r(0),o=r(n),s=r(0);function c(r){var c,l=(r=g(r)).length,u,d,f=0,p=Array(l),m=Array(l),h=+a.apply(this,arguments),_=Math.min(n,Math.max(-n,o.apply(this,arguments)-h)),v,y=Math.min(Math.abs(_)/l,s.apply(this,arguments)),b=y*(_<0?-1:1),x;for(c=0;c<l;++c)(x=m[p[c]=c]=+e(r[c],c,r))>0&&(f+=x);for(t==null?i!=null&&p.sort(function(e,t){return i(r[e],r[t])}):p.sort(function(e,n){return t(m[e],m[n])}),c=0,d=f?(_-l*b)/f:0;c<l;++c,h=v)u=p[c],x=m[u],v=h+(x>0?x*d:0)+b,m[u]={data:r[u],index:c,value:x,startAngle:h,endAngle:v,padAngle:y};return m}return c.value=function(t){return arguments.length?(e=typeof t==`function`?t:r(+t),c):e},c.sortValues=function(e){return arguments.length?(t=e,i=null,c):t},c.sort=function(e){return arguments.length?(i=e,t=null,c):i},c.startAngle=function(e){return arguments.length?(a=typeof e==`function`?e:r(+e),c):a},c.endAngle=function(e){return arguments.length?(o=typeof e==`function`?e:r(+e),c):o},c.padAngle=function(e){return arguments.length?(s=typeof e==`function`?e:r(+e),c):s},c}var T=u.pie,E={sections:new Map,showData:!1,config:T},D=E.sections,O=E.showData,k=structuredClone(T),A={getConfig:t(()=>structuredClone(k),`getConfig`),clear:t(()=>{D=new Map,O=E.showData,o()},`clear`),setDiagramTitle:h,getDiagramTitle:c,setAccTitle:_,getAccTitle:s,setAccDescription:p,getAccDescription:l,addSection:t(({label:e,value:t})=>{if(t<0)throw Error(`"${e}" has invalid value: ${t}. Negative values are not allowed in pie charts. All slice values must be >= 0.`);D.has(e)||(D.set(e,t),i.debug(`added new section: ${e}, with value: ${t}`))},`addSection`),getSections:t(()=>D,`getSections`),setShowData:t(e=>{O=e},`setShowData`),getShowData:t(()=>O,`getShowData`)},j=t((t,n)=>{e(t,n),n.setShowData(t.showData),t.sections.map(n.addSection)},`populateDb`),M={parse:t(async e=>{let t=await x(`pie`,e);i.debug(t),j(t,A)},`parse`)},N=t(e=>`
  .pieCircle{
    stroke: ${e.pieStrokeColor};
    stroke-width : ${e.pieStrokeWidth};
    opacity : ${e.pieOpacity};
  }
  .pieCircle.highlighted{
    scale: 1.05;
    opacity: 1;
  }
  .pieCircle.highlightedOnHover:hover{
    transition-duration: 250ms;
    scale: 1.05;
    opacity: 1;
  }
  .pieOuterCircle{
    stroke: ${e.pieOuterStrokeColor};
    stroke-width: ${e.pieOuterStrokeWidth};
    fill: none;
  }
  .pieTitleText {
    text-anchor: middle;
    font-size: ${e.pieTitleTextSize};
    fill: ${e.pieTitleTextColor};
    font-family: ${e.fontFamily};
  }
  .slice {
    font-family: ${e.fontFamily};
    fill: ${e.pieSectionTextColor};
    font-size:${e.pieSectionTextSize};
    // fill: white;
  }
  .legend text {
    fill: ${e.pieLegendTextColor};
    font-family: ${e.fontFamily};
    font-size: ${e.pieLegendTextSize};
  }
`,`getStyles`),P=t(e=>{let t=[...e.values()].reduce((e,t)=>e+t,0),n=[...e.entries()].map(([e,t])=>({label:e,value:t})).filter(e=>e.value/t*100>=1);return w().value(e=>e.value).sort(null)(n)},`createPieArcs`),F={parser:M,db:A,renderer:{draw:t((e,t,n,r)=>{i.debug(`rendering pie chart
`+e);let o=r.db,s=d(),c=a(o.getConfig(),s.pie),l=m(t),u=l.append(`g`);u.attr(`transform`,`translate(225,225)`);let{themeVariables:p}=s,[h]=v(p.pieOuterStrokeWidth);h??=2;let g=c.legendPosition,_=c.textPosition,x=c.donutHole>0&&c.donutHole<=.9?c.donutHole:0,S=b().innerRadius(x*185).outerRadius(185),C=b().innerRadius(185*_).outerRadius(185*_),w=u.append(`g`);w.append(`circle`).attr(`cx`,0).attr(`cy`,0).attr(`r`,185+h/2).attr(`class`,`pieOuterCircle`);let T=o.getSections(),E=P(T),D=[p.pie1,p.pie2,p.pie3,p.pie4,p.pie5,p.pie6,p.pie7,p.pie8,p.pie9,p.pie10,p.pie11,p.pie12],O=0;T.forEach(e=>{O+=e});let k=E.filter(e=>(e.data.value/O*100).toFixed(0)!==`0`),A=y(D).domain([...T.keys()]);w.selectAll(`mySlices`).data(k).enter().append(`path`).attr(`d`,S).attr(`fill`,e=>A(e.data.label)).attr(`class`,e=>{let t=`pieCircle`;return c.highlightSlice===`hover`?t+=` highlightedOnHover`:c.highlightSlice===e.data.label&&(t+=` highlighted`),t}),w.selectAll(`mySlices`).data(k).enter().append(`text`).text(e=>(e.data.value/O*100).toFixed(0)+`%`).attr(`transform`,e=>`translate(`+C.centroid(e)+`)`).style(`text-anchor`,`middle`).attr(`class`,`slice`);let j=u.append(`text`).text(o.getDiagramTitle()).attr(`x`,0).attr(`y`,-200).attr(`class`,`pieTitleText`),M=[...T.entries()].map(([e,t])=>({label:e,value:t})),N=u.selectAll(`.legend`).data(M).enter().append(`g`).attr(`class`,`legend`);N.append(`rect`).attr(`width`,18).attr(`height`,18).style(`fill`,e=>A(e.label)).style(`stroke`,e=>A(e.label)),N.append(`text`).attr(`x`,22).attr(`y`,14).text(e=>o.getShowData()?`${e.label} [${e.value}]`:e.label);let F=Math.max(...N.selectAll(`text`).nodes().map(e=>e?.getBoundingClientRect().width??0)),I=450,L=490,R=M.length*22;switch(g){case`center`:N.attr(`transform`,(e,t)=>{let n=22*M.length/2,r=-F/2-22,i=t*22-n;return`translate(`+r+`,`+i+`)`});break;case`top`:I+=R,N.attr(`transform`,(e,t)=>`translate(${-F/2-22}, ${t*22-185})`),w.attr(`transform`,()=>`translate(0, ${R+22})`);break;case`bottom`:I+=R,N.attr(`transform`,(e,t)=>{let n=-F/2-22,r=t*22- -207;return`translate(`+n+`,`+r+`)`});break;case`left`:L+=22+F,N.attr(`transform`,(e,t)=>{let n=22*M.length/2;return`translate(-207,`+(t*22-n)+`)`}),w.attr(`transform`,()=>`translate(${F+18+4}, 0)`);break;default:L+=22+F,N.attr(`transform`,(e,t)=>{let n=22*M.length/2;return`translate(216,`+(t*22-n)+`)`})}let z=j.node()?.getBoundingClientRect().width??0,B=225-z/2,V=225+z/2,H=Math.min(0,B),U=Math.max(L,V)-H;l.attr(`viewBox`,`${H} 0 ${U} ${I}`),f(l,I,U,c.useMaxWidth)},`draw`)},styles:N};export{F as diagram};