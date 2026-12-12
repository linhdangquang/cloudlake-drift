import * as T from './node_modules/three/build/three.module.js'

let seed=1547
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}
const field=Float32Array.from({length:512*512},random)
const mix=(a,b,t)=>a+(b-a)*t
const ease=x=>x*x*(3-2*x)
const clamp=x=>Math.min(1,Math.max(0,x))
function noise(x,y,period=512,vertical=512){
  const i=Math.floor(x),j=Math.floor(y)
  const a=i&(period-1),b=(i+1)&(period-1),c=(j&(vertical-1))*512,d=((j+1)&(vertical-1))*512
  const f=ease(x-i)
  return mix(mix(field[c+a],field[c+b],f),mix(field[d+a],field[d+b],f),ease(y-j))
}
function texture(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  return new T.CanvasTexture(canvas)
}
export function materialMap(timber){
  return texture(512,512,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x),data=image.data
      if(timber){
        const u=x+23*noise(x/62,y/155)+4*noise(x/14,y/67)
        const grain=113+68*noise(u/23,y/144)+58*noise(u/2,y/48)
          -49*Math.pow(.5+.5*Math.sin(u*.65+noise(u/8,y/64)*2),7)-random()*30
        data[i]=grain
        data[i+1]=grain*.726
        data[i+2]=grain*.51
      }else{
        data[i]=255*noise(x/8,y/8,64,64)
        data[i+1]=255*noise(x/8+23,y/8+31,64,64)
        data[i+2]=255*field[i/4]
      }
      data[i+3]=255
    }
    ctx.putImageData(image,0,0)
  })
}

// Bake fine cloud detail and its sun-facing gradient into a seamless noise tile.
export function atmosphere(){
  const map=texture(1024,1024,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h),data=image.data
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x)
      const u=x+85*noise(x/128,y/128,8,8)
      const v=y+46*noise(x/64+19,y/64,16,16)
      let density=0,weight=.42
      for(let size=128;size>=2;size/=2){
        density+=weight*noise(u/size,v/size+37,w/size,h/size)
        weight*=.59
      }
      data[i]=255*density
      data[i+1]=255*noise(x/16,y/16,64,64)
      data[i+2]=255*noise(x/4,y/4,256,256)
      data[i+3]=255
    }
    ctx.putImageData(image,0,0)
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

export function reflectionsMap(){
  const map=texture(512,256,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,0,h)
    for(const [y,color] of [[0,'#5e82a4'],[.39,'#fff3d9'],[.46,'#ebc798'],[.49,'#293943'],[.58,'#65828a'],[.74,'#392319'],[1,'#1d100e']]){
      gradient.addColorStop(y,color)
    }
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#fff9d3'
    ctx.fillRect(115,78,16,58)
  })
  map.mapping=T.EquirectangularReflectionMapping
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Project successive ridges into a circular skyline once, from far to near.
export function landscape(){
  return texture(8192,1024,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h),pixels=image.data
    const previous=new Float32Array(w),row=new Float32Array(w)
    const peaks=new Float32Array(w)
    for(let x=0;x<w;x++){
      const angle=(x/w-.5)*2*Math.PI
      peaks[x]=125+260*noise(x/512,19,16)+210*noise(x/256,76,32)
      if(Math.abs(angle)<1.05){
        const profile=Math.max(592-1190*Math.abs(angle-.32),494-800*Math.abs(angle-.55),
          384-840*Math.abs(angle-.08),495-750*Math.abs(angle+.84),135)
        peaks[x]=mix(profile,peaks[x],ease(clamp((Math.abs(angle)-.7)/.35)))
      }
    }
    for(let z=0;z<430;z++){
      for(let x=0;x<w;x++){
        const drift=(noise(x/256,37,32)-.5)*Math.min(z,150)
        const u=x+drift+62*noise(x/128,z/135,64),v=z*.9
        let height=peaks[Math.round(x+drift+w)%w]-z*1.36
        for(let size=256;size>=2;size/=2){
          const n=noise(u/size,v/size+61,Math.min(512,w/size))
          height+=size*.68*(.49-Math.abs(2*n-1))
        }
        row[x]=height
      }
      let shadow=0
      for(let x=0;x<w;x++){
        const high=row[x],low=previous[x]
        shadow=Math.max(high,shadow-.49)
        if(high<0||high>=low&&z)continue
        const dx=(row[(x+1)%w]-row[(x+w-1)%w])*.5,dz=z?low-high:2
        const slope=Math.hypot(dx,dz)
        const light=clamp((dx+.35-dz*.19)/Math.hypot(slope,1))
        const snow=clamp((high-300)/128+1.3-slope*.74+noise(x/16,z/16)*1.2)
        const haze=.14+clamp(.57-high*.0012-z*.00045)
        const shade=(light*.68+.32)*(1-.89*clamp((shadow-high)/14))
        const r=mix(mix(36,151,snow)+shade*163,196,haze)
        const g=mix(mix(51,174,snow)+shade*93,199,haze)
        const b=mix(mix(76,199,snow)+shade*39,199,haze)
        const end=z?low|0:high|0
        for(let y=Math.max(0,high|0);y<=end;y++){
          const i=4*((h-1-y)*w+x),grain=random()*12-6
          pixels[i]=r+grain
          pixels[i+1]=g+grain
          pixels[i+2]=b+grain
          pixels[i+3]=255
        }
      }
      previous.set(row)
    }
    ctx.putImageData(image,0,0)
    for(let layer=0;layer<4;layer++){
      const base=[[107,126,142],[68,94,108],[36,64,72],[15,36,40]][layer]
      for(let x=0;x<w;x++){
        const angle=(x/w-.5)*Math.PI*2
        const valley=clamp((Math.abs(angle+.12+Math.sin(layer*3.6)*.29)-.13*layer)*1.5)
        const height=(1-layer*.22)*(33+valley*(85+219*noise(x/512,layer+7,16))
          +noise(x/128,layer,64)*55+noise(x/32,layer,256)*15)
        const [r,g,b]=base
        ctx.fillStyle=`rgb(${r},${g},${b})`
        ctx.fillRect(x,h-height,1,height)
        for(let y=height;y>0;y-=5+layer*2){
          const size=(4+layer*9)*(.45+random())
          const shade=(noise(x/28,y/28)-.5)*39+random()*24-9
          ctx.fillStyle=`rgb(${r+shade},${g+shade},${b+shade*.65})`
          for(let k=0;k<size;k+=1.3){
            const radius=.3+k*(.02+.13*random())
            ctx.fillRect(x-radius,h-y-size+k,radius*2,1.65)
          }
        }
      }
    }
  })
}

