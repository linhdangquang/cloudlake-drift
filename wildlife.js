import * as T from './node_modules/three/build/three.module.js'

const {sin,cos,PI}=Math

export function wildlife(scene,stops,glow){
  const birds=new T.Group(),fish=new T.Group()
  const flock=new T.BufferGeometry()
  const wings=new T.BufferAttribute(new Float32Array(9*21*3),3)
  flock.setAttribute('position',wings)
  const silhouettes=new T.Mesh(flock,new T.MeshBasicMaterial({color:0x20262a,side:T.DoubleSide}))
  silhouettes.frustumCulled=false
  birds.add(silhouettes)
  const body=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshStandardMaterial({
    color:0xb9c6b7,roughness:.22,metalness:.32,emissive:0x162230
  }))
  body.scale.set(.32,.095,.07)
  const tail=new T.Mesh(new T.ConeGeometry(.13,.19,4),new T.MeshStandardMaterial({color:0x95563b}))
  tail.rotation.z=-PI/2
  tail.scale.set(1,1,.22)
  tail.position.x=-.33
  fish.add(body,tail)
  const ripple=new T.Mesh(new T.RingGeometry(.96,1,64),new T.MeshBasicMaterial({
    color:0xffeccd,transparent:true,depthWrite:false
  }))
  ripple.rotation.x=-PI/2
  const fireflies=new T.BufferGeometry()
  const motes=new T.BufferAttribute(new Float32Array(stops.length*14*3),3)
  fireflies.setAttribute('position',motes)
  const swarm=new T.Points(fireflies,new T.PointsMaterial({
    size:.32,map:glow,blending:T.AdditiveBlending,transparent:true,depthWrite:false,color:0xffff80
  }))
  swarm.frustumCulled=false
  scene.add(birds,fish,ripple,swarm)
  let jump=-1
  const start=new T.Vector3(),direction=new T.Vector3()
  function update(t,night,pos,heading,speed){
    birds.visible=night<.7
    const a=t*.115-.22
    birds.position.set(29*sin(a),8+1.25*cos(t*.36),-29*cos(a))
    birds.rotation.y=-a+.53
    let k=0
    for(let i=0;i<9;i++){
      const x=-Math.abs(i-4)*1.53,y=sin(i*14+t)*.51,z=(i-4)*1.38
      const flap=sin(t*5.6+i*29)*.37
      wings.setXYZ(k++,x-.39,y-.06,z)
      wings.setXYZ(k++,x+.27,y+.04,z)
      wings.setXYZ(k++,x+.05,y-.075,z)
      for(const side of [-1,1]){
        const elbow=y+.105+flap*.44,span=z+.33*side
        wings.setXYZ(k++,x-.11,y,z)
        wings.setXYZ(k++,x+.1,y,z)
        wings.setXYZ(k++,x+.03,elbow,span)
        wings.setXYZ(k++,x-.11,y,z)
        wings.setXYZ(k++,x+.03,elbow,span)
        wings.setXYZ(k++,x-.12,elbow-.025,span)
        wings.setXYZ(k++,x-.12,elbow-.025,span)
        wings.setXYZ(k++,x+.03,elbow,span)
        wings.setXYZ(k++,x-.21,y+flap,z+.89*side)
      }
    }
    wings.needsUpdate=true
    const cycle=Math.floor(t/10),phase=t%10
    if(cycle!==jump){
      jump=cycle
      const bearing=heading+(cycle%2?-.38:.38)
      const distance=10+Math.max(0,speed)*3
      start.set(pos.x+sin(bearing)*distance,0,pos.z-cos(bearing)*distance)
      direction.set(cos(bearing),0,sin(bearing)).multiplyScalar(cycle%2?1:-1)
    }
    const progress=(phase-2)/1.55
    fish.visible=progress>0&&progress<1
    fish.position.copy(start).addScaledVector(direction,progress*3)
    fish.position.y=4.8*progress*(1-progress)
    fish.rotation.set(0,Math.atan2(-direction.z,direction.x),Math.atan(1.6*(1-2*progress)),'YXZ')
    tail.rotation.y=.36*sin(t*21)
    const landed=progress>=1
    const age=landed?phase-3.55:phase
    ripple.position.copy(start).addScaledVector(direction,landed?3:0)
    ripple.position.y=.018
    ripple.visible=age<2.8
    ripple.scale.setScalar(.13+age*.56)
    ripple.material.opacity=.53*(1-age/2.8)
    swarm.visible=night>.35
    if(swarm.visible){
      swarm.material.opacity=night
      for(let i=0;i<motes.count;i++){
        const [x,z]=stops[i%stops.length]
        motes.setXYZ(i,x+1.66*sin(t*.49+i*3.7),1.05+.77*sin(t*.88+i*7.1),z+1.5*cos(t*.46+i))
      }
      motes.needsUpdate=true
    }
  }
  function inFrame(camera){
    const point=new T.Vector3()
    function visible(p){
      point.copy(p).project(camera)
      return Math.abs(point.x)<.96&&Math.abs(point.y)<.94&&Math.abs(point.z)<1
    }
    let count=0
    if(swarm.visible){
      for(let i=0;i<motes.count;i++){
        point.fromBufferAttribute(motes,i)
        if(point.distanceTo(camera.position)<16&&visible(point))count++
      }
    }
    let inSight=false
    for(let i=0;birds.visible&&i<wings.count;i+=21){
      point.fromBufferAttribute(wings,i).applyMatrix4(birds.matrixWorld)
      if(visible(point)){inSight=true;break}
    }
    return [inSight,fish.visible&&fish.position.y>.15&&visible(fish.position),count>=4]
  }
  return {update,inFrame}
}
