import * as T from './node_modules/three/build/three.module.js'
import {landscape,materialMap,islands,atmosphere,reflectionsMap} from './nature.js'
import {wildlife} from './wildlife.js'

const $ = s => document.querySelector(s)
const canvas = $('canvas'), scene = new T.Scene(), camera = new T.PerspectiveCamera(58,1,.025,800)
const {sin,cos,PI} = Math, clamp = T.MathUtils.clamp
let timer
function message(text) {
  clearTimeout(timer)
  $('#notice').textContent=text
  $('#notice').style.opacity=1
  timer=setTimeout(()=>$('#notice').style.opacity=0,3000)
}
const gl=canvas.getContext('webgl2',{antialias:true})
if(!gl) $('#notice').textContent='Hãy bật tăng tốc đồ họa WebGL 2 và tải lại trang.'
const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
const mirror=new T.WebGLRenderTarget(1,1)
const screenSize=new T.Vector2()
mirror.texture.colorSpace=T.SRGBColorSpace
renderer.setClearColor(0,0)
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.fov=camera.aspect<1?73:58
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,2100/innerWidth))
  renderer.setSize(innerWidth,innerHeight)
  renderer.getDrawingBufferSize(screenSize)
  mirror.setSize(Math.ceil(screenSize.x*.55),Math.ceil(screenSize.y*.55))
  if($('dialog[open]'))draw()
}
onresize=resize
resize()
const alps=landscape(),water=materialMap(false),wood=materialMap(true)
const clouds=atmosphere(),environment=reflectionsMap()
alps.wrapS=T.RepeatWrapping
water.wrapS=water.wrapT=T.RepeatWrapping
wood.colorSpace=T.SRGBColorSpace
wood.wrapS=wood.wrapT=T.RepeatWrapping
wood.repeat.set(.62,1.3)
function mesh(parent,g,m,x=0,y=0,z=0){
  const obj=new T.Mesh(g,m)
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
const time={value:0}
const night={value:0}
let moonlit=false
const stops=[[3,-8],[-6,-16],[-19,-9],[-16,7],[-4,16],[13,13],[22,-1],[17,-17]]
const reflections=stops.map(([x,z])=>new T.Vector3(x,z,1))
const sky=mesh(scene,new T.SphereGeometry(440,48,32),new T.ShaderMaterial({
  side:T.BackSide, uniforms:{alps:{value:alps},water:{value:water},time,lightsOnLake:{value:reflections},
    reflection:{value:mirror.texture},screenSize:{value:screenSize},night,clouds:{value:clouds}},
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
  varying vec3 ray;
  uniform sampler2D alps, water, reflection, clouds;
  uniform vec2 screenSize;
  uniform float time,night;
  uniform vec3 lightsOnLake[8];
  vec3 lightDirection(){
    return normalize(vec3(-.34,.173+.145*night,-1.));
  }
  vec3 mountain(vec3 d,float blur){
    float u=atan(d.x,-d.z)/6.2831853+.5;
    float v=asin(clamp(d.y,0.,1.))*1.4;
    vec4 ridge=textureLod(alps,vec2(u,v),blur);
    float s=length(d-lightDirection());
    vec3 glow=mix(vec3(1.,.53,.212),vec3(.13,.24,.41),night)*(.66*exp(-s*4.6)+.62*exp(-s*16.));
    vec3 rock=ridge.rgb*mix(vec3(1.),vec3(.22,.31,.47),night);
    if(ridge.a>.999){
      if(v<.28){
        float mist=textureLod(clouds,vec2(u*6.+time*.0018,v*3.2),blur+1.).r;
        float bank=exp(-abs(v-.034-.029*mist)*29.)*smoothstep(.31,.72,mist);
        rock=mix(rock,mix(vec3(.94,.815,.67),vec3(.35,.5,.69),night),bank*.38);
      }
      return rock+glow;
    }
    float haze=exp(-d.y*3.6);
    vec3 skyColor=mix(vec3(.105,.32,.55),vec3(1.,.811,.61),haze);
    vec2 q=d.xz/(d.y+.1)*.205+vec2(time*.0017,0.);
    float cloud=texture2D(clouds,q).r*.78+texture2D(clouds,q*2.41).r*.22;
    float rim=cloud-texture2D(clouds,q+vec2(.006,.012)).r;
    vec3 vapor=mix(vec3(1.,.818,.658),vec3(.56,.57,.64),smoothstep(.52,.74,cloud));
    skyColor=mix(skyColor,vapor+rim*.48,smoothstep(.426,.64,cloud)*.92);
    if(night>0.){
      vec2 grid=vec2(u*896.,v*110.);
      float id=textureLod(water,(floor(grid)+.5)/512.,0.).b;
      vec2 jitter=.66*(fract(id*vec2(73.,219.))-.5);
      float star=(1.-smoothstep(.015,.16,length(fract(grid)-.5+jitter)))*smoothstep(.935,1.,id);
      vec3 dusk=mix(vec3(.016,.035,.105),vec3(.23,.36,.53),haze);
      dusk+=vec3(.6,.78,1.)*(star*(.8+.2*sin(time*1.9+id*745.))+.12*cloud*cloud);
      skyColor=mix(skyColor,dusk,night);
    }
    float radius=.014+.01*night;
    float lunar=textureLod(clouds,d.xy*10.,3.).r;
    float disk=1.-smoothstep(radius,radius+.0015,s);
    skyColor=mix(skyColor,mix(vec3(1.9,1.65,1.35),vec3(.42,.52,.65)+lunar*.52,night),disk);
    return mix(skyColor,rock,ridge.a)+glow;
  }
  void main(){
    vec3 d=normalize(ray);
    float h=-d.y;
    vec3 shore=vec3(0.);
    if(h<.022)shore=mountain(vec3(d.x,abs(d.y),d.z),.1);
    if(h<=.003){gl_FragColor=vec4(shore,1.);return;}
    vec2 p=cameraPosition.xz+d.xz*cameraPosition.y/h;
    vec2 t=vec2(time*.011,time*.018);
    vec2 swell=texture2D(water,p*.028+t*.36).xy-.5;
    vec2 a=p+vec2(.07,.14)*swell;
    vec2 n=.38*swell+.76*(texture2D(water,a*vec2(.052,.169)+t).xy-.5);
    n+=.53*(texture2D(water,mat2(.13,-.11,.07,.33)*a-t*1.21).xy-.5);
    n+=.33*(texture2D(water,a*vec2(.29,.65)+t.yx*1.56).xy-.5);
    n+=.18*(texture2D(water,a*vec2(.56,1.9)-t*2.).xy-.5);
    n+=.095*(texture2D(water,a*vec2(1.6,4.1)+t*3.3).xy-.5);
    n*=vec2(.85,1.48);
    vec3 normal=normalize(vec3(n.x,17.,n.y));
    vec3 r=reflect(d,normal);
    r.y=abs(r.y);
    vec3 c=mountain(r,1.85);
    vec4 reflected=texture2D(reflection,gl_FragCoord.xy/screenSize+n*vec2(.012,.046));
    c=mix(c,pow(reflected.rgb,vec3(.455)),reflected.a);
    float f=pow(1.-max(0.,dot(-d,normal)),3.8);
    vec3 deep=mix(vec3(.018,.155,.189),vec3(.009,.033,.073),night)+.03*n.x;
    c=mix(deep,c*vec3(.95,.987,1.),.24+.75*f);
    float s=length(r-lightDirection());
    float sparkle=exp(-s*s*3100.)*1.62+exp(-s*24.)*.38;
    c+=mix(vec3(1.,.71,.32),vec3(.49,.7,1.),night)*sparkle;
    for(int i=0;i<8;i++){
      vec3 light=lightsOnLake[i];
      vec2 delta=light.xy-p;
      float along=dot(delta,d.xz);
      float across=dot(delta,vec2(d.z,-d.x));
      float dist=max(.01,length(light.xy-cameraPosition.xz));
      if(abs(across)>1.+.22*dist || abs(along)>1.+dist)continue;
      float ripple=across+n.x*.09*dist;
      float glow=exp(-abs(ripple)*9.-abs(along/dist-.16+n.y*.25)*9.);
      c+=vec3(1.,.55,.12)*glow*light.z;
      c*=1.-.72*exp(-dot(delta,delta)*8.);
    }
    gl_FragColor=vec4(mix(shore,c,smoothstep(.003,.022,h)),1.);
  }`
}))
// The depth plane clips the submerged hull while the sky shader draws its reflection field.
mesh(scene,new T.PlaneGeometry(700,700),new T.MeshBasicMaterial({colorWrite:false})).rotation.x=-PI/2
sky.renderOrder=-1
const daylight=new T.HemisphereLight(0xffede1,0x6c8999,1.4)
scene.add(daylight)
const sun=new T.DirectionalLight(0xffd69a,2.6)
sun.position.set(-5,3,-9)
scene.add(sun)
const shore=islands(),mirrorScene=new T.Scene(),inverted=shore.clone()
scene.add(shore)
inverted.scale.y=-1
const reflectedSun=sun.clone()
reflectedSun.position.y*=-1
const reflectedDaylight=daylight.clone()
mirrorScene.add(inverted,reflectedDaylight,reflectedSun)
function updateLighting(dt){
  const n=night.value=clamp(night.value+(moonlit?dt:-dt)*.55,0,1)
  sun.intensity=reflectedSun.intensity=2.6-2.18*n
  daylight.intensity=reflectedDaylight.intensity=1.4-1.15*n
  sun.color.setRGB(1-.65*n,.67-.14*n,.33+.67*n)
  reflectedSun.color.copy(sun.color)
  daylight.color.setRGB(1-.58*n,.85-.25*n,.77+.23*n)
  reflectedDaylight.color.copy(daylight.color)
  shore.children[0].material.color.setRGB(1-.9*n,1-.8*n,1-.63*n)
  brass.envMapIntensity=.87-.64*n
  bronze.envMapIntensity=.69-.46*n
  glass.envMapIntensity=1.15-.7*n
}
const boat=new T.Group()
scene.add(boat)
const timber=color=>new T.MeshStandardMaterial({map:wood,color,side:T.DoubleSide,
  bumpMap:wood,bumpScale:.0015,roughness:.56})
const rail=timber(0xc8a27c), hull=timber(0x906a52), floor=timber(0x875943)
const brass=new T.MeshStandardMaterial({color:0xc38a46,metalness:.86,roughness:.27,envMap:environment,envMapIntensity:.87})
const bronze=new T.MeshStandardMaterial({color:0x654431,metalness:.79,roughness:.34,envMap:environment,envMapIntensity:.69})
const box=new T.BoxGeometry()
function plank(group,material,x,y,z,w,h,l){
  const o=mesh(group,box,material,x,y,z)
  o.scale.set(w,h,l)
  return o
}
const width=z=>.65*(1-(z/2.65)**2)
function tube(group,points,r,mat){
  const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),64,r,14)
  if(mat===rail){
    const uv=geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i)*4)
  }
  return mesh(group,geometry,mat)
}
for(const sign of [-1,1]){
  const edge=(z,h)=>new T.Vector3(sign*width(z)*(.78+.22*h),.09+h*.32+.14*(z/2.65)**4,z)
  for(let row=0;row<4;row++){
    const verts=[],uv=[],indices=[]
    for(let i=0;i<=60;i++){
      const z=5.3*(i/60-.5),a=i*2
      for(const h of [row/4,(row+1)/4-.005]){
        verts.push(...edge(z,h).toArray())
        uv.push(h+row*.36,i/18)
      }
      if(i)indices.push(a-2,a-1,a,a,a-1,a+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    mesh(boat,g,hull)
  }
  for(const [h,r,m] of [[1,.047,rail],[.78,.012,brass],[.08,.026,rail]]){
    tube(boat,Array.from({length:31},(_,i)=>edge(5.3*(i/30-.5),h)),r,m)
  }
  for(let z=-2.4;z<2.5;z+=.48){
    const rib=plank(boat,rail,sign*(width(z)*.89-.018),.25+.14*(z/2.65)**4,z,.04,.32,.054)
    rib.rotation.z=-sign*.22*width(z)/.32
  }
}
const bottom=new T.Shape()
bottom.moveTo(0,-2.65)
for(let i=0;i<=60;i++){
  const z=5.3*(i/60-.5)
  bottom.lineTo(width(z)*.8,z)
}
for(let i=60;i>=0;i--){
  const z=5.3*(i/60-.5)
  bottom.lineTo(-width(z)*.8,z)
}
mesh(boat,new T.ShapeGeometry(bottom),floor,0,.091).rotation.x=-PI/2
for(let i=-4;i<=4;i++){
  plank(boat,floor,i*.108,.09,0,.105,.035,5.3*Math.sqrt(1-(Math.abs(i)+.5)*.108/.51))
}
for(const z of [-1.57,-.28,1.55]){
  for(const off of [-.077,.077]){
    const seat=plank(boat,rail,0,.342,z+off,.15,.044,width(z+off)*1.83)
    seat.rotation.y=PI/2
    for(const s of [-1,1])mesh(boat,new T.SphereGeometry(.014,10,6),brass,s*width(z+off)*.8,.357,z+off)
  }
}
const rope=new T.MeshStandardMaterial({color:0xb58a56})
for(let i=0;i<7;i++){
  const ring=mesh(boat,new T.TorusGeometry(.092+i*.007,.011,8,48),rope,.02*sin(i),.124+i*.017,-1.14)
  ring.rotation.x=PI/2+.04*cos(i)
}
const glass=new T.MeshStandardMaterial({color:0xffe6c7,envMap:environment,envMapIntensity:1.15,
  roughness:.12,metalness:.5,transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide})
function lathe(material,profile){
  const shape=profile.map(([x,y])=>new T.Vector2(x*.001,y*.001))
  return mesh(boat,new T.LatheGeometry(shape,48),material,0,.365,-1.57)
}
lathe(bronze,[[1,0],[96,0],[99,5],[99,9],[93,12],[90,15],[87,37],[80,44],[53,51],[48,56],[1,56]])
lathe(brass,[[1,54],[71,54],[76,58],[75,63],[47,66],[35,74],[22,74],[20,82],[1,82]])
lathe(glass,[[46,65],[68,78],[77,101],[78,126],[65,184],[56,216],[55,231]])
lathe(bronze,[[1,218],[79,218],[87,223],[86,228],[75,231],[55,242],[50,252],[49,268],[58,271],[59,275],[40,284],[22,289],[1,289]])
for(const [r,y] of [[96,11],[85,36],[71,64],[84,226],[51,252],[56,275]]){
  mesh(boat,new T.TorusGeometry(r*.001,.0027,8,48),brass,0,.365+y*.001,-1.57).rotation.x=PI/2
}
for(const sign of [-1,1]){
  tube(boat,[[.075,.03],[.107,.074],[.104,.203],[.088,.248],[.042,.257]].map(
    ([x,y])=>new T.Vector3(x*sign,y+.365,-1.57)),.011,bronze)
  tube(boat,[[.07,.061,.027],[.043,.096,.067],[-.033,.18,.057],[-.061,.219,.02]].map(
    ([x,y,z])=>new T.Vector3(x*sign,y+.365,z-1.57)),.0023,brass)
}
mesh(boat,new T.TorusGeometry(.037,.004,8,32),bronze,0,.686,-1.57)
const flame=lathe(new T.MeshBasicMaterial({color:0xffefac}),[[1,82],[12,88],[16,103],[13,117],[4,139],[1,154]])
const lamp=new T.PointLight(0xff952f,.48,1.6)
lamp.position.set(0,.59,-1.57)
boat.add(lamp)
const glow=document.createElement('canvas')
glow.width=glow.height=128
const ctx=glow.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
gradient.addColorStop(0,'#ffdf94')
gradient.addColorStop(.24,'#ff982966')
gradient.addColorStop(1,'#ff741000')
ctx.fillStyle=gradient
ctx.fillRect(0,0,128,128)
const glowMap=new T.CanvasTexture(glow)
const animals=wildlife(scene,stops,glowMap)
function halo(parent,y,z,size){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:glowMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  sprite.position.set(0,y,z)
  sprite.scale.set(size,size,1)
  parent.add(sprite)
  return sprite
}
const aura=halo(boat,.486,-1.55,.58)
aura.renderOrder=1
halo(boat,.479,-1.55,.235).renderOrder=2
const contact=mesh(boat,new T.PlaneGeometry(.38,.29),
  new T.MeshBasicMaterial({map:glowMap,color:0x000000,transparent:true,opacity:.96,depthWrite:false}),0,.3645,-1.57)
contact.rotation.x=-PI/2
const lights=stops.map(([x,z])=>{
  const g=new T.Group()
  g.position.set(x,0,z)
  scene.add(g)
  mesh(g,new T.CylinderGeometry(.32,.19,.13,12),rail,0,.06)
  const paper=new T.MeshBasicMaterial({color:0xffb562})
  mesh(g,new T.CylinderGeometry(.156,.13,.35,8),paper,0,.3)
  for(let i=0;i<10;i++){
    const a=i*PI/5
    const petal=mesh(g,new T.SphereGeometry(1,12,8),new T.MeshStandardMaterial({color:0xffbe82}),.222*sin(a),.19,.222*cos(a))
    petal.scale.set(.088,.024,.18)
    petal.rotation.order='YXZ'
    petal.rotation.set(-.45,a,0)
  }
  const shine=halo(g,.31,0,1.55)
  return {g,paper,shine,lit:false,side:0}
})
console.assert(lights.length===8 && stops.every(([x,z])=>Math.hypot(x,z)<32))
let heading=0,look=0,pitch=-.065,speed=0,auto=false,target=null,score=0,hidden=false
const keys=new Set(),dialog=$('dialog')
const journal=$('#journal')
const viewer=$('#viewer')
viewer.querySelector('button').onclick=()=>viewer.close()
const pages=[...journal.querySelectorAll('article')]
function showPhoto(page,url){
  const img=new Image()
  img.alt=page.querySelector('b').textContent
  img.src=url
  const zoom=document.createElement('button')
  zoom.className='zoom'
  zoom.title='Xem ảnh '+img.alt
  zoom.append(img)
  zoom.onclick=()=>{
    const large=viewer.querySelector('img')
    large.src=url
    large.alt=img.alt
    viewer.showModal()
  }
  page.firstElementChild.replaceWith(zoom)
  page.querySelector('small').textContent='Chạm để xem ảnh'
  $('#total').textContent=`${journal.querySelectorAll('img').length} / ${pages.length}`
}
for(const [i,page] of pages.entries()){
  try{
    const url=localStorage.getItem(`ho-may:photo:${i}`)
    if(url?.startsWith('data:image/jpeg;base64,'))showPhoto(page,url)
  }catch{
    break
  }
}
const scale=$('#scale')
for(let i=-18;i<=90;i++){
  const tick=document.createElement('span')
  if(i%9===0){
    tick.textContent=['N','NE','E','SE','S','SW','W','NW'][(i/9+8)%8]
    tick.className='major'
  }
  tick.style.left=i*16+'px'
  scale.append(tick)
}
let centering=false
function centerView(){
  look=Math.atan2(sin(look),cos(look))
  centering=true
}
function drift(on){
  auto=on
  $('#drift').ariaPressed=String(on)
  target=null
  if(on)centerView()
}
function hide(){
  hidden=!hidden
  $('#hud').style.opacity=hidden?0:1
  $('#hud').inert=hidden
}
$('#hide').onclick=hide
function toggleNight(){
  moonlit=!moonlit
  $('#night').ariaPressed=String(moonlit)
  message(moonlit?'Đêm trăng':'Hoàng hôn')
}
$('#night').onclick=toggleNight
$('#drift').onclick=()=>drift(!auto)
function openPanel(panel){
  keys.clear()
  drag=null
  panel.showModal()
}
$('#help').onclick=()=>openPanel(dialog)
$('#book').onclick=()=>openPanel(journal)
journal.querySelector(':scope > button').onclick=()=>journal.close()
dialog.querySelector('button').onclick=()=>dialog.close()
$('#full').onclick=async()=>{
  try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}
  catch{message('Trình duyệt không hỗ trợ toàn màn hình.')}
}
function capture(){
  draw()
  const subjects=animals.inFrame(camera)
  const found=pages.filter((page,i)=>subjects[i]&&!page.querySelector('img'))
  let status='Đã chụp ảnh Hồ Mây'
  if(found.length){
    const thumb=document.createElement('canvas')
    const ratio=Math.min(1,720/Math.max(canvas.width,canvas.height))
    thumb.width=canvas.width*ratio
    thumb.height=canvas.height*ratio
    thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height)
    const url=thumb.toDataURL('image/jpeg',.87)
    status='Nhật ký: '+found.map(page=>page.querySelector('b').textContent).join(', ')
    if(journal.querySelectorAll('img').length+found.length===pages.length){
      status='Bạn đã chụp đủ 3 loài! Mở nhật ký để xem ảnh.'
    }
    for(const page of found){
      showPhoto(page,url)
      try{
        localStorage.setItem(`ho-may:photo:${pages.indexOf(page)}`,url)
      }catch{
        status='Trình duyệt chỉ giữ nhật ký đến khi tải lại trang.'
      }
    }
  }
  const a=document.createElement('a')
  a.download='Ho-May.png'
  a.href=canvas.toDataURL()
  a.click()
  message(status)
}
$('#photo').onclick=capture
let audio
$('#sound').onclick=async()=>{
  if(!audio){
    audio=new AudioContext()
    const buffer=audio.createBuffer(2,audio.sampleRate*12,audio.sampleRate)
    for(let c=0;c<2;c++){
      const data=buffer.getChannelData(c)
      let sample=0
      for(let i=0;i<data.length;i++){
        sample=.983*sample+.017*(Math.random()*2-1)
        data[i]=sample*(.42+.16*sin(PI*6*i/data.length+c)+.1*sin(PI*22*i/data.length))
      }
    }
    const src=audio.createBufferSource()
    src.buffer=buffer
    src.loop=true
    src.connect(audio.destination)
    src.start()
    await audio.resume()
  }else if(audio.state==='running')await audio.suspend()
  else await audio.resume()
  const on=audio.state==='running'
  $('#sound').ariaPressed=String(on)
  $('#sound').title=on?'Tắt âm thanh':'Bật âm thanh'
  $('#waves').setAttribute('d',on?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 5 5m0-5-5 5')
}
onkeydown=e=>{
  if(dialog.open||journal.open||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='KeyJ'&&!e.repeat)openPanel(journal)
  if(e.code==='KeyP'&&!e.repeat)capture()
  if(e.code==='KeyH'&&!e.repeat)hide()
  if(e.code==='KeyN'&&!e.repeat)toggleNight()
  if(e.code==='KeyR'&&!e.repeat)centerView()
  if(/^(Key[WASD]|Arrow)/.test(e.code)){
    drift(false)
    keys.add(e.code)
  }
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();drag=null}
let drag
const pointerRay=new T.Raycaster()
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  centering=false
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,look,pitch}
}
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  look=drag.look-(e.clientX-drag.x)*.004
  pitch=clamp(drag.pitch+(e.clientY-drag.y)*.004,-1.06,.84)
}
canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null}
canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<7){
    if(hidden)hide()
    else{
      pointerRay.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
      const d=pointerRay.ray.direction
      if(d.y<0&&!pointerRay.intersectObject(boat,true).some(hit=>hit.object.isMesh)){
        drift(false)
        target=camera.position.clone().addScaledVector(d,-camera.position.y/d.y)
        target.y=0
        if(target.length()>32)target.setLength(32)
        centerView()
      }
    }
  }
  drag=null
}
const pos=boat.position
let next=0,last=performance.now()
function draw(){
  renderer.setRenderTarget(mirror)
  renderer.render(mirrorScene,camera)
  renderer.setRenderTarget(null)
  renderer.render(scene,camera)
}
function frame(now){
  const dt=Math.min(.08,(now-last)/1000)
  last=now
  if(dialog.open||journal.open)return
  const t=time.value+=dt
  const flicker=.05*sin(11*t)+.026*sin(21*t)+.02*sin(6*t)
  flame.scale.y=1+flicker
  flame.position.y=.365-flicker*.082
  lamp.intensity=.48+flicker
  aura.material.opacity=.91+flicker
  if(night.value!==Number(moonlit))updateLighting(dt)
  if(centering){
    const amount=1-Math.exp(-4*dt)
    look-=look*amount
    pitch+=(-.065-pitch)*amount
    if(Math.abs(look)+Math.abs(pitch+.065)<.001)centering=false
  }
  const down=(a,b)=>Number(keys.has(a)||keys.has(b))
  let throttle=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')
  heading+=(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'))*dt*1.15
  if(auto||target){
    const goal=auto?{x:stops[next][0],z:stops[next][1]}:target
    const dx=goal.x-pos.x,dz=goal.z-pos.z
    const angle=Math.atan2(dx,-dz)-heading
    heading+=clamp(Math.atan2(sin(angle),cos(angle)),-dt*.78,dt*.78)
    const distance=Math.hypot(dx,dz)
    throttle=Math.max(0,cos(angle))*(auto?.48:Math.min(.93,distance*.22))
    if(distance<(auto?2.85:.35)){
      if(auto)next=(next+1)%lights.length
      else target=null
    }
  }
  speed+=(throttle*3-speed)*dt*2
  pos.x+=sin(heading)*speed*dt
  pos.z-=cos(heading)*speed*dt
  pos.y=0
  if(pos.length()>32){
    pos.setLength(32)
  }
  pos.y=.012*sin(t*1.6)
  boat.rotation.set(.009*sin(t*1.2),-heading,.017*sin(t*.88),'YXZ')
  camera.position.copy(pos)
  camera.position.y+=1.18
  camera.rotation.set(pitch,-heading-look,.003*sin(t*.88),'YXZ')
  sky.position.copy(camera.position)
  animals.update(t,night.value,pos,heading,speed)
  for(const [i,l] of lights.entries()){
    const p=l.g.position
    p.y=.013*sin(t*2+i)
    l.g.rotation.y=t*.09+i
    const [x,z]=stops[i],distance=Math.hypot(pos.x-x,pos.z-z)
    const lateral=(x-pos.x)*cos(heading)+(z-pos.z)*sin(heading)
    if(distance>4)l.side=0
    else if(!l.side)l.side=lateral<0?-1:1
    const offset=l.side*clamp(4-distance,0,1)*Math.max(0,1.16-l.side*lateral)
    p.x=x+offset*cos(heading)
    p.z=z+offset*sin(heading)
    reflections[i].set(p.x,p.z,l.lit?1.6:1)
    if(!l.lit&&distance<3){
      l.lit=true
      l.paper.color.set(0xfff4ba)
      l.shine.scale.setScalar(3.4)
      $('#count').textContent=`${++score} / 8`
      message(score===8?'Cả 8 hoa đăng đã sáng trên Hồ Mây':'Đã thắp một hoa đăng')
    }
  }
  const deg=(heading+look)*180/PI
  scale.style.transform=`translateX(${-((deg%360+360)%360)*3.2}px)`
  draw()
}
$('#notice').textContent=''
renderer.setAnimationLoop(frame)
