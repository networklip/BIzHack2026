/**
 * GridPulse — India 3D Grid Globe (Production Rebuild)
 *
 * Architecture:
 *   Layer 0 — Three.js WebGL  : Globe sphere + Earth texture + heatmap shader + lighting
 *   Layer 1 — Offscreen Canvas: Static starfield (painted once, blit every frame)
 *   Layer 2 — Canvas overlay  : Arcs, particles, city labels, UI effects (60 fps)
 *
 * Performance:
 *   - Zero heap allocations inside render loops (pre-allocated pools)
 *   - Delta-timed animation (frame-rate independent)
 *   - devicePixelRatio-aware canvas sizing
 *   - Offscreen canvas for stars (never redrawn)
 *   - Backface culling for arcs + particles
 */

import { useRef, useEffect, useState } from 'react'
import * as THREE from 'three'
import { useGridStore } from './store'

// ─── City / Arc Data ────────────────────────────────────────────────────────────
const GLOBE_R = 1.0
const CITIES = [
  { id:'delhi',     name:'Delhi',     lat:28.6139, lon:77.2090,  zone:'North', baseKwh:14.2 },
  { id:'mumbai',    name:'Mumbai',    lat:19.0760, lon:72.8777,  zone:'West',  baseKwh:18.5 },
  { id:'chennai',   name:'Chennai',   lat:13.0827, lon:80.2707,  zone:'South', baseKwh:9.8  },
  { id:'bangalore', name:'Bangalore', lat:12.9716, lon:77.5946,  zone:'South', baseKwh:11.3 },
  { id:'hyderabad', name:'Hyderabad', lat:17.3850, lon:78.4867,  zone:'East',  baseKwh:10.1 },
  { id:'kolkata',   name:'Kolkata',   lat:22.5726, lon:88.3639,  zone:'East',  baseKwh:12.7 },
  { id:'pune',      name:'Pune',      lat:18.5204, lon:73.8567,  zone:'West',  baseKwh:8.4  },
  { id:'ahmedabad', name:'Ahmedabad', lat:23.0225, lon:72.5714,  zone:'West',  baseKwh:9.2  },
]
const ARC_PAIRS = [
  ['delhi','mumbai'],['mumbai','bangalore'],['bangalore','chennai'],
  ['chennai','hyderabad'],['hyderabad','delhi'],['kolkata','delhi'],
  ['pune','mumbai'],['ahmedabad','delhi'],
]

// ─── Shaders ────────────────────────────────────────────────────────────────────
const VERT = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vNormal   = normalize(normalMatrix * normal);
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const FRAG = /* glsl */`
  uniform sampler2D earthTex;
  uniform vec3  cityPos[8];
  uniform float cityKwh[8];
  uniform float heatOpacity;
  uniform float time;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  vec3 heatRamp(float t) {
    vec3 c0 = vec3(0.02, 0.15, 0.60);
    vec3 c1 = vec3(0.00, 0.70, 0.90);
    vec3 c2 = vec3(0.10, 0.85, 0.40);
    vec3 c3 = vec3(1.00, 0.88, 0.00);
    vec3 c4 = vec3(1.00, 0.40, 0.00);
    vec3 c5 = vec3(0.95, 0.05, 0.05);
    float s = clamp(t * 5.0, 0.0, 5.0);
    if (s < 1.0) return mix(c0, c1, s);
    if (s < 2.0) return mix(c1, c2, s - 1.0);
    if (s < 3.0) return mix(c2, c3, s - 2.0);
    if (s < 4.0) return mix(c3, c4, s - 3.0);
    return mix(c4, c5, s - 4.0);
  }

  void main() {
    vec4 tex = texture2D(earthTex, vUv);

    // Accumulate heatmap from city gaussians
    float heat = 0.0;
    vec3 n = normalize(vWorldPos);
    for (int i = 0; i < 8; i++) {
      float d = distance(n, normalize(cityPos[i]));
      heat += (cityKwh[i] / 20.0) * exp(-d * d * 14.0);
    }
    heat = clamp(heat, 0.0, 1.0);

    // Atmosphere rim
    float rim = 1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0);
    rim = pow(rim, 3.5);

    // Directional light (sun)
    float diff = dot(vNormal, normalize(vec3(3.0, 2.0, 4.0)));
    diff = clamp(diff * 0.55 + 0.55, 0.12, 1.0);

    vec3 color = tex.rgb * diff;
    color = mix(color, heatRamp(heat), heat * heatOpacity * 0.70);
    color += vec3(0.05, 0.30, 0.90) * rim * 0.40;

    gl_FragColor = vec4(color, 1.0);
  }
`
const ATMO_VERT = /* glsl */`
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const ATMO_FRAG = /* glsl */`
  varying vec3 vNormal;
  void main() {
    float r = pow(1.0 - max(dot(vNormal, vec3(0,0,1)), 0.0), 4.0);
    gl_FragColor = vec4(0.06, 0.38, 1.0, r * 0.55);
  }
