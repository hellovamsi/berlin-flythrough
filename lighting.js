// The sky and water shaders write sRGB directly. Three's lights use linear colors.
function createLighting(T, scene, sun) {
  const ambient = new T.HemisphereLight();
  const rim = new T.DirectionalLight();
  scene.add(ambient, rim);
  const skyUniforms = {
    time: { value: 0 }, night: { value: 0 }, horizon: { value: new T.Color() },
    middle: { value: new T.Color() }, zenith: { value: new T.Color() },
    cloudBase: { value: new T.Color() }, cloudTop: { value: new T.Color() },
    disk: { value: new T.Vector3() }
  };
  const dusk = { value: 0 };
  // Seconds, horizon, lower sky, zenith, cloud shadow and highlight,
  // ambient sky/ground/intensity, directional color/intensity, sun elevation and bearing.
  const stops = [
    [0, 0xffc096,0xffb594,0x668cc6,0xe68c88,0xffe6ad,0xffe1e2,0xf5b6b0,1.18,0xffb35d,1.87,  8, -79],
    [9, 0xffdfae,0x92c9e6,0x4288ca,0xffb985,0xfff0cc,0xfff4ef,0xffcbb6,1.55,0xffce8c,2.1, 21, -48],
    [22,0xffedd7,0x5abfe3,0x146bbb,0xffe8d0,0xfffefa,0xf5faff,0xffe6d9,1.82,0xffefcf,2.2, 60,  45],
    [31,0xffe0b1,0x81bde0,0x3c69bb,0xf8b59f,0xfff1cc,0xffe8df,0xffd9ba,1.62,0xffd797,2.1, 39, 130],
    [40,0xffac69,0xf5a37f,0x695bad,0xcc6c76,0xffd293,0xffd3ca,0xffb298,1.33,0xff9842,2.5, 16, 209],
    [48,0xff885c,0xcf6082,0x393572,0x723b68,0xff9a62,0xe9b9e8,0xfd8e82,1.09,0xff6d34,1.93,  5, 253],
    [55,0xcf5781,0x623f92,0x1d2051,0x422654,0xb45684,0xbdacff,0xd387bc,0.89,0xff6743,0.67, -4, 277],
    [62,0x48386f,0x23275b,0x080d27,0x22204e,0x49346b,0x96aaff,0x9466bf,0.61,0xaf99fc,0.61,-12, 294],
    [70,0x313462,0x101539,0x050821,0x161b3d,0x253558,0x86aaff,0x664fa3,0.32,0x729dff,0.39,-20, 310]
  ];
  const tmp = new T.Color();
  function update(t) {
    const index = stops.findIndex(row => row[0] > t);
    const b = stops[index < 0 ? stops.length - 1 : index];
    const a = stops[index < 0 ? stops.length - 2 : Math.max(0, index - 1)];
    const f = T.MathUtils.clamp((t-a[0])/(b[0]-a[0] || 1),0,1);
    const mix = i => T.MathUtils.lerp(a[i], b[i], f);
    const color = (dest, i) => dest.setHex(a[i]).lerp(tmp.setHex(b[i]),f);
    const night = T.MathUtils.smoothstep(t, 51, 68);
    skyUniforms.night.value = night;
    skyUniforms.time.value = t;
    dusk.value = T.MathUtils.smoothstep(t,40,61);
    color(scene.fog.color,1);
    ['horizon','middle','zenith','cloudBase','cloudTop'].forEach((key,i) => {
      color(skyUniforms[key].value, i+1).convertLinearToSRGB();
    });
    color(ambient.color,6);
    color(ambient.groundColor,7);
    ambient.intensity = mix(8);
    color(sun.color,9);
    sun.intensity = mix(10);
    const el = mix(11)*Math.PI/180, az = mix(12)*Math.PI/180;
    const disk = skyUniforms.disk.value.set(Math.sin(az)*Math.cos(el), Math.sin(el), -Math.cos(az)*Math.cos(el));
    // Keep the baked key shadows stable and sweep a second light across the skyline.
    rim.position.copy(disk).lerp(tmpMoon,night);
    rim.color.copy(sun.color).lerp(moonlight,night);
    rim.intensity = .84 + night*.72;
  }
  const tmpMoon = new T.Vector3(-.72,.47,.45), moonlight = new T.Color(0x9caaff);
  return { update, skyUniforms, dusk };
}

// One additive point cloud draws warm lamp halos and cool riverbank lights.
function installLights(T, scene, lamps, dusk, clock) {
  const geometry = new T.BufferGeometry();
  const data = lamps.flat();
  const buffer = new T.InterleavedBuffer(new Float32Array(data), 5);
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
  geometry.setAttribute('light',new T.InterleavedBufferAttribute(buffer,2,3));
  const material = new T.ShaderMaterial({
    uniforms: { dusk, clock, height: {value: 1} },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec2 light;
      uniform float height;
      varying vec2 lamp;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(height*light.x/max(1.,-p.z),5.5,135.);
        lamp=vec2(light.y,1.-smoothstep(900.,2900.,-p.z));
      }`,
    fragmentShader: `
      uniform float dusk,clock;
      varying vec2 lamp;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        vec3 hue=lamp.x<.5?vec3(1.,.51,.13):vec3(.32,.68,1.);
        float level=dusk;
        if(lamp.x>1.5){
          hue=vec3(1.,.044,.012);
          level*=.39+.61*pow(.5+.5*cos(clock*4.4),4.);
        }
        float halo=exp(-r*r*5.)*.43+exp(-r*r*60.)*1.75;
        gl_FragColor=vec4(hue*halo,level*lamp.y);
      }`
  });
  const lights = new T.Points(geometry,material);
  scene.add(lights);
  return h => {material.uniforms.height.value=h; lights.visible=dusk.value>0;};
}
