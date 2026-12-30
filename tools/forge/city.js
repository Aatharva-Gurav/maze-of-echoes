import {TAU,PI,cos,sin,rng,box,beam,hoop,poly,rock,post,tube,leaf,save} from './kit.js'
const street=[[0,0,-3],[0,0,3]]
const tile=[...street,[3,0,0],[-3,0,0]]
const facade=[[-3,0,0],[3,0,0]]
const finish=(id,sockets=facade,collision='Solid facade')=>save('city/'+id,sockets,collision)
const stone=()=>['Stone','Lime','Slab','Stone'][Math.floor(rng()*4)]
function wall(x,y,z,w,h,d,rows,cols){
  box('Basalt',x,y+h/2,z,w,h,d)
  for(let i=0;i<rows;i++){
    let u=0
    while(u<w-.01){
      const width=Math.min(w-u,(.84+.32*rng())*w/cols*(u===0&&i%2?.53:1))
      const m=width<.06?'Basalt':i===0&&rng()<.33?'Moss':stone()
      box(m,x-w/2+u+width/2,y+(i+.5)*h/rows,z+d/2,width*.989,h/rows-.015,.016+.12*rng(),0,0,0,width>.25&&rng()<.13?.026:0)
      u+=width
    }
  }
}
function arch(x,y,z,r,t,d,n=8,mat='Lime'){
  for(const s of [-1,1])for(let i=0;i<n;i++){
    const pt=(a,u)=>[s*(u*cos(a)-r),u*sin(a)]
    const a=PI*i/(3*n),b=PI*(i+.99)/(3*n)
    const p=[pt(a,2*r),pt(a,2*r+t),pt(b,2*r+t),pt(b,2*r)]
    poly(i%4?mat:'Slab',s>0?p:p.reverse(),d,[x,y,z])
  }
}
function crown(x,y,z,r,h,open=false){
  if(!open){
    box('Shade',x,y+h*.5,z,2*r,h,.12)
    poly('Shade',[[-r,0],[r,0],[.79*r,.87*r],[0,1.72*r],[-.79*r,.87*r]],.11,[x,y+h,z])
  }
  arch(x,y+h,z+.06,r,.14*r,.31*r)
  for(const s of [-1,1]){
    post('Stone',x+s*1.07*r,y+h/2,z+.06,.1*r,.114*r,h,9)
    for(const v of [0,h])box('Lime',x+s*1.07*r,y+v+.07,z+.07,.31*r,.14,.42*r)
  }
}
function windowBay(x,y,z,r,h){
  crown(x,y,z,r,h)
  for(let i=-2;i<=2;i++){
    const top=h+r*(1.63-.49*Math.abs(i))
    beam('Bronze',[x+i*r*.4,y,z+.07],[x+i*r*.4,y+top,z+.07],.034)
    for(let j=0;j<4;j++)if(rng()>.29)
      box('Glass',x+i*r*.4,y+top*(j+.5)/4,z+.064,r*.352,top*.24,.016)
  }
  hoop('Bronze',[x,y+h+r*.45,z+.12],r*.46,.033)
  for(let k=0;k<5;k++)hoop('Bronze',[x+.244*r*sin(k*TAU/5),y+h+r*(.45+.244*cos(k*TAU/5)),z+.12],r*.158,.022,0,12)
  box('Slab',x,y,z+.053,2.58*r,.132,.65*r)
}
function ivy(x,y,z,h){
  for(let i=0;i<3;i++){
    const a=x+i*.17
    const len=h*(.6+rng()*.4)
    tube('Root',[[a,y,z],[a+.067,y-.42*len,z+.072],[a-.11,y-len,z]],.021,.008,4,5)
    for(let j=0;j<14;j++)leaf([a+.083*sin(j),y-len*j/14,z+.06],.26,.29,1,j,2.64,.16)
  }
}
function road(w=6,d=6){
  box('Basalt',0,-.18,0,w,.27,d)
  const nx=Math.round(w/.48),nz=Math.round(d/.37)
  for(let i=0;i<nz;i++)for(let j=0;j<nx+i%2;j++){
    const x=Math.max(0,j-.5*(i%2)),X=Math.min(nx,j+1-.5*(i%2))
    box('Cobble',((x+X)/2/nx-.5)*w,-.052-rng()*.007,((i+.5)/nz-.5)*d,w/nx*(X-x)-.012,.104,d/nz-.012,0,.038*(rng()-.5))
  }
}
for(const timber of [true,false]){
  wall(0,0,0,5.7,2.77,5.4,7,6)
  box(timber?'Plaster':'Stone',0,4.22,0,5.81,2.96,5.58)
  for(const s of [-1,1]){
    poly('Plaster',[[-2.88,0],[2.88,0],[0,2.73]],.18,[0,5.67,s*2.7])
    for(let j=0;j<7;j++){
      const x=-2.87+j*.955
      const h=2.98+2.7*(1-Math.abs(x/2.87))
      if(timber||j%3===0)box('Timber',x,2.74+h*.5,s*2.81,.157,h,.21)
      box('Wood',s*2.88,4.21,x*.93,.16,2.9,.135)
      if(j%2)box('Shade',s*2.918,4.18,x*.9,.12,1.36,.77)
    }
    for(const y of [2.75,5.66]){
      box('Wood',0,y,2.78*s,5.98,.19,.24)
      box('Timber',s*2.88,y,0,.21,.18,5.68)
    }
    for(let j=0;j<3;j++){
      const z=-2.68+j*1.79
      beam('Wood',[s*2.93,2.88,z],[s*2.93,5.59,z+1.73],.133)
    }
    for(let j=0;j<10;j++)for(let k=0;k<11;k++){
      if(timber&&j>4&&k>=6&&k<=8&&rng()<.73)continue
      box('Slate',s*(j+.5)*.301,8.52-(j+.5)*.305,k*.531-2.657,.46,.084,.53,0,0,-s*.785)
    }
    beam('Timber',[0,8.54,s*2.9],[2.98,5.55,s*2.9],.186)
    beam('Timber',[0,8.54,s*2.9],[-2.98,5.55,s*2.9],.186)
    beam('Timber',[s*2.77,2.81,2.91],[s*.89,5.53,2.91],.142)
    windowBay(s*1.84,.78,2.808,.418,.91)
    windowBay(s*1.41,3.38,2.91,.45,1.01)
    if(s>0||timber)ivy(s*2.21,5.68,2.93,2.58)
  }
  box('Shade',0,1.11,2.803,1.47,2.25,.09)
  for(let k=0;k<7;k++)box('Timber',-.57+k*.19,1.08,2.86,.179,2.14,.083)
  for(const y of [.36,1.72])box('Iron',0,y,2.923,1.36,.081,.04)
  hoop('Bronze',[.388,1.05,2.98],.076,.016)
  box('Wood',0,2.4,2.88,1.82,.17,.24)
  box('Stone',-1.54,7.25,-1.68,.66,3,.87)
  for(let k=0;k<3;k++)box('Slab',-1.54,8.75+k*.17,-1.68,.765,.127,.97)
  await finish(timber?'broken-timber-house':'limestone-house',tile,'6 × 6 m building footprint')
}
for(const corner of [false,true]){
  road()
  for(const s of [-1,1]){
    if(corner&&s===1){
      box('Stone',0,1.44,-2.71,6,2.88,.57)
      box('Lime',0,2.92,-2.71,6,.19,.61)
    }else for(let j=0;j<7;j++){
      box('Stone',s*2.78,1.41,j*.855-2.566,.42,2.82,.849)
      box('Slab',s*2.76,2.867,j*.855-2.566,.48,.12,.849)
      if(j%3===0)box('Moss',s*2.54,.24,j*.855-2.566,.061,.43,.78)
    }
  }
  await finish(corner?'alley-corner':'alley',corner?[street[1],tile[2]]:street,'Walkable channel between parapets')
}
for(const gate of [false,true]){
  const h=gate?4.93:3.03
  crown(0,0,0,2.1,h,true)
  for(const s of [-1,1]){
    box('Slab',s*2.66,h*.5,0,.68,h,.98)
    for(let j=0;j<h*2;j++)box('Stone',s*2.66,.245+j*.49,0,.67,.454,1.04)
    if(gate){
      post('Stone',s*2.61,4.4,0,.39,.39,8.8,8)
      post('Slate',s*2.61,10.12,0,.012,.41,2.64,8)
      ivy(s*2.47,5.1,.61,2.74)
    }
  }
  await finish(gate?'city-gate':'pointed-arch',street,'Open centre, 4.2 m throat')
}
for(let k=0;k<12;k++){
  const a=k*TAU/12,h=7.3+1.28*sin(a)+rng()*1.42
  for(let j=0;j<Math.floor(h/.61);j++)if(j!==8||k%3)
    box(j===0?'Moss':stone(),2.23*sin(a),.305+j*.61,2.23*cos(a),1.215,.6,.58,0,a)
  if(k%3===0)ivy(sin(a)*2.41,h-.8,cos(a)*2.41,2.1)
}
for(let i=0;i<3;i++)hoop('Slab',[0,1.1+i*2.33,0],2.43,.164,PI/2,12)
await finish('ruined-tower',tile,'Tower radius 2.7')
for(let i=-1;i<=1;i+=2){
  for(const s of [-1,1])box('Wood',i*2.49,1.47,s*1.25,.155,2.94,.16)
  beam('Timber',[i*2.49,2.54,1.25],[i*2.49,3.11,-1.25],.16)
  for(let k=0;k<4;k++)box('Wood',0,.81,k*.244+.45,5.36,.088,.224)
}
for(let i=0;i<14;i++){
  if(i===9)continue
  box(i%2?'Banner':'Lime',i*.388-2.522,2.81,.03,.389,.041,3.28,.215)
  poly(i%2?'Banner':'Lime',[[-.192,0],[0,-.21-rng()*.26],[.192,0]],.037,[i*.388-2.522,2.46,1.606])
}
for(let j=0;j<5;j++)box('Timber',0,.09+.167*j,1.26,5.08,.148,.092)
await finish('abandoned-market',facade,'Stall, 5.5 × 3.3 m')
road()
for(const s of [-1,1]){
  for(let j=0;j<9;j++)box('Slab',2.51*s,.34,j*.664-2.66,.5,.68,.647)
  box('Lime',2.51*s,.72,0,.58,.108,6)
  for(let j=0;j<16;j++){
    const a=(j+.5)*PI/16
    box('Stone',2.47*s,-3.27+2.678*sin(a),2.678*cos(a),.72,.65,.564,-a)
  }
}
await finish('stone-bridge',street,'Deck at zero, parapets at ±2.5')
road()
for(const s of [-1,1]){
  for(const a of [-1,1]){
    post('Moss',2.35*s,.25,2.35*a,.373,.453,.5)
    post('Slab',2.35*s,1.12,2.35*a,.263,.32,1.44)
  }
  for(let j=0;j<3;j++)box('Stone',s*1.248,-.38-j*.41,0,2.48,.39,5.85)
}
await finish('flood-court',tile,'Set deck 0.15 m below runtime water level')
const hall=(name,collision='Static')=>save('hall/'+name,facade,collision)
function spire(x,y,z,r,h){
  post('Slate',x,y+h/2,z,.02,r,h,8)
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    beam('Bronze',[x+r*sin(a),y,z+r*cos(a)],[x,y+h,z],r*.049)
  }
  post('Bronze',x,y+h,z,.004,.126,.88,6)
}
wall(0,0,0,6,15,.85,22,6)
windowBay(0,4,.56,1.8,5.8)
for(const y of [.39,3.5,13.7,14.91])box('Lime',0,y,0,6,.21,1.31)
for(const s of [-1,1]){
  box('Slab',s*2.68,7.5,.51,.58,15,.99)
  spire(s*2.68,15,.49,.45,2.8)
  ivy(s*2.34,13.7,1,4.6)
}
await hall('window-wall')
for(const s of [-1,1]){
  wall(s*4.39,0,0,3.22,14,1.36,20,4)
  windowBay(s*4.38,5,.8,1,4)
  for(let j=0;j<5;j++){
    const r=2.14+j*.144
    arch(0,4.7,.89-j*.144,r,.16,.31,14,j===2?'Bronze':'Stone')
    post('Lime',s*r,2.35,.89-j*.144,.1,.14,4.7)
  }
  for(let j=0;j<7;j++){
    const x=s*(3.4+.36*j)
    tube('Root',[[x,9,.85],[x+s*.27,6,.81],[x-s*.49,3,.9],[x,.52,1.43],[x-s*.91,.04,2.76]],.041,.27,9,16)
  }
  ivy(s*3.69,6,1.22,3.2)
  spire(s*4.41,14,0,1.53,5.7)
  if(s>0)poly('Stone',[[0,9.29],[2.8,4.71],[2.8,14],[0,14]],1.14,[0,0,0])
  if(s<0)poly('Stone',[[0,9.29],[-2.8,4.71],[-2.8,14],[0,14]],1.14)
}
for(let k=0;k<12;k++){
  const a=k*PI/6
  hoop('Bronze',[1.01*sin(a),11.7+1.01*cos(a),.76],.566,.058)
}
hoop('Lime',[0,11.7,.76],1.68,.15)
await hall('grand-entrance','12 m frontage, open centre')
post('Basalt',0,10,0,2.63,2.92,20,8)
for(let i=0;i<8;i++){
  const a=i*PI/4
  post('Stone',2.66*sin(a),10,2.66*cos(a),.31,.36,20,8)
  spire(2.66*sin(a),20,2.66*cos(a),.51,4.74)
}
for(const y of [.5,5,13,19,20])post('Lime',0,y,0,3,3,.41,8)
windowBay(0,7,2.81,1,3)
spire(0,20,0,2.68,10)
await hall('bell-tower')
for(let j=0;j<12;j++){
  box('Stone',0,-.1*(j+1),.25+j*.5,11.96,.2*(j+1),.5)
  for(const s of [-1,1])box('Slab',5.52*s,.42-.2*j,.25+j*.5,.79,1.25,.52)
}
await hall('processional-stairs','Top landing at origin, descends 2.4 m toward +Z')
post('Slab',0,6.21,0,.52,.68,12.42,16)
for(let i=0;i<12;i++)post('Stone',.58*sin(i*PI/6),6, .58*cos(i*PI/6),.116,.15,11.73)
for(const y of [.21,.64,.88,11.19,11.46,11.73,12.1])post('Lime',0,y,0,.96,.91,.208)
for(const y of [.79,5.87,11.32])hoop('Bronze',[0,y,0],.76,.052,PI/2)
await hall('cluster-column')
for(let i=0;i<6;i++)for(let j=0;j<6;j++)box('Slab',i-2.5,-.101,j-2.5,.994,.202,.994,0,0,0,.016)
for(const r of [1.82,2.31,2.41])hoop('Bronze',[0,0,0],r,.021,PI/2,64)
for(let j=0;j<24;j++){
 const a=j*PI/12
 for(const s of [-1,1])beam('Bronze',[1.88*sin(a),.012,1.88*cos(a)],[2.24*sin(a+s*.077),.012,2.24*cos(a+s*.077)],.024)
}
await hall('engraved-floor','Walkable')
for(const s of [-1,1]){
 box('Slate',s*6,18.5,0,13.97,.42,6,0,0,-s*.524)
 for(const z of [-2.83,0,2.83])beam('Wood',[0,21.78,z],[s*12,14.83,z],.37)
}
for(const s of [-1,1])tube('Slab',[[s*10,11.79,0],[s*9,14.85,0],[s*6,17.44,0],[0,20.95,0]],.39,.25,8,14)
await hall('vault-roof','24 m span, 6 m deep')
for(let i=0;i<9;i++){
 const x=(i-4)*.65
 if(i===6)continue
 box('Slab',x,0,0,.638,.4,2.56-rng()*.63)
 post('Lime',x,.63,.8,.109,.158,1.17,8)
 if(i<5)box('Stone',x,1.23,.8,.651,.19,.33)
}
await hall('broken-gallery')
box('Bronze',0,0,0,3.24,.113,.113)
for(let j=0;j<17;j++){
 const h=4.8+rng()*.62-.014*(8-j)**2
 box(j===8?'Bronze':'Banner',(j-8)*.16,-h/2,.074*sin(j*1.58),.172,h,.09)
}
hoop('Bronze',[0,-2,.16],.69,.034)
await hall('torn-standard','Suspend from crossbar')
post('Slab',0,.55,0,.76,.89,1.1,8)
post('Stone',0,2.16,0,.42,.69,2.14,12)
for(let j=0;j<15;j++)tube('Stone',[[.61*sin(j*.419),1.04,.61*cos(j*.419)],[.3*sin(j*.419),2.39,.34*cos(j*.419)],[.48*sin(j*.419),3.18,.4*cos(j*.419)]],.116,.091)
rock('Stone',[0,3.28,0],[.72,.39,.44],2)
rock('Stone',[0,3.74,0],[.34,.47,.39],2)
rock('Basalt',[0,3.72,.24],[.237,.312,.18])
tube('Stone',[[-.49,3.19,0],[-.72,2.55,.16],[-.32,2.48,.54]],.258,.176)
rock('Stone',[.64,2.93,.09],[.23,.31,.29])
ivy(-.46,3.47,.39,1.37)
await hall('broken-effigy')
for(const [m,r,w] of [['Slab',4.64,.41],['Bronze',4.19,.112],['Echo',4,.04],['Bronze',3.73,.07]])hoop(m,[0,4.28,0],r,w,0,72)
for(let j=0;j<32;j++){
 const a=j*PI/16
 box('Bronze',4.58*sin(a),4.28+4.58*cos(a),0,.25,1.03,.88,0,0,-a)
 box('Echo',4.58*sin(a),4.28+4.58*cos(a),.46,.075,.58,.039,0,0,-a)
}
await hall('last-portal','Add dynamic portal surface at Y 4.28')
poly('Slab',[[-12,0],[12,0],[0,6.93]],.64)
for(let i=0;i<8;i++){
  const a=i*PI/4
  hoop('Bronze',[.86*sin(a),2.58+.86*cos(a),.38],.64,.062)
}
hoop('Lime',[0,2.58,.39],1.68,.17)
await hall('gable')
