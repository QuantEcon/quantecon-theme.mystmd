import{t as e}from"./chunk-JWPE2WC7-B_SPrWBH.js";import{$t as t,En as n,Ft as r,It as i,P,Wt as o,Xt as s,Yt as c,Zt as l,dn as u,en as d,pn as f,qt as p,un as m,vt as h,wn as g,xt as _,z}from"./mermaid.core-DTzWNauD.js";import{t as y}from"./ordinal-BDEzSJ7C.js";import{t as b}from"./arc-DPyHlS2O.js";import{n as x}from"./mermaid-parser.core-DmRjFZ5s.js";function S(e,t){return t<e?-1:t>e?1:t>=e?0:NaN}function C(e){return e}var w=c.pie,T={sections:new Map,showData:!1,config:w},E=T.sections,D=T.showData,O=structuredClone(w),k={getConfig:n(()=>structuredClone(O),`getConfig`),clear:n(()=>{E=new Map,D=T.showData,o()},`clear`),setDiagramTitle:f,getDiagramTitle:d,setAccTitle:u,getAccTitle:l,setAccDescription:m,getAccDescription:s,addSection:n(({label:e,value:t})=>{if(t<0)throw Error(`"${e}" has invalid value: ${t}. Negative values are not allowed in pie charts. All slice values must be >= 0.`);E.has(e)||(E.set(e,t),g.debug(`added new section: ${e}, with value: ${t}`))},`addSection`),getSections:n(()=>E,`getSections`),setShowData:n(e=>{D=e},`setShowData`),getShowData:n(()=>D,`getShowData`)},A=n((t,n)=>{e(t,n),n.setShowData(t.showData),t.sections.map(n.addSection)},`populateDb`),j={parse:n(async e=>{let t=await x(`pie`,e);g.debug(t),A(t,k)},`parse`)},M=n(e=>`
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
`,`getStyles`),N=n(e=>{let t=[...e.values()].reduce((e,t)=>e+t,0),n=[...e.entries()].map(([e,t])=>({label:e,value:t})).filter(e=>e.value/t*100>=1);return function(){var e=C,t=S,n=null,P=i(0),o=i(r),s=i(0);function c(i){var c,l=(i=_(i)).length,u,d,f=0,p=Array(l),m=Array(l),h=+P.apply(this,arguments),g=Math.min(r,Math.max(-r,o.apply(this,arguments)-h)),z,y=Math.min(Math.abs(g)/l,s.apply(this,arguments)),b=y*(g<0?-1:1),x;for(c=0;c<l;++c)(x=m[p[c]=c]=+e(i[c],c,i))>0&&(f+=x);for(t==null?n!=null&&p.sort(function(e,t){return n(i[e],i[t])}):p.sort(function(e,n){return t(m[e],m[n])}),c=0,d=f?(g-l*b)/f:0;c<l;++c,h=z)u=p[c],x=m[u],z=h+(x>0?x*d:0)+b,m[u]={data:i[u],index:c,value:x,startAngle:h,endAngle:z,padAngle:y};return m}return c.value=function(t){return arguments.length?(e=typeof t==`function`?t:i(+t),c):e},c.sortValues=function(e){return arguments.length?(t=e,n=null,c):t},c.sort=function(e){return arguments.length?(n=e,t=null,c):n},c.startAngle=function(e){return arguments.length?(P=typeof e==`function`?e:i(+e),c):P},c.endAngle=function(e){return arguments.length?(o=typeof e==`function`?e:i(+e),c):o},c.padAngle=function(e){return arguments.length?(s=typeof e==`function`?e:i(+e),c):s},c}().value(e=>e.value).sort(null)(n)},`createPieArcs`),a={parser:j,db:k,renderer:{draw:n((e,n,r,i)=>{g.debug(`rendering pie chart
`+e);let o=i.db,s=t(),c=P(o.getConfig(),s.pie),l=h(n),u=l.append(`g`);u.attr(`transform`,`translate(225,225)`);let{themeVariables:d}=s,[f]=z(d.pieOuterStrokeWidth);f??=2;let m=c.legendPosition,_=c.textPosition,x=c.donutHole>0&&c.donutHole<=.9?c.donutHole:0,S=b().innerRadius(x*185).outerRadius(185),C=b().innerRadius(185*_).outerRadius(185*_),w=u.append(`g`);w.append(`circle`).attr(`cx`,0).attr(`cy`,0).attr(`r`,185+f/2).attr(`class`,`pieOuterCircle`);let T=o.getSections(),E=N(T),D=[d.pie1,d.pie2,d.pie3,d.pie4,d.pie5,d.pie6,d.pie7,d.pie8,d.pie9,d.pie10,d.pie11,d.pie12],O=0;T.forEach(e=>{O+=e});let k=E.filter(e=>(e.data.value/O*100).toFixed(0)!==`0`),A=y(D).domain([...T.keys()]);w.selectAll(`mySlices`).data(k).enter().append(`path`).attr(`d`,S).attr(`fill`,e=>A(e.data.label)).attr(`class`,e=>{let t=`pieCircle`;return c.highlightSlice===`hover`?t+=` highlightedOnHover`:c.highlightSlice===e.data.label&&(t+=` highlighted`),t}),w.selectAll(`mySlices`).data(k).enter().append(`text`).text(e=>(e.data.value/O*100).toFixed(0)+`%`).attr(`transform`,e=>`translate(`+C.centroid(e)+`)`).style(`text-anchor`,`middle`).attr(`class`,`slice`);let j=u.append(`text`).text(o.getDiagramTitle()).attr(`x`,0).attr(`y`,-200).attr(`class`,`pieTitleText`),M=[...T.entries()].map(([e,t])=>({label:e,value:t})),a=u.selectAll(`.legend`).data(M).enter().append(`g`).attr(`class`,`legend`);a.append(`rect`).attr(`width`,18).attr(`height`,18).style(`fill`,e=>A(e.label)).style(`stroke`,e=>A(e.label)),a.append(`text`).attr(`x`,22).attr(`y`,14).text(e=>o.getShowData()?`${e.label} [${e.value}]`:e.label);let F=Math.max(...a.selectAll(`text`).nodes().map(e=>e?.getBoundingClientRect().width??0)),I=450,L=490,R=M.length*22;switch(m){case`center`:a.attr(`transform`,(e,t)=>{let n=22*M.length/2,r=-F/2-22,i=t*22-n;return`translate(`+r+`,`+i+`)`});break;case`top`:I+=R,a.attr(`transform`,(e,t)=>`translate(${-F/2-22}, ${t*22-185})`),w.attr(`transform`,()=>`translate(0, ${R+22})`);break;case`bottom`:I+=R,a.attr(`transform`,(e,t)=>{let n=-F/2-22,r=t*22- -207;return`translate(`+n+`,`+r+`)`});break;case`left`:L+=22+F,a.attr(`transform`,(e,t)=>{let n=22*M.length/2;return`translate(-207,`+(t*22-n)+`)`}),w.attr(`transform`,()=>`translate(${F+18+4}, 0)`);break;default:L+=22+F,a.attr(`transform`,(e,t)=>{let n=22*M.length/2;return`translate(216,`+(t*22-n)+`)`})}let v=j.node()?.getBoundingClientRect().width??0,B=225-v/2,V=225+v/2,H=Math.min(0,B),U=Math.max(L,V)-H;l.attr(`viewBox`,`${H} 0 ${U} ${I}`),p(l,I,U,c.useMaxWidth)},`draw`)},styles:M};export{a as diagram};