function pine(){
  const map=texture(256,768,(ctx,w,h)=>{
    ctx.translate(w/2,0)
    ctx.fillStyle='#423529'
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.lineTo(-5,h)
    ctx.lineTo(5,h)
    ctx.fill()
    for(let i=0;i<98;i++){
      const y=685-i*6.94+random()*10
      const length=(4+Math.pow(y/690,.81)*114)*(.29+.71*random())*(i%2?-1:1)
      const shade=random()*23+(length<0?16:0)+9*(1-y/690)
      const drop=random()*.58+.15
      for(let k=0;k<Math.abs(length);k+=1.6){
        const f=k/Math.abs(length)
        const x=f*length,b=y+k*(drop-.43*f)
        ctx.fillStyle='#292b1e'
        ctx.fillRect(x,b,2,2)
        const twig=(1-f*.65)*(3+random()*21)
        const value=shade*(.45+.86*f)+random()*15
        ctx.fillStyle=`rgb(${value*.87},${value+10},${value*.85+10})`
        for(let j=0;j<twig;j+=1.5){
          ctx.fillRect(x+Math.sign(length)*j*.33+random()*4,b+j-6,1+random()*3,2+random()*4)
        }
      }
    }
  })
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function islands(){
  const group=new T.Group()
  const trees=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({map:pine(),alphaTest:.4,side:T.DoubleSide}),600)
  const stone=new T.IcosahedronGeometry(1,2)
  const coords=stone.attributes.position,colors=[]
  for(let i=0;i<coords.count;i++){
    const x=coords.getX(i),y=coords.getY(i),z=coords.getZ(i)
    const scale=.91+.23*noise(4*x+z,4*y-z)
    coords.setXYZ(i,x*scale,y*scale,z*scale)
    const value=.24+1.1*noise(x*21+y,z*21)
    colors.push(value,value*1.07,value*1.17)
  }
  stone.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  stone.computeVertexNormals()
  const granite=texture(512,512,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h)
    for(let i=0;i<w*h;i++){
      const x=i%w,y=Math.floor(i/w)
      const value=64+noise(x/16,y/8)*116+noise(x/4,y/3)*58+random()*46
      image.data.set([value,value,value,255],4*i)
    }
    ctx.putImageData(image,0,0)
  })
  granite.colorSpace=T.SRGBColorSpace
  const rocks=new T.InstancedMesh(stone,new T.MeshLambertMaterial({map:granite,vertexColors:true}),600)
  trees.count=rocks.count=0
  group.add(trees,rocks)
  const obj=new T.Object3D()
  const centers=[[26,-36],[-32,-30],[37,15],[-20,39],[-43,-1],[8,45]]
  for(const [cx,cz] of centers){
    for(let i=0;i<100;i++){
      const a=random()*Math.PI*2,r=i?.54+random()*.57:0
      obj.position.set(cx+7.3*r*Math.cos(a),i?-.08:-.36,cz+4.1*r*Math.sin(a))
      const size=i?.28+random()*(1.75-r):1
      obj.scale.set(i?size:7,i?size*(1.3-r)+.19:1.68,i?size:4)
      obj.rotation.set(0,i?random():0,i?random()*.44:0)
      obj.updateMatrix()
      rocks.setMatrixAt(rocks.count,obj.matrix)
      rocks.setColorAt(rocks.count++,new T.Color(i?0x9b9285:0x596148).multiplyScalar(.45+.8*random()))
    }
    for(let i=0;i<50;i++){
      const x=random()*2-1,z=random()*2-1
      const height=1.1+(1-Math.abs(x)*.7)*random()*(cx>0?10:14)
      obj.position.set(cx+4.9*x,height*.5+.34,cz+2.1*z)
      obj.scale.set(height*(.27+random()*.23),height,1)
      const angle=random()*Math.PI
      for(const offset of [0,Math.PI/2]){
        obj.rotation.set(0,angle+offset,0)
        obj.updateMatrix()
        trees.setMatrixAt(trees.count,obj.matrix)
        trees.setColorAt(trees.count++,new T.Color(0xffffff).multiplyScalar(.6+random()*.9))
      }
    }
  }
  return group
}
