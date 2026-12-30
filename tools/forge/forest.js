import {rng,sin,cos,TAU,PI,box,post,tube,rock,leaf,hoop,save} from './kit.js'
const polar=(p,a,r,y)=>[p[0]+r*sin(a),p[1]+y,p[2]+r*cos(a)]
function strand(p,h,lod){
  const end=polar(p,rng()*TAU,.42,-h)
  const mid=polar(p,rng()*TAU,.37,-h*.47)
  tube('Root',[p,mid,end],.026,.011,5,6)
  for(let j=0;j<(lod?6:19);j++){
    const f=j/(lod?6:19)
    const q=f<.47?p.map((v,k)=>v+(mid[k]-v)*f/.47):mid.map((v,k)=>v+(end[k]-v)*(f-.47)/.53)
    leaf(q,.25,.3,1,j*2.47,2.63,.3,.75)
  }
}
function roots(p,r,lod){
  for(let i=0;i<9;i++){
    const a=i*TAU/9
    const end=polar(p,a,r*(1.5+rng()),-.076)
    tube('Root',[polar(p,a,.26*r,1.46*r),polar(p,a+.25,.61*r,.53*r),polar(p,a,1.15*r,.24*r),
      polar(p,a-.18,1.47*r,.19*r),end],.277*r,.022*r,lod?5:10,lod?5:12)
    if(!lod)tube('Root',[polar(p,a,1.15*r,.25*r),polar(p,a+.15,1.49*r,.19*r),polar(p,a+.31,1.93*r,0)],.105*r,.019,6,6)
  }
}
function canopy(p,a,k,lod){
  const n=lod?7:37
  for(let j=0;j<n;j++){
    const b=j*2.399
    const start=polar(p,b,rng()*.81*k,(rng()-.5)*.94*k)
    const length=(lod?1.9:1.24)*k*(.68+rng()*.49)
    leaf(start,length*.99,length,0,b+a,.5+rng()*2.04,.35*sin(j),.46+rng()*.55)
  }
}
function tree(type,lod){
  const dead=type===2,H=[10,13,8][type],k=H/10,lean=type===1?-1.27:.7
  const base=[0,-.07,0]
  const fork=[lean,H*.52,-.35]
  tube('Bark',[base,[.14,1.17,.05],[-.37,2.4,-.18],[lean*.7,3.84,-.47],fork,[lean*.66,H*.75,.45],[lean*.23,H,.11]],.92*k,.105*k,lod?9:19,lod?8:18)
  roots(base,1.33*k,lod)
  for(let i=0;i<(lod?6:10);i++){
    const a=i*2.4+type
    const anchor=polar(fork,a,.066,(i-3)*.19)
    const joint=polar(anchor,a,.91*k,.6)
    const elbow=polar(anchor,a+.36,2.36*k,1.08*k)
    const end=polar(anchor,a,3.35*k,(2+rng()*2)*k)
    tube('Bark',[anchor,joint,elbow,polar(end,a+3,.73,0),end],.364*k,.043,lod?6:10,lod?6:11)
    for(let j=0;j<(lod?1:3);j++){
      const tip=polar(elbow,a+(j-1)*1.24,2.04*k,(1.15+rng()*1.98)*k)
      tube('Root',[elbow,polar(elbow,a+j,.87,.79),tip],.114*k,.012,5,5)
      if(!dead)canopy(tip,a,k,lod)
      else if(!lod)for(let l=0;l<3;l++)tube('Root',[tip,polar(tip,l+a,.47,.4),polar(tip,l+a,1.13,.71+rng())],.04,.002,4,4)
    }
    if(!dead&&!lod&&i%2===0)strand(elbow,2+rng()*2,lod)
    if(!dead)canopy(end,a,k,lod)
  }
  if(!dead)canopy([lean*.23,H,.11],0,k*1.8,lod)
}
for(const lod of [false,true]){
  const put=(id,collision)=>save('forest/'+id+(lod?'-lod1':''),[],collision)
  for(const [i,id] of ['oak-bent','oak-cathedral','dead-oak'].entries()){
    tree(i,lod)
    await put(id,'Trunk cylinder radius 1.1')
  }
  roots([0,0,0],1.4,lod)
  await put('root-fan')
  tube('Bark',[[-2.79,.32,.15],[-1.7,.5,.04],[0,.45,-.2],[1.85,.34,-.1],[2.8,.2,0]],.54,.32,lod?8:16,12)
  tube('Root',[[0,.43,-.16],[.12,1.1,.1],[-.23,1.46,.31]],.22,.064)
  for(let i=0;i<(lod?4:12);i++)rock('Moss',[-2+rng()*4,.79,-.07],[.42,.14,.24],lod?0:1)
  await put('fallen-oak')
  for(let i=0;i<2;i++){
    for(let j=0;j<=i+1;j++)rock('Stone',[(rng()-.5)*1.1,.18,rng()-.5],[.77+rng(),.61+i*.47,.7+rng()*.63],lod?0:2)
    await put(i?'lichen-crag':'moss-boulder')
  }
  for(const [type,id,count,h] of [[2,'fern',15,.94],[1,'briar',68,1.16],[3,'sedge',72,.52],[0,'sapling',37,1.54]]){
    for(let j=0;j<(lod?Math.ceil(count/3):count);j++){
      const start=[(rng()-.5)*.67,0,(rng()-.5)*.68]
      const a=j*2.399
      const height=(.6+rng()*.56)*h
      if(type===1||type===0){
        const tip=polar(start,a,.44*height,height*.6)
        tube('Wood',[start,tip],.021,.003,4,2)
        for(let k=0;k<(lod?2:6);k++)leaf(tip,.32,.44,type,a+k*2,rng()*2.15)
      }else leaf(start,height*(type===2?.6:.32),height,type,a,.31+rng()*.98)
    }
    await put(id,'None')
  }
  for(let i=0;i<4;i++)strand([i*.42-.63,0,rng()*.32],1.9+rng()*2,lod)
  await put('hanging-ivy','None')
  for(let j=0;j<8;j++)strand([j*.36-1.3,0,.04],.73+rng()*1.4,lod)
  await put('ivy-fringe','None')
  for(let j=0;j<9;j++){
    const x=rng()*.87-.43,z=rng()*.54-.27,h=.09+rng()*.22
    post('Lime',x,h*.5,z,h*.1,h*.15,h,7)
    rock('Cap',[x,h,z],[h*.59,h*.38,h*.59],lod?0:1)
  }
  await put('mushrooms','None')
  for(let j=0;j<(lod?4:9);j++){
    const a=TAU*j/9
    const tip=polar([0,0,0],a,rng()*.47,.31+rng()*.53)
    tube('Moss',[[0,0,0],tip],.023,.012,4,2)
    for(let k=0;k<5;k++)tube('Echo',[tip,polar(tip,TAU*k/5,.073,.114)],.023,.004,4,2)
    leaf([0,0,0],.22,.67,0,a,.7)
  }
  await put('echo-lily','None')
  for(const s of [-1,1]){
    box('Slab',s*1.18,1.38,0,.73,2.76,.86,0,0,0,lod?0:.048)
    for(const y of [.23,2.51,2.74])box('Stone',s*1.18,y,0,.98,.18,1)
    for(let k=0;k<(s>0?5:3);k++){
      const a=(k+.5)*PI/12
      box('Stone',s*1.18*cos(a),2.79+1.18*sin(a),0,.63,.297,.75,0,0,s*a)
    }
    strand([s*1.2,2.9,.49],2,lod)
  }
  hoop('Bronze',[0,3.44,0],.56,.036,0,20)
  await put('ruined-arch','Two side piers, 1.38 m clearance')
}