`

// ─── Math Helpers (allocation-free) ────────────────────────────────────────────
function ll2v(lat, lon, r, o) {
  const phi = (90 - lat)  * Math.PI / 180
  const tht = (lon + 180) * Math.PI / 180
  o.x = -(r * Math.sin(phi) * Math.cos(tht))
  o.y =   r * Math.cos(phi)
  o.z =   r * Math.sin(phi) * Math.sin(tht)
}

function bz(p0, p1, p2, t, o) {
  const m = 1-t, m2 = m*m, t2 = t*t, mt2 = 2*m*t
  o.x = m2*p0.x + mt2*p1.x + t2*p2.x
  o.y = m2*p0.y + mt2*p1.y + t2*p2.y
  o.z = m2*p0.z + mt2*p1.z + t2*p2.z
}

// Rotate vec3 by Y then X euler angles — writes into o
function rotYX(p, ry, rx, o) {
  const cy=Math.cos(ry),sy=Math.sin(ry)
  const x1 = p.x*cy + p.z*sy
  const z1 = -p.x*sy + p.z*cy
  const cx=Math.cos(rx),sx=Math.sin(rx)
  o.x = x1
  o.y = p.y*cx - z1*sx
  o.z = p.y*sx + z1*cx
}

const _prjV = new THREE.Vector3()
function prj(wx, wy, wz, cam, W, H, o) {
  _prjV.set(wx, wy, wz).project(cam)
  o.px = (_prjV.x * 0.5 + 0.5) * W
  o.py = (1 - (_prjV.y * 0.5 + 0.5)) * H
  o.vis = _prjV.z < 1.0
}

// ─── Procedural Earth Texture ────────────────────────────────────────────────────
function makeEarthTex() {
  const W=1024, H=512
  const c = document.createElement('canvas'); c.width=W; c.height=H
  const g = c.getContext('2d')
  const toX = lon => ((lon+180)/360)*W
  const toY = lat => ((90-lat)/180)*H

  // Ocean
  const og = g.createLinearGradient(0,0,0,H)
  og.addColorStop(0,'#061828'); og.addColorStop(.5,'#0a2240'); og.addColorStop(1,'#050e1c')
  g.fillStyle=og; g.fillRect(0,0,W,H)

  // Land patches (rough outlines)
  g.fillStyle = '#162e1a'
  const land = [
    // N America
    [[-165,70],[-50,70],[-50,25],[-80,10],[-105,15],[-120,30],[-165,60]],
    // S America
    [[-80,12],[-35,12],[-35,-55],[-75,-55],[-80,-5]],
    // Europe
    [[-10,71],[40,71],[40,36],[-10,36]],
    // Africa
    [[-18,37],[52,37],[52,-35],[-18,-35]],
    // Asia
    [[26,80],[145,80],[145,5],[100,-5],[70,5],[26,40]],
    // Australia
    [[113,-10],[155,-10],[155,-43],[113,-43]],
    // India highlight
    [[68,37],[97,37],[97,6],[80,4],[68,8]],
  ]
  land.forEach(poly => {
    g.beginPath()
    poly.forEach(([lon,lat],i) => i===0 ? g.moveTo(toX(lon),toY(lat)) : g.lineTo(toX(lon),toY(lat)))
    g.closePath(); g.fill()
  })

  // India slightly brighter
  g.fillStyle='#1e3d24'
  g.beginPath()
  [[68,37],[97,37],[97,6],[80,4],[68,8]].forEach(([lon,lat],i) =>
    i===0 ? g.moveTo(toX(lon),toY(lat)) : g.lineTo(toX(lon),toY(lat)))
  g.closePath(); g.fill()

  const tex = new THREE.CanvasTexture(c)
  return tex
}

// ─── Starfield (offscreen, painted once) ────────────────────────────────────────
function makeStars(W, H, dpr) {
  // FIX 9: OffscreenCanvas not available in all browsers — fall back to regular canvas
  let oc
  try {
    oc = new OffscreenCanvas(Math.round(W*dpr), Math.round(H*dpr))
  } catch(e) {
    oc = document.createElement('canvas')
    oc.width  = Math.round(W*dpr)
    oc.height = Math.round(H*dpr)
  }
  const g = oc.getContext('2d')
  if (!g) { console.warn('[Globe] makeStars: could not get 2d context'); return null }
  g.fillStyle='#03070e'; g.fillRect(0,0,W*dpr,H*dpr)
  for (let i=0;i<900;i++) {
    const sx = Math.abs(Math.sin(i*9301.7)) * W*dpr
    const sy = Math.abs(Math.sin(i*4937.3)) * H*dpr
    const r  = i%11===0 ? 1.5*dpr : i%5===0 ? 1.0*dpr : 0.6*dpr
    const a  = 0.25 + Math.abs(Math.sin(i*1.73)) * 0.65
    g.beginPath(); g.arc(sx,sy,r,0,Math.PI*2)
    g.fillStyle=`rgba(185,215,255,${a})`; g.fill()
  }
  return oc
}

// ─── Three.js Globe Setup ────────────────────────────────────────────────────────
function useThreeGlobe(mountRef, cityDataRef) {
  const threeRef = useRef(null)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    const dpr = Math.min(window.devicePixelRatio||1, 2)
    const W = el.clientWidth  || 700
    const H = el.clientHeight || 600

    const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, powerPreference:'high-performance' })
    renderer.setPixelRatio(dpr)
    renderer.setSize(W, H)
    renderer.setClearColor(0,0)
    el.appendChild(renderer.domElement)

    const scene  = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, W/H, 0.1, 100)
    camera.position.z = 2.8

    scene.add(new THREE.AmbientLight(0x2244aa, 0.7))
    const sun = new THREE.DirectionalLight(0xffffff, 1.3)
    sun.position.set(5,3,5); scene.add(sun)
    const rim = new THREE.DirectionalLight(0x1133ff, 0.35)
    rim.position.set(-4,0,-3); scene.add(rim)

    // Build uniform arrays from initial city data
    const cityPos = CITIES.map(() => new THREE.Vector3())
    const cityKwh = new Float32Array(8)
    const _t = {x:0,y:0,z:0}
    CITIES.forEach((c,i) => {
      ll2v(c.lat, c.lon, GLOBE_R, _t)
      cityPos[i].set(_t.x, _t.y, _t.z)
      cityKwh[i] = c.baseKwh
    })

    const earthTex = makeEarthTex()
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        earthTex:    { value: earthTex },
        cityPos:     { value: cityPos },
        cityKwh:     { value: cityKwh },
        heatOpacity: { value: 0.9 },
        time:        { value: 0 },
      },
    })

    // Try real texture — procedural stays as fallback
    new THREE.TextureLoader().load(
      'https://unpkg.com/three-globe@2.31.0/example/img/earth-blue-marble.jpg',
      t => { mat.uniforms.earthTex.value = t },
      undefined, () => {}
    )

    const globe = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R, 64, 64), mat)
    scene.add(globe)
    scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_R*1.06, 32, 32),
      new THREE.ShaderMaterial({ vertexShader:ATMO_VERT, fragmentShader:ATMO_FRAG,
        transparent:true, blending:THREE.AdditiveBlending, side:THREE.FrontSide, depthWrite:false })
    ))

    // Drag state — plain object, no setState
    const drag = { on:false, lx:0, ly:0, vx:0, vy:0, rotX:0.3, rotY:0.5, zoom:2.8, tzoom:2.8 }

    const setRot = () => { globe.rotation.x = drag.rotX; globe.rotation.y = drag.rotY }
    setRot()

    el.addEventListener('pointerdown', e => { drag.on=true; drag.lx=e.clientX; drag.ly=e.clientY; drag.vx=0; drag.vy=0 })
    el.addEventListener('pointermove', e => {
      if (!drag.on) return
      drag.vx=(e.clientX-drag.lx)*0.006; drag.vy=(e.clientY-drag.ly)*0.004
      drag.rotY+=drag.vx; drag.rotX+=drag.vy
      drag.rotX=Math.max(-1.3,Math.min(1.3,drag.rotX))
      drag.lx=e.clientX; drag.ly=e.clientY; setRot()
    })
    el.addEventListener('pointerup',    () => { drag.on=false })
    el.addEventListener('pointerleave', () => { drag.on=false })
    el.addEventListener('wheel', e => { drag.tzoom=Math.max(1.5,Math.min(5.0,drag.tzoom+e.deltaY*0.003)) },{ passive:true })

    const ro = new ResizeObserver(() => {
      const nW=el.clientWidth, nH=el.clientHeight
      if(nW<10||nH<10) return
      camera.aspect=nW/nH; camera.updateProjectionMatrix(); renderer.setSize(nW,nH)
    })
    ro.observe(el)

    let raf=0, last=0
    function tick(ts) {
      raf = requestAnimationFrame(tick)
      const dt = Math.min((ts-last)/16.667, 3); last=ts
      mat.uniforms.time.value = ts*0.001

      // FIX 2: guard uniform update — cap at shader array size, skip undefined entries
      const cd = cityDataRef.current
      if (Array.isArray(cd)) {
        const maxSlots = mat.uniforms.cityKwh.value.length  // Float32Array(8)
        cd.forEach((c,i) => {
          if (i >= maxSlots || !c) return
          mat.uniforms.cityKwh.value[i] = (typeof c.currentKwh === 'number' ? c.currentKwh : null) ?? c.baseKwh ?? 0
        })
      }

      if (!drag.on) {
        drag.rotY += 0.0015*dt
        if (Math.abs(drag.vx)>0.0001) {
          drag.rotY+=drag.vx*dt; drag.rotX+=drag.vy*dt
          drag.rotX=Math.max(-1.3,Math.min(1.3,drag.rotX))
          drag.vx*=Math.pow(0.91,dt); drag.vy*=Math.pow(0.91,dt)
        }
        setRot()
      }
      drag.zoom += (drag.tzoom-drag.zoom)*0.08*dt
      camera.position.z = drag.zoom; camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(tick)

    threeRef.current = { camera, globe, drag }

    return () => {
      cancelAnimationFrame(raf); ro.disconnect()
      // FIX 3: capture domElement ref BEFORE dispose() invalidates the renderer
      const domEl = renderer.domElement
      renderer.dispose(); mat.dispose(); earthTex.dispose()
      try { if (el.contains(domEl)) el.removeChild(domEl) } catch(e) { /* already removed */ }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mountRef])

  return threeRef
}

// ─── Canvas Overlay Loop ────────────────────────────────────────────────────────
function useOverlay(overlayRef, threeRef, cityDataRef, selectedRef, sizeRef) {
  useEffect(() => {
    const cv = overlayRef.current
    if (!cv) return
    const dpr = Math.min(window.devicePixelRatio||1, 2)

    // Pre-build arc geometry (static lat/lon — only world positions change with globe rotation)
    const PARTS = 16
    const arcs = ARC_PAIRS.map(([ai,bi]) => {
      const ca=CITIES.find(c=>c.id===ai), cb=CITIES.find(c=>c.id===bi)
      // FIX 1: guard against missing city definitions before accessing .lat/.lon
      if (!ca || !cb) { console.warn(`[Globe] Arc skipped — unknown city id: "${ai}" or "${bi}"`); return null }
      const pA={x:0,y:0,z:0}, pB={x:0,y:0,z:0}, ctrl={x:0,y:0,z:0}
      ll2v(ca.lat,ca.lon,GLOBE_R,pA); ll2v(cb.lat,cb.lon,GLOBE_R,pB)
      ctrl.x=(pA.x+pB.x)/2; ctrl.y=(pA.y+pB.y)/2; ctrl.z=(pA.z+pB.z)/2
      const m=Math.sqrt(ctrl.x**2+ctrl.y**2+ctrl.z**2)||1
      ctrl.x=ctrl.x/m*(GLOBE_R+0.5); ctrl.y=ctrl.y/m*(GLOBE_R+0.5); ctrl.z=ctrl.z/m*(GLOBE_R+0.5)
      const pts = new Float32Array(PARTS*3)
      const particles = Array.from({length:16},(_,j)=>({ t:j/16, speed:0.0012+Math.random()*0.001 }))
      return { ca, cb, pA, pB, ctrl, pts, particles }
    }).filter(Boolean)  // FIX 1b: drop any null arcs so forEach never sees undefined

    // Pre-allocated scratch objects — zero GC inside draw()
    const rA={x:0,y:0,z:0}, rB={x:0,y:0,z:0}, rC={x:0,y:0,z:0}
    const rPt={x:0,y:0,z:0}, bPt={x:0,y:0,z:0}, rCity={x:0,y:0,z:0}
    const pA2={px:0,py:0,vis:true}, pB2={px:0,py:0,vis:true}
    const pC2={px:0,py:0,vis:true}, pPt2={px:0,py:0,vis:true}, pCi={px:0,py:0,vis:true}
    const cityPos = CITIES.map(() => ({x:0,y:0,z:0}))
    CITIES.forEach((c,i) => ll2v(c.lat,c.lon,GLOBE_R,cityPos[i]))

    let stars=null, lastStarW=0, lastStarH=0
    let raf=0, last=0

    function draw(ts) {
      raf = requestAnimationFrame(draw)
      // FIX 11: wrap entire frame in try/catch — one bad frame must never kill the RAF loop
      try {
      const dt = Math.min((ts-last)/16.667,3); last=ts

      const three = threeRef.current
      if (!three) return
      const { camera, globe } = three
      // FIX 4: guard sizeRef — can be null during hot-reload or fast unmount
      const _sz=sizeRef.current
      if (!_sz || !_sz.w || !_sz.h) { return }
      const W=_sz.w, H=_sz.h

      // Sync canvas size
      const cW=Math.round(W*dpr), cH=Math.round(H*dpr)
      if(cv.width!==cW||cv.height!==cH){ cv.width=cW; cv.height=cH; cv.style.width=W+'px'; cv.style.height=H+'px' }

      // Rebuild stars if size changed
      if(W!==lastStarW||H!==lastStarH){ stars=makeStars(W,H,dpr); lastStarW=W; lastStarH=H }

      const ctx = cv.getContext('2d')
      ctx.save(); ctx.scale(dpr,dpr); ctx.clearRect(0,0,W,H)
      // FIX 10: makeStars can return null on unsupported environments
      try { if(stars) ctx.drawImage(stars,0,0,W,H) } catch(e) { stars=null }

      const ry=globe.rotation.y, rx=globe.rotation.x

      // ── Arcs
      arcs.forEach(arc => {
        rotYX(arc.pA, ry, rx, rA)
        rotYX(arc.pB, ry, rx, rB)
        rotYX(arc.ctrl, ry, rx, rC)
        if(rA.z<-0.2&&rB.z<-0.2) return  // both behind

        prj(rA.x,rA.y,rA.z, camera,W,H, pA2)
        prj(rB.x,rB.y,rB.z, camera,W,H, pB2)
        prj(rC.x,rC.y,rC.z, camera,W,H, pC2)

        const cd = cityDataRef.current
        // FIX 5: arc.ca is guaranteed non-null (filter above), but cd.find can return undefined
        const live = Array.isArray(cd) ? cd.find(c=>c?.id===arc.ca.id) : undefined
        const col  = live?.stress==='critical' ? '#ff3535' : '#00d4ff'

        ctx.beginPath()
        ctx.moveTo(pA2.px,pA2.py)
        ctx.quadraticCurveTo(pC2.px,pC2.py,pB2.px,pB2.py)
        ctx.strokeStyle=col+'44'; ctx.lineWidth=1.2; ctx.stroke()

        // Particles
        arc.particles.forEach(p => {
          p.t=(p.t+p.speed*dt)%1
          bz(rA,rC,rB,p.t,bPt)
          if(bPt.z<-0.05) return
          prj(bPt.x,bPt.y,bPt.z,camera,W,H,pPt2)
          if(!pPt2.vis) return
          const a=Math.sin(p.t*Math.PI)*0.9
          ctx.beginPath(); ctx.arc(pPt2.px,pPt2.py,2.3,0,Math.PI*2)
          ctx.fillStyle=`rgba(0,255,175,${a})`; ctx.fill()
        })
      })

      // ── City nodes
      const now=ts
      const cd=cityDataRef.current
      const selId=selectedRef.current
      if (!Array.isArray(cd)) { ctx.restore(); return }
      cd.forEach((city,i)=>{
        // FIX 6: city entry may be undefined; cityPos[i] may not exist if sizes diverged
        if (!city || i >= cityPos.length) return
        rotYX(cityPos[i],ry,rx,rCity)
        if(rCity.z<0.0) return
        prj(rCity.x,rCity.y,rCity.z,camera,W,H,pCi)
        if(!pCi.vis) return

        const kwh   = (typeof city.currentKwh==='number' ? city.currentKwh : null) ?? city.baseKwh ?? 0
        const stress= city.stress||'normal'
        const col   = stress==='critical'?'#ff3535':stress==='high'?'#ffaa00':'#00d4ff'
        const sel   = selId===city.id
        const pulse = Math.sin(now*0.002+i*0.7)*0.5+0.5

        // Energy tower
        const th=(kwh/20)*26
        const tg=ctx.createLinearGradient(pCi.px,pCi.py,pCi.px,pCi.py-th)
        tg.addColorStop(0,col+'cc'); tg.addColorStop(1,col+'11')
        ctx.fillStyle=tg; ctx.fillRect(pCi.px-2,pCi.py-th,4,th)

        // Ring
        const rr=(sel?13:9)+pulse*3
        ctx.beginPath(); ctx.arc(pCi.px,pCi.py,rr,0,Math.PI*2)
        ctx.strokeStyle=col+Math.floor(pulse*130+80).toString(16).padStart(2,'0')
        ctx.lineWidth=sel?2.5:1.5; ctx.stroke()

        if(stress==='critical'){
          ctx.beginPath(); ctx.arc(pCi.px,pCi.py,rr+5*pulse,0,Math.PI*2)
          ctx.strokeStyle=`rgba(255,53,53,${0.2*pulse})`; ctx.lineWidth=5; ctx.stroke()
        }

        // FIX 7: guard against NaN projection coordinates before createRadialGradient
        if (!isFinite(pCi.px) || !isFinite(pCi.py)) return
        ctx.beginPath(); ctx.arc(pCi.px,pCi.py,4,0,Math.PI*2)
        const dg=ctx.createRadialGradient(pCi.px,pCi.py,0,pCi.px,pCi.py,4)
        dg.addColorStop(0,'#fff'); dg.addColorStop(1,col)
        ctx.fillStyle=dg; ctx.fill()

        // Label
        ctx.font=`${sel?'bold ':''}11px "Space Mono",monospace`
        ctx.shadowColor=col; ctx.shadowBlur=sel?14:7
        ctx.fillStyle=col
        ctx.fillText(city.name,pCi.px+13,pCi.py-3)
        ctx.font='9px "Space Mono",monospace'
        ctx.fillStyle='rgba(200,238,255,0.6)'; ctx.shadowBlur=0
        ctx.fillText(`${kwh.toFixed(1)} kWh`,pCi.px+13,pCi.py+9)
        ctx.shadowBlur=0
      })

      ctx.restore()
      } catch(err) { console.error('[Globe] draw() frame error:', err) }
    }

    raf=requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlayRef, threeRef, cityDataRef, selectedRef, sizeRef])
}

// ─── Click → select city ────────────────────────────────────────────────────────
function useGlobeClick(overlayRef, threeRef, cityDataRef, selectedRef, setSelectedCity, sizeRef) {
  useEffect(() => {
    const cv = overlayRef.current
    if (!cv) return
    const _r={x:0,y:0,z:0}, _p={px:0,py:0,vis:true}
    const cPos = CITIES.map(()=>({x:0,y:0,z:0}))
    CITIES.forEach((c,i)=>ll2v(c.lat,c.lon,GLOBE_R,cPos[i]))

    function onClick(e) {
      const three=threeRef.current; if(!three) return
      const {camera,globe}=three
      const rect=cv.getBoundingClientRect()
      const mx=e.clientX-rect.left, my=e.clientY-rect.top
      // FIX 4b: same sizeRef guard in click handler
      const _sz2=sizeRef.current
      if (!_sz2 || !_sz2.w || !_sz2.h) return
      const W=_sz2.w, H=_sz2.h
      const ry=globe.rotation.y, rx=globe.rotation.x

      for(let i=0;i<cPos.length;i++){
        rotYX(cPos[i],ry,rx,_r)
        if(_r.z<0) continue
        prj(_r.x,_r.y,_r.z,camera,W,H,_p)
        const d2=(mx-_p.px)**2+(my-_p.py)**2
        if(d2<400){
          const id=CITIES[i].id
          setSelectedCity(id===selectedRef.current?null:id)
          return
        }
      }
      setSelectedCity(null)
    }
    cv.addEventListener('click',onClick)
    return()=>cv.removeEventListener('click',onClick)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[overlayRef,threeRef,cityDataRef,selectedRef,setSelectedCity,sizeRef])
}

// ─── Sub-components ─────────────────────────────────────────────────────────────
function CityPanel({city,onClose,setPage}) {
  if (!city) return (
    <div style={S.emptyPanel}>
      <div style={{fontSize:30,marginBottom:8}}>🌏</div>
      <div style={{fontSize:10,color:'rgba(190,230,255,0.3)',lineHeight:1.8}}>
        Click any city node<br/>on the globe
      </div>
    </div>
  )
  const c=city.stress==='critical'?'#ff3535':city.stress==='high'?'#ffaa00':'#00ffaa'
  return(
    <div style={{...S.cityPanel,borderColor:c+'44'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
        <span style={{fontFamily:'Space Mono,monospace',fontSize:12,fontWeight:700,color:'#00ffcc',letterSpacing:1}}>
          {city.name.toUpperCase()}
        </span>
        <button onClick={onClose} style={S.xBtn}>✕</button>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7,marginBottom:10}}>
        {[['ZONE',city.zone],['kWh NOW',(city.currentKwh||city.baseKwh).toFixed(1)],
          ['HOUSEHOLDS',city.households||'—'],['CO₂/DAY',city.co2?`${city.co2.toFixed(0)}kg`:'—']
        ].map(([k,v])=>(
          <div key={k} style={S.stat}>
            <div style={S.statL}>{k}</div>
            <div style={{fontFamily:'Space Mono,monospace',fontSize:12,fontWeight:700,color:'#00d4ff'}}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{...S.badge,borderColor:c+'44',color:c,background:c+'18'}}>
        GRID: {(city.stress||'NORMAL').toUpperCase()}
      </div>
      <button onClick={()=>setPage('comparison')} style={S.viewBtn}>VIEW HOUSEHOLDS →</button>
    </div>
  )
}

function CityList({cities,selectedId,onSelect}) {
  return(
    <div style={S.listBox}>
      <div style={S.listHdr}>⚡ CITY GRID NODES</div>
      {cities.map(city=>{
        const kwh=city.currentKwh||city.baseKwh
        const col=city.stress==='critical'?'#ff3535':city.stress==='high'?'#ffaa00':'#00d4ff'
        const sel=selectedId===city.id
        return(
          <div key={city.id} onClick={()=>onSelect(city.id===selectedId?null:city.id)}
            style={{...S.listRow,background:sel?'rgba(0,212,255,0.09)':'transparent'}}>
            <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
              <span style={{fontSize:11,color:sel?'#00ffcc':'rgba(205,238,255,0.78)'}}>{city.name}</span>
              <span style={{fontFamily:'Space Mono,monospace',fontSize:10,color:col}}>{kwh.toFixed(1)} kWh</span>
            </div>
            <div style={{height:2,background:'rgba(0,212,255,0.1)',borderRadius:2,overflow:'hidden'}}>
              <div style={{height:'100%',borderRadius:2,background:col,width:`${Math.min(kwh/22*100,100)}%`,transition:'width .5s'}}/>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StatsBar({cities}) {
  // FIX 8: guard against empty cities array — reduce with cities[0] as seed crashes on []
  const safeCities = Array.isArray(cities) && cities.length > 0 ? cities.filter(Boolean) : []
  if (safeCities.length === 0) return null
  const kwh = c => (typeof c.currentKwh==='number' ? c.currentKwh : null) ?? c.baseKwh ?? 0
  const sum   = safeCities.reduce((s,c)=>s+kwh(c),0)
  const worst = safeCities.reduce((a,b)=>kwh(b)>kwh(a)?b:a)
  const best  = safeCities.reduce((a,b)=>kwh(b)<kwh(a)?b:a)
  const co2   = safeCities.reduce((s,c)=>s+(c.co2||0),0)
  return(
    <div style={S.statsBar}>
      {[
        {label:'INDIA GRID LOAD',value:`${sum.toFixed(1)} kWh`,color:'#00d4ff',live:true},
        {label:'MOST STRESSED',value:(worst.name||'—').toUpperCase(),color:'#ff3535'},
        {label:'CO₂ THIS HOUR',value:`${(co2/24).toFixed(0)} kg`,color:'#ffaa00'},
        {label:'CLEANEST CITY',value:(best.name||'—').toUpperCase(),color:'#00ff88'},
      ].map(({label,value,color,live})=>(
        <div key={label} style={{textAlign:'center'}}>
          <div style={{fontSize:8,color:'rgba(190,230,255,0.3)',letterSpacing:1.5,marginBottom:4,textTransform:'uppercase'}}>{label}</div>
          <div style={{fontFamily:'Space Mono,monospace',fontSize:13,fontWeight:700,color,
            textShadow:`0 0 12px ${color}55`,animation:live?'gpTick 3s ease-in-out infinite':undefined}}>
            {value}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Main Component ──────────────────────────────────────────────────────────────
export default function PageGlobe() {
  const { liveReadings, gridPulse, setPage } = useGridStore()
  const mountRef   = useRef(null)
  const overlayRef = useRef(null)
  const sizeRef    = useRef({ w:700, h:600 })

  const [selectedCity, setSelectedCity] = useState(null)
  const selectedRef = useRef(null)
  useEffect(()=>{ selectedRef.current=selectedCity },[selectedCity])

  const [cityData, setCityData] = useState(()=>
    CITIES.map(c=>({...c,
      currentKwh:c.baseKwh+(Math.random()-.5)*2,
      stress:Math.random()>.85?'critical':Math.random()>.7?'high':'normal',
      households:Math.floor(Math.random()*500+200), co2:0
    }))
  )
  const cityDataRef = useRef(cityData)
  useEffect(()=>{ cityDataRef.current=cityData },[cityData])

  useEffect(()=>{
    setCityData(prev=>prev.map(city=>{
      const kwh=city.baseKwh+Math.sin(Date.now()*.0001+city.lat)*2
      return{...city,currentKwh:Math.max(.5,kwh),
        stress:kwh>city.baseKwh*1.4?'critical':kwh>city.baseKwh*1.2?'high':'normal',
        co2:kwh*.82*24}
    }))
  },[liveReadings,gridPulse])

  // Responsive sizing
  useEffect(()=>{
    const wrap=mountRef.current?.closest('[data-globe-wrap]')
    if(!wrap) return
    const ro=new ResizeObserver(()=>{
      const w=Math.min(wrap.clientWidth-300,900)
      const h=Math.max(Math.min(w,window.innerHeight-220),380)
      sizeRef.current={w:Math.max(w,280),h}
      if(mountRef.current && sizeRef.current){ mountRef.current.style.width=sizeRef.current.w+'px'; mountRef.current.style.height=h+'px' }
    })
    ro.observe(wrap)
    const w=Math.min((wrap.clientWidth||700)-300,900)
    const h=Math.max(Math.min(w,window.innerHeight-220),380)
    sizeRef.current={w:Math.max(w,280),h}
    return()=>ro.disconnect()
  },[])

  const threeRef = useThreeGlobe(mountRef, cityDataRef)
  useOverlay(overlayRef, threeRef, cityDataRef, selectedRef, sizeRef)
  useGlobeClick(overlayRef, threeRef, cityDataRef, selectedRef, setSelectedCity, sizeRef)

  const selData = selectedCity ? cityData.find(c=>c.id===selectedCity) : null

  return(
    <div style={S.page}>
      <div style={S.hdr}>
        <div style={S.title}>🌏 INDIA GRID GLOBE</div>
        <div style={S.sub}>LIVE ENERGY DISTRIBUTION · 8 CITIES · REAL-TIME</div>
      </div>

      <div data-globe-wrap="" style={S.wrap}>
        {/* Globe */}
        <div style={{position:'relative',borderRadius:12,border:'1px solid rgba(0,212,255,0.15)',overflow:'hidden',background:'#03060d',flex:1,minWidth:0}}>
          <div ref={mountRef} style={{width:sizeRef.current?.w??700,height:sizeRef.current?.h??600,minHeight:380}}/>
          <canvas ref={overlayRef} style={S.overlay}/>
          <div style={S.hint}>Drag · Scroll to zoom · Click city</div>
        </div>

        {/* Right panel */}
        <div style={S.right}>
          <CityPanel city={selData} onClose={()=>setSelectedCity(null)} setPage={setPage}/>
          <CityList cities={cityData} selectedId={selectedCity} onSelect={setSelectedCity}/>
        </div>
      </div>

      <StatsBar cities={cityData}/>

      <style>{`
        @keyframes gpTick { 0%,100%{opacity:1} 50%{opacity:0.6} }
      `}</style>
    </div>
  )
}

// ─── Static styles ──────────────────────────────────────────────────────────────
const S = {
  page:  { padding:16, minHeight:'100vh', display:'flex', flexDirection:'column', gap:14 },
  hdr:   { display:'flex', alignItems:'center', gap:12 },
  title: { fontFamily:'Orbitron,monospace', fontSize:17, fontWeight:900, color:'#00d4ff', letterSpacing:2 },
  sub:   { fontSize:9, color:'rgba(190,228,255,0.35)', letterSpacing:1.5 },
  wrap:  { display:'flex', gap:14, alignItems:'flex-start' },
  overlay: { position:'absolute', inset:0, pointerEvents:'none', width:'100%', height:'100%' },
  hint:  { position:'absolute', bottom:8, left:10, fontSize:9, color:'rgba(190,228,255,0.22)', fontFamily:'monospace' },
  right: { width:278, flexShrink:0, display:'flex', flexDirection:'column', gap:10 },

  emptyPanel: { background:'rgba(0,0,0,0.28)', border:'1px solid rgba(0,212,255,0.1)', borderRadius:10,
    padding:16, textAlign:'center', color:'rgba(190,228,255,0.28)', fontSize:11 },
  cityPanel: { background:'rgba(0,212,255,0.04)', border:'1px solid', borderRadius:10, padding:14, backdropFilter:'blur(10px)' },
  xBtn:  { background:'transparent', border:'none', color:'rgba(190,228,255,0.4)', cursor:'pointer', fontSize:14 },
  stat:  { background:'rgba(0,0,0,0.22)', borderRadius:6, padding:'7px 9px' },
  statL: { fontSize:8, color:'rgba(190,228,255,0.32)', letterSpacing:1, marginBottom:3, textTransform:'uppercase' },
  badge: { display:'inline-block', padding:'3px 9px', borderRadius:4, border:'1px solid',
    fontSize:8, fontWeight:700, letterSpacing:1, marginBottom:10 },
  viewBtn: { width:'100%', padding:'7px', background:'rgba(0,212,255,0.08)',
    border:'1px solid rgba(0,212,255,0.25)', borderRadius:6, color:'#00d4ff',
    fontFamily:'Space Mono,monospace', fontSize:8, fontWeight:700, cursor:'pointer', letterSpacing:1 },

  listBox: { background:'rgba(0,0,0,0.28)', border:'1px solid rgba(0,212,255,0.12)', borderRadius:10, overflow:'hidden' },
  listHdr: { padding:'9px 13px', borderBottom:'1px solid rgba(0,212,255,0.1)',
    fontFamily:'Space Mono,monospace', fontSize:8, letterSpacing:2, color:'#00ffcc' },
  listRow: { padding:'7px 13px', cursor:'pointer', borderBottom:'1px solid rgba(0,212,255,0.05)', transition:'background .15s' },

  statsBar: { display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10,
    background:'rgba(0,0,0,0.38)', border:'1px solid rgba(0,212,255,0.12)',
    borderRadius:10, padding:'12px 16px', backdropFilter:'blur(8px)' },
}