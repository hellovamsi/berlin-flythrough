// East is +x, south is +z. Distances are compressed around the original river route.
// Reserve the squares and the main sight lines before generating the background blocks.
const stadtbahn=[[-390,-338],[-40,-332],[220,-387],[465,-404],[588,-351],[760,-143],[819,12],[927,145],[1110,174],[1350,233]];
const berlinSites = [
  // Center x/z and half extents of the open ground around each ensemble.
  [-1140,130,440,231],[-707,95,95,99],[-770,-99,148,101],[-882,-522,190,126],
  [-310,-511,83,70],[257,-945,84,73],[592,-696,110,117],[595,-1290,125,108],[796,-334,53,56],[798,-976,128,112],
  [831,-551,126,108],[889,-234,110,76],[1562,76,108,194],[1280,2,312,194],[813,-403,89,80],
  [1130,301,132,107],[1290,430,67,84],[661,231,96,72],
  [228,1430,564,360],[153,778,126,146],[-412,428,106,166],[-818,645,190,150]
];
function reservedSite(x,z,rx=0,rz=rx) {
  if (x>-417-rx && x<1360+rx && z>-430-rz && z<255+rz) {
    for(let i=1;i<stadtbahn.length;i++){
      const [x0,z0]=stadtbahn[i-1],[x1,z1]=stadtbahn[i];
      if(x<x0-12-rx || x>x1+12+rx)continue;
      const slope=(z1-z0)/(x1-x0);
      if(Math.abs(z-z0-slope*(x-x0)) < 14+rz+Math.abs(slope)*(rx+9))return true;
    }
  }
  if (berlinSites.some(([a,b,w,d])=>Math.abs(x-a)<w+rx && Math.abs(z-b)<d+rz)) return true;
  if (z < -469+rz && z > -1489-rz && Math.abs(x-(417-(z+469)*.0588)) < 29+rx) return true;
  if (x > -1660-rx && x < -198+rx && Math.abs(z-(66-(x+198)*.068)) < 30+rz) return true;
  if (x > 794-rx && x < 2070+rx && Math.abs(z-(-113+(x-794)*.246)) < 43+rz+rx*.23) return true;
  return false;
}

function buildBerlin() {
  const anchors=[];
  const both=[-1,1];
  // Window bands and architectural lighting share one shader, including their instance colors.
  function illumination(power) {
    const mat=new T.MeshLambertMaterial();
    mat.onBeforeCompile=shader=>{
      shader.uniforms.lightLevel=lighting.dusk;
      shader.fragmentShader='uniform float lightLevel;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += vColor.rgb * lightLevel * '+power.toFixed(3)+';'
      );
    };
    mat.customProgramCacheKey=()=> 'landmark-'+power;
    return mat;
  }
  const warm=illumination(.74), bright=illumination(1.7), wash=illumination(.28);
  const chalk=0xffdb9c, amber=0xff9629, frost=0x9deaff, blue=0x398ada, zinc=0x8db0bc;
  function site(name,x,z,y,a=0) {
    anchors.push({name,x,y,z});
    return frame(x,z,a);
  }
  const slab=(g,c,x,y,z,w,h,d,m=wash,a=0)=>box(g,c,x,y,z,w,h,d,a,m);
  const drum=(g,c,x,y,z,r,h,top=r,m=wash,n=24,a=0)=>cyl(g,c,x,y,z,r,h,top,n,a,m);
  const beam=(g,c,p,q,w,m=warm,d=w)=>rod(g,c,p,q,w,d,m);
  function bulb(g,x,y,z,size=19,tone=0) {
    lamps.push([...g.localToWorld(V(x,y,z)).toArray(),size,tone]);
  }
  function plaza(g,w,d) {
    slab(g,0xb09f90,0,.32,0,w,.58,d,clay);
    for(const s of both) for(let x=-w/2+6;x<w/2;x+=16)bulb(g,x,2,s*(d/2-3),15);
  }
  function avenue(x,z,X,Z,width,trees=true) {
    const l=hypot(X-x,Z-z),a=atan2(X-x,Z-z);
    const g=frame((x+X)/2,(z+Z)/2,a);
    slab(g,0x514b58,0,.68,0,width,.19,l,clay);
    slab(g,0x59804c,0,.83,0,width*.16,.18,l,clay);
    for (const s of both) {
      slab(g,0xffbc66,s*width*.47,.88,0,.6,.1,l,warm);
      for(let j=12;j<l;j+=21){
        const t=j-l/2;
        if(trees)tree(g,s*width*.58,t,.85+rand()*.45,.68,false);
        bulb(g,s*width*.42,4,t,21);
        if(rand()<.4){
          const xx=s*.27*width;
          box(g,pick([cream,brick,coal]),xx,1.52,t,2.1,1.5,4.6);
          slab(g,s>0?frost:0xff3120,xx,1.6,t+s*2.35,1.85,.56,.14,bright);
        }
      }
    }
  }
  // Ribbed metal and glass roofs. Along local x, the profile is an ellipse in y/z.
  function vault(g,length,rise,radius,base) {
    const p=(x,i)=>V(x,base+rise*sin(pi*i/16),radius*cos(pi*i/16));
    for(let i=0;i<16;i++){
      const m=p(0,i).lerp(p(0,i+1),.5);
      const q=p(0,i+1).sub(p(0,i));
      put(g,cube,i%3===0?0x4abde6:0x3178a3,0,m.y,m.z,length,.68,q.length()+.085,0,wash,
        new T.Quaternion().setFromUnitVectors(V(0,0,1),q.normalize()));
      for(let x=-length/2;x<=length/2+.1;x+=length/16)
        beam(g,frost,p(x,i),p(x,i+1),.83,warm);
      if(i%3===0)beam(g,frost,p(-length/2,i),p(length/2,i),.72,warm);
    }
    for(const s of both)slab(g,frost,0,base-3,s*radius,length,6,1,warm);
  }
  function cupola(g,x,y,z,r,h,c,ribs,material=wash) {
    put(g,ball,c,x,y,z,r,h,r,0,material);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      const p=u=>V(x+(r+.24)*cos(u)*cos(a),y+(h+.25)*sin(u),z+(r+.24)*cos(u)*sin(a));
      for(let k=0;k<8;k++)beam(g,ribs,p(k*pi/16),p((k+1)*pi/16),.66,warm);
    }
    drum(g,ribs,x,y,z,r+.8,1.8,r+.8,warm,32);
  }
  function flag(g,x,y,z) {
    drum(g,zinc,x,y+7,z,.32,14);
    [gold,brick,coal].forEach((c,i)=>slab(g,c,x+4.4,y+9+i*1.7,z,9,1.7,.32));
  }
  function colonnade(g,n,w,z,h,y=1) {
    for(let j=0;j<n;j++){
      const x=w*(j/(n-1)-.5);
      drum(g,stone,x,y+h/2,z,1.96,h,1.52,warm,10);
      slab(g,cream,x,y+h,z,4.9,1.9,4.9,warm);
    }
  }
  function crown(g,y,w,d,c=chalk) {
    slab(g,c,0,y,0,w+1,1.1,d+1,warm);
  }
  // Unter den Linden and Straße des 17. Juni run through the gate and the Großer Stern.
  avenue(-224,68,-671,98,36);
  avenue(-742,104,-1610,163,43);
  const gate=site('Brandenburger Tor',-705,100,51,1.503);
  plaza(gate,186,73);
  for(const z of [-12,0,12])colonnade(gate,6,85,z,28);
  slab(gate,0xffce81,0,32,0,97,5,34,warm);
  slab(gate,0xb78148,0,35,0,101,2,36);
  slab(gate,cream,0,38,0,75,5,30,warm);
  for(let i=-6;i<=6;i++)slab(gate,trim,i*5.6,32,17.4,1.9,3,.8);
  for(const s of both){
    const side=frame(s*70,0,0,0,gate);
    slab(side,stone,0,9,-3,40,17,19);
    colonnade(side,5,35,10,16);
    crown(side,18,42,29);
    put(side,hip,patina,0,21,0,31,5,21);
  }
  // Four bronze horses, chariot and high wreath.
  for(let j=0;j<4;j++){
    const x=(j-1.5)*5.1;
    put(gate,ball,patina,x,45,5,2.1,2.6,5.3,0,wash);
    beam(gate,copper,V(x,45,8),V(x,50,10),2.6,wash);
    for(const z of [3,8])beam(gate,patina,V(x,45,z),V(x,40,z+1),1.2,wash);
    put(gate,ball,copper,x,50,11,1.55,1.42,2,0,wash);
  }
  drum(gate,patina,0,45,-4,4,9,1.8);
  drum(gate,gold,0,52,-2,.54,12,.54,warm);
  put(gate,ball,gold,0,58,-2,3.8,2.5,.75,0,warm);
  for(let i=-2;i<=2;i++)bulb(gate,i*17,29,14,15);

  const reich=site('Reichstag',-786,-93,82,1.5);
  plaza(reich,255,177);
  slab(reich,stone,0,19,0,186,38,116);
  crown(reich,39,188,119);
  slab(reich,0x566879,0,41,0,166,3,102,clay);
  for(const s of both){
    for(let i=-9;i<=9;i++){
      slab(reich,coal,i*8,23,s*58.3,4,15,1,clay);
      slab(reich,chalk,i*8,8,s*58.5,4,6,1,warm);
    }
    colonnade(reich,8,68,66*s,31,8);
    slab(reich,cream,0,41,s*64,80,5,16,warm);
    for(const u of both){
      const x=75*s,z=u*46;
      slab(reich,stone,x,28,z,34,54,30);
      slab(reich,chalk,x,55,z,36,2,32,warm);
      for(let k=-2;k<=2;k++)slab(reich,coal,x+k*6,42,z+u*15.25,3,14,1,clay);
      flag(reich,x,56,z);bulb(reich,x,56,z,25);
    }
  }
  cupola(reich,0,43,0,36,32,0x4794b6,frost);
  for(let j=1;j<=6;j++){
    const h=j*4.4,r=36*Math.sqrt(1-h*h/1024);
    drum(reich,0xb5e7ee,0,43+h,0,r+.75,.6,r+.75,warm,40);
  }
  drum(reich,coal,0,75,0,6,1);
  // Tiergarten and the gilded figure above the Victory Column.
  const victory=site('Siegessäule',-1340,145,109);
  for(let i=0;i<1200;i++){
    const x=-1660+rand()*790,z=-113+rand()*507;
    if(Math.abs(z-(66-(x+198)*.068))<31||hypot(x+1340,z-145)<90||nearWater(x,z,12))continue;
    tree(world,x,z,1.5+rand()*1.25,0,false);
  }
  drum(victory,0x817772,0,.93,0,88,.32,88,clay,64);
  drum(victory,0x44684c,0,1.3,0,62,.44,62,clay,64);
  for(let i=0;i<36;i++)bulb(victory,72*sin(tau*i/36),3,72*cos(tau*i/36),24);
  drum(victory,0x95484a,0,10,0,26,18,23);
  drum(victory,stone,0,24,0,20,12,20);
  drum(victory,amber,0,31,0,24,3,24,warm);
  drum(victory,stone,0,61,0,10,60,8);
  for(let j=0;j<=4;j++)drum(victory,gold,0,34+j*14,0,11,3,11,bright);
  drum(victory,gold,0,99,0,5,18,2,bright);
  for(const s of both)beam(victory,gold,V(0,99,0),V(s*11,109,-4),4,bright);
  bulb(victory,0,108,0,56);

  // The glass train shed crosses two north-south office slabs.
  const hbf=site('Hauptbahnhof',-880,-524,63,.12);
  plaza(hbf,349,224);
  slab(hbf,coal,0,10,0,304,20,84,clay);
  vault(hbf,301,29,43,26);
  for(const s of both){
    slab(hbf,zinc,s*72,51,0,28,21,190,windows);
    for(const u of both)slab(hbf,zinc,s*72,21,u*70,28,40,51,windows);
    slab(hbf,frost,s*72,62,0,30,1.7,193,warm);
    for(let j=-5;j<=5;j++)slab(hbf,blue,s*72,63,j*16,23,1.2,12,wash);
  }
  for(const z of [-26,-7,7,26])slab(hbf,coal,0,18,z,492,3,5,clay);
  const synagogue=site('Neue Synagoge',-300,-512,98,.38);
  plaza(synagogue,128,107);
  slab(synagogue,0xaa5432,0,20,0,82,40,75);
  for(let k=0;k<6;k++)slab(synagogue,chalk,0,4+k*6,38,82,.94,1);
  for(let k=-3;k<=3;k++)slab(synagogue,0xffb335,k*9,19,39,5,18,.8,warm);
  for(const s of both){
    drum(synagogue,0xab5534,37*s,30,34,9,60,9,wash,8);
    cupola(synagogue,37*s,60,34,9,10,0x255e95,gold);
  }
  drum(synagogue,0x9d542c,0,53,-3,24,27,24);
  cupola(synagogue,0,67,-3,24,26,0x164477,gold);
  for(let i=0;i<16;i++)drum(synagogue,amber,24*cos(i*pi/8),55,24*sin(i*pi/8)-3,1.45,14,1.45,warm,6);
  drum(synagogue,gold,0,94,-3,.82,13,.82,bright);
  bulb(synagogue,0,100,-3,27);

  // North of Mitte, a spire on Zionskirchplatz and the paired water towers.
  const zion=site('Zionskirche',257,-945,102,.57);
  drum(zion,0x646e4c,0,.7,0,71,.52,71,clay,8);
  for(const a of [0,pi/2]){
    const nave=frame(0,0,a,0,zion);
    slab(nave,0xde864c,0,19,0,37,38,86);
    put(nave,hip,0x427573,0,46,0,28,17,64,0,wash);
    for(const s of both)for(let k=-2;k<=2;k++)slab(nave,amber,s*19.1,21,k*12,1,18,6,warm);
  }
  slab(zion,0xe68c47,0,37,36,26,74,25);
  for(const y of [26,54,70])slab(zion,chalk,0,y,36,28,2,27,warm);
  for(let k=-1;k<=1;k++)slab(zion,coal,k*7,62,49,4,13,1,clay);
  drum(zion,patina,0,91,36,18,36,0,wash,8);
  bulb(zion,0,109,36,24);
  const waterTower=site('Wasserturm',790,-970,80);
  drum(waterTower,0x4d7551,0,.62,0,111,.5,111,clay,32);
  for(let i=0;i<48;i++){
    const a=i*pi/24;
    tree(waterTower,100*cos(a),100*sin(a),1.52,1,false);
    if(i%2===0)bulb(waterTower,80*cos(a),3,80*sin(a),21);
  }
  for(const [x,z,r,h] of [[-18,15,28,53],[42,-26,10,86]]){
    drum(waterTower,0xbc593a,x,h/2,z,r,h,r,wash,32);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      slab(waterTower,0xf5ab71,x+r*cos(a),h*.46,z+r*sin(a),1,h*.91,1.3);
      if(r>12)for(let j=0;j<4;j++)slab(waterTower,amber,x+r*1.013*cos(a+.19),7+j*9,z+r*1.013*sin(a+.19),3.7,5,3.7,warm);
    }
    drum(waterTower,chalk,x,h,z,r+2,2,r+2,warm);
    drum(waterTower,0x456874,x,h+6,z,r+3,11,0,wash,32);
  }

  // Rosa-Luxemburg-Platz: the theater's rounded portico faces the open southern corner.
  const theater=site('Volksbühne',592,-696,52,-.22);
  plaza(theater,161,182);
  drum(theater,0xffd9a8,0,18,8,50,36,50,wash,40);
  drum(theater,0x3f454e,0,21,8,50.4,22,50.4,clay,40);
  drum(theater,chalk,0,35,8,51,3,51,warm,40);
  drum(theater,0x53787a,0,39,8,48,5,39,wash,40);
  for(let i=-6;i<=6;i++){
    const a=i*.157;
    drum(theater,stone,50.8*sin(a),21,8+50.8*cos(a),1.87,26,1.87,warm,8);
    if(i%2===0)bulb(theater,53*sin(a),7,8+53*cos(a),11);
  }
  slab(theater,stone,0,23,-25,93,46,74,windows);
  slab(theater,0x697175,0,49,-29,72,8,56);
  for(let j=0;j<5;j++)slab(theater,0xa7bec0,0,54,j*9-47,62,3,4);
  for(const s of both)for(let k=0;k<8;k++)tree(theater,s*66,k*20-72,1.28,.6,false);
  const brewery=site('Kulturbrauerei',595,-1290,104,.14);
  plaza(brewery,235,191);
  for(const [x,z,w,d,h] of [[-81,0,47,146,36],[79,-12,56,131,43],[0,-63,143,39,26],[4,60,107,39,32]]){
    slab(brewery,0xffab5a,x,h/2,z,w,h,d,windows);
    put(brewery,hip,0x9e482f,x,h+5,z,w*.74,11,d*.74,0,wash);
    for(const s of both)slab(brewery,0xff8d39,x,h,z+s*d/2,w,1.9,1,warm);
  }
  drum(brewery,0xcc5830,48,57,-34,10,114,6);
  for(let j=0;j<5;j++)drum(brewery,trim,48,100+j*3,-34,7,1,7,warm);
  bulb(brewery,48,115,-34,25,2);
  slab(brewery,0xd66f38,-69,28,43,33,56,32,windows);
  drum(brewery,patina,-69,69,43,24,28,3,wash,4,pi/4);
  // A diagonal boulevard splits the northern blocks and carries a pair of tram tracks.
  avenue(417,-469,477,-1489,39);
  for(const s of both)slab(world,0x95abc4,447+1.9*s,1,-979,.32,.14,1022,wash,-.0588);
  const tram=frame(448,-1000,-.0588);
  for(let j=0;j<5;j++){
    slab(tram,gold,0,2,j*13,4,3.8,12.7,warm);
    slab(tram,0x244052,0,3,j*13,4.2,1.8,12.7);
    slab(tram,cream,0,4.15,j*13,3.8,.49,12.7,warm);
  }

  // Alexanderplatz's astronomical clockwork, including the suspended planetary rings.
  const clock=frame(798,-334,.29);
  drum(clock,0x93806d,0,.82,0,35,.78,35,clay,32);
  drum(clock,cream,0,6,0,2,12);
  drum(clock,0xcc925a,0,15,0,11,8,11,warm);
  for(let j=0;j<24;j++){
    const a=j*pi/12;
    slab(clock,coal,11*sin(a),15,11*cos(a),.51,7,.6,clay,a);
  }
  for(const h of [11,19])drum(clock,cream,0,h,0,11.8,.83,11.8,warm);
  drum(clock,zinc,0,23,0,.48,10);
  for(let k=1;k<=3;k++){
    const pt=t=>V(4*k*sin(t),22+k*1.6,4*k*cos(t));
    for(let i=0;i<24;i++)beam(clock,cream,pt(i*pi/12),pt((i+1)*pi/12),.33,warm);
    put(clock,ball,gold,...pt(k*2).toArray(),1.42,1.42,1.42,0,bright);
  }
  for(let j=0;j<6;j++)bulb(clock,25*sin(j*pi/3),2,25*cos(j*pi/3),12);


  // Alexanderplatz. The blue hotel has a broad glazed face and white end walls.
  const hotel=site('Park Inn · Alexanderplatz',813,-530,155,-.61);
  plaza(hotel,205,158);
  slab(hotel,zinc,0,10,0,162,20,90,windows);
  slab(hotel,0x556975,0,20.5,0,162,1.3,90,clay);
  for(const s of both){
    for(let i=0;i<8;i++){
      slab(hotel,0x8c949d,i*17-59,21.5,s*33,9,1.1,8,clay);
      bulb(hotel,i*20-70,19,s*45,15,1);
    }
    for(let k=-2;k<=2;k++)tree(hotel,s*95,k*23,1.12,.69,false);
  }
  slab(hotel,0x214669,0,82,0,93,140,43,wash);
  for(const s of both){
    slab(hotel,0xe5e6db,s*46,82,0,5,142,45);
    for(let j=0;j<34;j++){
      const y=22+j*3.79;
      slab(hotel,0x439dd3,0,y,s*22,89,2.4,.84,j%6===0?warm:wash);
      for(let k=0;k<8;k++)if(rand()<.4)slab(hotel,pick([frost,chalk]),k*11-38,y,s*22.6,8,2,.48,warm);
    }
    for(let k=-5;k<=5;k++)slab(hotel,zinc,k*7.7,85,s*23,.72,132,.6);
  }
  crown(hotel,154,96,46,frost);
  slab(hotel,coal,0,157,0,59,5,28,clay);
  for(const s of both){
    drum(hotel,silver,33*s,168,0,.74,30);
    bulb(hotel,s*33,183,0,24,2);
  }

  // A glazed Stadtbahn shed and elevated tracks behind the TV tower.
  const station=frame(674,-247,-.88);
  slab(station,0x934032,0,6,0,207,12,42);
  vault(station,211,15,23,16);
  for(let k=-9;k<=9;k++)slab(station,amber,k*11,5,21.2,7,8,.7,warm);
  const rail=stadtbahn;
  for(let i=1;i<rail.length;i++){
    const [x,z]=rail[i-1],[X,Z]=rail[i];
    const g=frame((x+X)/2,(z+Z)/2,atan2(X-x,Z-z));
    const l=hypot(X-x,Z-z);
    slab(g,0x695a51,0,11,0,14,2,l+4,clay);
    for(const s of both)slab(g,0xb7b8ab,5*s,12.3,0,.7,.5,l+4);
    for(let j=0;j<l;j+=22){
      slab(g,0x875741,0,5,j-l/2,11,10,3,clay);
      bulb(g,6,13,j-l/2,11);
    }
    if(i===2||i===7)for(let j=-3;j<=3;j++){
      slab(g,0xce3320,3.4,14,j*15,4,3.5,14.7);
      slab(g,gold,3.4,15,j*15,4.2,1.6,14.4,warm);
      slab(g,coal,3.4,16.3,j*15,4.35,.76,14.7,clay);
    }
  }

  // Paving bands, street kiosks and lamps extend across Alexanderplatz.
  for(let j=0;j<=6;j++){
    slab(world,0xc0ad99,780+j*13,.52,-376,1.6,.1,78,clay);
    bulb(world,780+j*13,1.4,-411,13);
    if(j%2===0){
      slab(world,0xa76d56,757+j*18,3,-397,11,6,9,windows);
      put(world,hip,0xe68c43,757+j*18,8,-397,8,5,7,0,wash);
    }
  }
  const congress=site('Haus des Lehrers · bcc',904,-215,60,.18);
  plaza(congress,176,112);
  slab(congress,0xb2d4d7,25,33,0,41,66,85,windows);
  for(const s of both){
    slab(congress,cream,25,34,s*43,43,67,2);
    // A band of small colored tiles evokes the frieze without using an image.
    for(let j=-11;j<=11;j++)for(let k=0;k<3;k++){
      const c=pick([0x148995,0xe66a29,0x237fb2,0xfed14b,0xcd3120,0xf4dfa3]);
      slab(congress,c,25+s*21.5,12+k*3.2,j*3.72,1.4,3.24,3.76,warm);
    }
  }
  slab(congress,cream,25,67,0,46,1.5,88,warm);
  slab(congress,glass,-36,8,0,65,16,76,windows);
  slab(congress,cream,-36,17,0,70,2,80,warm);
  cupola(congress,-36,18,0,32,14,0xb3dbe2,frost);

  // The straight, broad Karl-Marx-Allee culminates in matching domed towers.
  avenue(793,-113,2080,204,62);
  const kma=frame(1562,76,-Math.atan(.246));
  anchors.push({name:'Frankfurter Tor',x:1562,y:100,z:76});
  for(const s of both){
    const g=frame(0,s*92,0,0,kma);
    for(const dx of [-91,91]){
      slab(g,stone,dx,21,0,137,42,38,windows);
      slab(g,chalk,dx,43,0,138,1.6,39,warm);
      for(let j=-3;j<=3;j++)slab(g,cream,dx+j*18,23,-s*19.5,1.4,38,1.5);
    }
    slab(g,stone,0,37,0,47,74,47,windows);
    for(const y of [52,70,75])crown(g,y,48,48);
    drum(g,stone,0,81,0,18,12);
    for(let j=0;j<12;j++)drum(g,chalk,19*cos(j*pi/6),84,19*sin(j*pi/6),1.41,16,1.41,warm,8);
    cupola(g,0,93,0,20,15,0x317987,0x4db8b5);
    drum(g,gold,0,111,0,1.7,11,.45,bright);
    bulb(g,0,116,0,29);
  }
  for(let j=0;j<4;j++)for(const s of both){
    const g=frame(-557+j*116,85*s,0,0,kma);
    slab(g,0xffd5a5,0,18,0,97,36,29,windows);
    slab(g,0x625155,0,37.57,0,94,.6,27,clay);
    for(let n=-2;n<=2;n++)slab(g,0x85726a,n*16,38,3,6,1.3,4,clay);
    crown(g,37,97,30);
    for(const k of both)slab(g,stone,43*k,21,0,14,42,38,windows);
  }

  // East Side: elliptical arena, stepped high-rise and a painted strip beside the water.
  const arena=site('Uber Arena',1130,302,59,-.34);
  plaza(arena,214,177);
  const ellipse=new T.CylinderGeometry(1,1,1,48);
  for(const [y,h,r,c,m] of [[20,40,1,0x253951,wash],[12,3,1.01,0x49cfff,bright],[35,4,1.01,0x496dff,bright],[42,8,1,0x8599af,wash],[47,4,.85,0x58638c,wash],[50,3,.6,0x334363,wash]]){
    put(arena,ellipse,c,0,y,0,99*r,h,72*r,0,m);
  }
  for(let i=0;i<48;i++){
    const a=tau*i/48;
    slab(arena,zinc,99*cos(a),24,72*sin(a),1.4,32,1.4,warm);
    if(i%3===0)bulb(arena,99*cos(a),35,72*sin(a),21,1);
  }
  const edge=site('EDGE East Side',1289,426,151,-.35);
  for(const [y,w,d,h] of [[23,81,61,46],[72,66,49,52],[126,58,43,56]]){
    slab(edge,0x6baac4,0,y,0,w,h,d,windows);
    crown(edge,y+h/2,w,d,frost);
    for(const s of both)for(let k=-4;k<=4;k++)slab(edge,0xb5e7ee,k*w/9,y,s*(d/2+.5),1,h,1);
  }
  for(const s of both)bulb(edge,25*s,155,0,23,2);
  const gallery=frame(790,445,ba);
  for(let j=-26;j<=25;j++){
    const c=pick([0x3abcff,0xd9475d,0xffa43e,0x4768bf,0x5bb891,cream]);
    slab(gallery,c,0,3,j*4,1,5.9,4,wash);
    slab(gallery,chalk,0,6,j*4,1.36,.41,4,warm);
  }

  // South: red roofs on the Spree, the zinc zigzag in Kreuzberg and the former airfield.
  const museum=site('Märkisches Museum',661,231,75,.3);
  plaza(museum,144,102);
  for(const [x,z,w,h,d] of [[0,0,85,24,36],[-48,8,31,34,61],[40,-18,28,30,44]]){
    slab(museum,brick,x,h/2,z,w,h,d);
    put(museum,hip,0xe76534,x,h+8,z,w*.74,17,d*.74,0,wash);
    for(const s of both){
      for(let j=0;j<5;j++){
        const X=x+(j-2)*w/6;
        const Z=z+s*(d/2+.26);
        slab(museum,rust,X,h*.53,Z,w*.115,h*.38,.7,clay);
        slab(museum,glass,X,h*.53,Z+s*.39,w*.09,h*.32,.5,windowsLit);
        put(museum,ball,glass,X,h*.69,Z+s*.39,w*.045,w*.05,.29,0,windowsLit);
        slab(museum,trim,X,h*.36,Z+s*.52,w*.13,.7,.83);
        slab(museum,brick,X,h*.52,Z+s*.71,.39,h*.33,.3);
        slab(museum,rust,x+s*(w/2+.22),h*.53,z+(j-2)*d/6,.5,h*.37,d*.105,clay);
      }
    }
    for(const y of [2,h*.28,h-1])slab(museum,0xe28250,x,y,z,w+1,.95,d+1);
    for(let k=-2;k<=2;k++)slab(museum,rust,x+k*w/6,h+7,z+d*.33,3,9,2,clay);

  }
  slab(museum,rust,23,34,13,22,68,22);
  for(let j=0;j<4;j++){
    const face=frame(23,13,j*pi/2,0,museum);
    for(let i=-1;i<=1;i++){
      portal(face,5*i,53,11.19,3.35,12,coal,0xc16142);
      portal(face,5*i,24,11.19,2.9,14,glass,0xb8472e);
    }
    for(let k=-5;k<=5;k++)slab(face,trim,k*1.93,48,11.4,.74,2,.81);
    for(const s of both)slab(face,brick,s*10,34,11.09,1,64,.61);
  }
  drum(museum,patina,23,92,13,.4,6);
  put(museum,ball,gold,23,94,13,.86,.86,.86,0,warm);
  for(const s of both)bulb(museum,23+s*10,64,24,20);

  drum(museum,0xd95634,23,78,13,17,26,.1,wash,4,pi/4);
  for(const y of [41,50,67])slab(museum,chalk,23,y,13,23,1.3,23,warm);
  const jm=site('Jüdisches Museum',153,778,43,-.19);
  plaza(jm,224,234);
  const line=[[-78,-82],[45,-53],[-54,-5],[70,32],[17,90]];
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[X,Z]=line[i],len=hypot(X-x,Z-z);
    const g=frame((x+X)/2,(z+Z)/2,atan2(X-x,Z-z),0,jm);
    slab(g,0x9dcae1,0,16,0,28,32,len+14);
    for(const s of both){
      slab(g,0x90dafa,12*s,32.4,0,1.1,.7,len+8,warm);
      for(let j=0;j<9;j++){
        const a=(j-4)*len/10;
        beam(g,coal,V(14.3*s,5,a-7),V(14.3*s,28,a+14*rand()),1.2,clay);
      }
    }
    slab(g,coal,0,32.4,5,11,1,12,clay);
  }
  const field=site('Tempelhofer Feld',228,1268,50);
  slab(field,0x406640,0,.49,168,1122,.37,684,clay);
  for(const z of [178,405]){
    slab(field,0x555361,0,.77,z,957,.15,36,clay);
    for(let j=-20;j<=20;j++){
      slab(field,0x9e9a80,j*23,.92,z,11,.17,1.8);
      for(const s of both)slab(field,0x97a297,j*23,.9,z+s*16,22,.12,.9);
    }
  }
  // Segment the sweeping terminal arc and overhang the apron with a thin cantilever.
  for(let j=-18;j<=18;j++){
    const a=j*.058,g=frame(-310*sin(a)-90,251-310*cos(a),a,0,field);
    slab(g,stone,0,20,0,20,40,78,windows);
    slab(g,0xa7bab5,0,41,10,20,3.8,100);
    slab(g,0xffb655,0,39,58,18,2,2,warm);
    if(j%2===0)bulb(g,0,15,45,19);
  }
  slab(field,stone,-91,24,-117,143,48,59,windows);
  slab(field,cream,-91,49,-117,148,3,64);

  // The two matching domes and the Konzerthaus frame Gendarmenmarkt.
  const square=site('Gendarmenmarkt',-412,428,82,.10);
  plaza(square,201,293);
  for(const s of both){
    const g=frame(5,94*s,0,0,square);
    slab(g,stone,-28,15,0,91,30,60);
    put(g,hip,0x487274,-34,33,0,60,15,45,0,wash);
    const tower=frame(15,0,0,0,g);
    slab(tower,stone,0,18,0,58,36,58);
    crown(tower,37,59,58);
    drum(tower,0xbc845c,0,52,0,19,32);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      drum(tower,stone,22*cos(a),52,22*sin(a),1.76,26,1.66,warm,8);
    }
    drum(tower,chalk,0,66,0,25,3,25,warm);
    cupola(tower,0,68,0,23,23,0x237770,0x82c9b9);
    drum(tower,gold,0,95,0,2.8,9,.5,bright);
    bulb(tower,0,99,0,21);
  }
  const concert=frame(-41,0,pi/2,0,square);
  slab(concert,stone,0,19,0,112,38,64);
  colonnade(concert,7,56,40,26,13);
  for(let i=0;i<8;i++)slab(concert,stone,0,1.5+i*1.52,60-i*2.7,56,1.7,15);
  gable(concert,43,41,70,12,trim);
  put(concert,hip,0x457679,0,41,0,79,10,46,0,wash);
  slab(concert,chalk,0,40,38,72,2,14,warm);

  // Potsdamer Platz: radial roof, curved glass tower, terracotta setbacks.
  const pots=site('Potsdamer Platz',-818,645,145,.29);
  plaza(pots,327,246);
  const tent=frame(-68,-34,0,0,pots);
  drum(tent,0x33557e,0,23,0,90,46,90,wash,32);
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    const edge=V(82*cos(a),56+6*cos(2*a),72*sin(a));
    const top=V(0,122,0);
    beam(tent,i%2?0xa38bff:0x6cbfff,edge,top,1.7,bright);
    beam(tent,0x796fff,edge,V(0,99,0),12,wash,9);
    beam(tent,0x97ccff,V(89*cos(a),4,89*sin(a)),edge,1,warm);
  }
  drum(tent,0x6851ce,0,76,0,78,46,2,warm,32);
  drum(tent,frost,0,107,0,6,36,2,bright);
  bulb(tent,0,121,0,33,1);
  const glassTower=frame(59,-79,.3,0,pots);
  slab(glassTower,0x4c90a8,0,71,0,47,142,58,windows);
  for(let j=0;j<37;j++){
    const y=2+j*3.85;
    drum(glassTower,0x24649c,0,y,22,24,3.8,24,wash,22);
    drum(glassTower,j%3?0x539fbe:frost,0,y+1.9,22,24.5,.9,24.5,j%3?wash:warm,22);
  }
  crown(glassTower,144,47,57,frost);
  const red=frame(94,59,.3,0,pots);
  for(let j=0;j<5;j++){
    const w=73-8*j,d=67-7*j;
    slab(red,0xc25635,0,13+j*25,0,w,25,d,windows);
    slab(red,0xff904d,0,25+j*25,0,w+1,1,d+1,warm);
    for(const s of both)for(let k=-3;k<=3;k++)slab(red,brick,k*w/7,13+j*25,s*d/2,2.1,25,1.6);
  }
  bulb(red,0,126,0,24,2);
  // Light the original crossing for the return view. Preserve its daytime brickwork.
  anchors.push({name:'Oberbaumbrücke',x:920,y:45,z:650});
  for(const s of both){
    for(const y of [17.6,22.9,30.7])drum(bridge,0xff9637,23*s,y,2,y>25?4.1:5.84,.5,undefined,bright,12);
    bulb(bridge,23*s,42.5,2,23);
    for(let j=0;j<13;j++)bulb(bridge,s*(2+j*8),10,-7,14);
  }
  // The longest western faces need depth at the shallow view angle from the tower.
  for(const s of both){
    for(let i=-6;i<=6;i++){
      slab(reich,coal,93.3*s,20,i*6.2,1.1,16,3.8,clay);
      slab(reich,chalk,94*s,14,i*6.2,1,2.1,4,warm);
    }
    const base=frame(5,94*s,0,0,square);
    for(const side of both)for(let k=-2;k<=2;k++){
      slab(base,coal,29.3*side,16,k*10,.9,17,5,clay);
      slab(base,chalk,29.9*side,11,k*10,1.1,6,3,warm);
      slab(base,coal,k*10,16,29.3*side,5,17,.9,clay);
      slab(base,chalk,k*10,11,30*side,3,6,.9,warm);
    }
    if(s===1)for(let k=-7;k<=7;k++)slab(concert,coal,k*7,22,32.24,3.6,17,.8,clay);
    for(let k=-4;k<=4;k++){
      slab(zion,amber,k*4,24,44,.95,13,1,warm);
      slab(synagogue,0xf0af6b,s*41,19,k*8,1,19,3,warm);
    }
    for(let k=-2;k<=2;k++)slab(synagogue,coal,s*41.4,28,k*13,1.5,8,7.5,clay);
  }
  // Stone landings, pilasters, courtyard paths and rows of lime trees.
  for(let i=0;i<5;i++){
    slab(gate,stone,0,i*.32,0,105-i*1.1,.29,47-i*2.7);
    slab(reich,trim,0,i*1.44,75-i*2.7,85-i*1.5,1.5,18);
  }
  for(const s of both){
    for(let i=0;i<14;i++){
      tree(world,-594+i*25,103+s*50-i*1.8,1.17,.54,false);
      tree(world,-412+92*s,305+i*18,1.05,.48,false);
      tree(world,-610+i*16,-176+s*54,1.46,0,false);
    }
    for(let k=-4;k<=4;k++){
      slab(gate,0xb08357,85*s,4,k*3,.74,6,1);
      tree(reich,112*s,k*15,1.12,.62,false);
      tree(pots,151*s,k*22,1.29,.62,false);
    }
  }
  // Bode-Museum at the northwestern end of Museum Island and its curved entrance.
  const bode=site('Bode-Museum',-166,-163,56,-2.16);
  drum(bode,stone,0,12,8,24,24,24,wash,28);
  drum(bode,chalk,0,26,8,25,2,25,warm,28);
  cupola(bode,0,27,8,22,22,0x497979,0x91beb0);
  drum(bode,patina,0,50,8,3.2,8,2);
  for(let i=0;i<16;i++){
    const a=pi*i/8;
    drum(bode,cream,24*sin(a),14,8+24*cos(a),1.1,20,1.1,warm,8);
  }
  for(const s of both){
    const wing=frame(16*s,-23,-s*.45,0,bode);
    slab(wing,stone,0,11,0,21,22,48,windows);
    put(wing,hip,0x576473,0,25,0,16,8,35);
  }
  // Low border blocks create a street edge for the main squares.
  for(let [x,z,w,d,a] of [[-558,-29,113,51,.1],[-610,186,159,47,.09],[-720,257,142,54,.06],[-635,355,142,54,.25],[-652,446,161,53,.13],[-487,21,128,28,.04],[-440,-45,72,49,.09],[210,-503,132,46,.13],[507,-550,154,58,.28],[1167,-107,114,39,-.24],[1386,-58,121,39,-.24],[523,571,157,49,-.38]]){
    const row=frame(x,z,a);
    for(let i=-1;i<=1;i++){
      const h=21+rand()*13;
      slab(row,pick(walls),w*i/3,h/2,0,w/3,h,d,windows);
      put(row,hip,pick(roofs),w*i/3,h+3,0,w*.24,6,d*.72);
      slab(row,trim,w*i/3,h,0,w/3+1,1,d+1);
    }
  }
  // Foot traffic routes and lines of trees around the former airfield.
  for(const s of both)for(let k=0;k<15;k++){
    tree(jm,98*s,-94+13*k,1.37,.64,false);
    tree(jm,k*13-92,106*s,1.25,.64,false);
  }
  for(const s of both){
    for(let k=0;k<15;k++)tree(arena,s*110,-90+k*12,1.1,.19,false);
    for(let k=0;k<12;k++)tree(kma,k*43-650,s*132,1.15,.22,false);
  }
  // Park paths follow the old airfield perimeter. The parallel runways remain unlit.
  for(let i=0;i<172;i++){
    const a=i*tau/172;
    const x=542*Math.sign(sin(a))*Math.pow(Math.abs(sin(a)),.52);
    const z=161+322*Math.sign(cos(a))*Math.pow(Math.abs(cos(a)),.52);
    tree(field,x,z,1.04+rand()*.66,.5,false);
    if(i%3===0)bulb(field,x+4,3,z,19);
  }
  for(let j=-18;j<=18;j++){
    const a=j*.058,g=frame(-310*sin(a)-90,251-310*cos(a),a,0,field);
    slab(g,chalk,0,38,-39,19.5,1.5,2,warm);
    slab(g,0x394751,0,43,9,1,1.3,96,clay);
  }
  for(const dx of [-153,-31]){
    slab(field,0xb6b8bf,dx,37,-125,19,68,22,windows);
    slab(field,amber,dx,71,-125,19,2,22,warm);
    bulb(field,dx,73,-125,22,2);
  }
  // Narrow roofline lights on the blue arena and additional ribs on the office tower.
  for(let i=-4;i<=4;i++){
    const rx=86*Math.sqrt(1-i*i/21);
    slab(arena,blue,0,51,i*11,rx*1.4,.6,.87,wash);
  }
  for(const [y,w,d,h] of [[23,81,61,46],[72,66,49,52],[126,58,43,56]]){
    for(const s of both)for(let k=-3;k<=3;k++)slab(edge,0x6daeea,s*(w/2+.5),y,k*d/7,1,h,1,warm);
  }
  for(let j=0;j<95;j++){
    const x=rand()*225-80,z=rand()*170-80;
    if(Math.abs(x)<53&&Math.abs(z)<59)continue;
    tree(zion,x,z,.94+rand()*.57,.53,false);
  }
  for(const s of both)for(let j=0;j<32;j++){
    tree(kma,-720+j*38,s*(47+rand()*6),1.18,.4,false);
    if(j%2===0)bulb(kma,-720+j*38,4,43*s,14);
  }
  for(let j=-2;j<=2;j++){
    const g=frame(31*j,61,0,0,kma);
    for(const s of both)slab(g,0xd19a6c,0,.91,-61+30*s,3,.18,12);
  }


  // Back courts on Karl-Marx-Allee, broken into shallow wings and small gardens.
  for(let j=0;j<7;j++){
    const dx=-540+88*j;
    const g=frame(dx,-157,0,0,kma);
    slab(g,0x768c56,0,.39,0,82,.35,88,clay);
    slab(g,pick(walls),-29,13,0,18,26,75,windows);
    slab(g,pick(roofs),-29,27,0,19,2,76,clay);
    slab(g,pick(walls),8,12,-26,56,24,20,windows);
    slab(g,pick(roofs),8,25,-26,58,2,21,clay);
    for(let i=0;i<6;i++)tree(g,rand()*42-13,rand()*46-7,1.33,.68,false);
    for(const s of both)bulb(g,s*22,4,-42,15);
  }
  for(let j=0;j<6;j++){
    const g=frame(-586+j*94,147,0,0,kma);
    slab(g,0x759448,0,.39,0,89,.35,52,clay);
    for(let i=0;i<11;i++)tree(g,rand()*79-40,rand()*49-24,1.37,.64,false);
    if(j<5){
      slab(g,pick(walls),-10,12,0,55,24,21,windows);
      slab(g,pick(roofs),-10,25,0,56,2,22,clay);
    }
    bulb(g,29,4,0,18);
  }
  for(let j=-4;j<=4;j++){
    tree(theater,82,17*j,1.32,.42,false);
    tree(theater,-84,17*j,1.2,.42,false);
    bulb(theater,-75,2,17*j,14);
    bulb(theater,75,2,17*j,14);
    slab(theater,0xdac6a0,j*7,.68,73,3,.08,16,clay);
  }
  const garden=frame(569,-853);
  slab(garden,0x68904b,0,.4,0,149,.4,93,clay);
  for(let j=0;j<54;j++)tree(garden,rand()*131-65,rand()*81-40,1.5,.7,false);
  // Tie the eastern approach to the rest of the river promenade.
  for(const [x,z,a,w] of [[225,415,-1.7,84],[-96,270,-.87,76],[-477,-278,-1.4,139]]){
    crossing(x,z,a,w);
    for(let j=-4;j<=4;j++)bulb(world,x+cos(a)*j*w/10,8,z-sin(a)*j*w/10,12);
  }
  for(const [x,z,a] of [[289,308,1.35],[-467,-285,1.6],[1192,858,ba]]){
    const ship=boat(x,z,a,1.16);
    for(let j=-3;j<=3;j++)bulb(ship,0,4,j*3,11);
  }
  return anchors;
}

// Optional location guide, projected from the same world coordinates as the models.
// Lives outside the WebGL canvas so the clean movie and GIF have no text burned in.
function panoramaGuide(anchors, camera) {
  const button=document.getElementById('places');
  const layer=document.getElementById('names');
  const tags=anchors.map(({name,x,y,z})=>{
    const tag=document.createElement('span');
    tag.textContent=name;
    layer.appendChild(tag);
    return {tag,point:new THREE.Vector3(x,y+3,z),bearing:Math.atan2(x-485,-135-z)*180/Math.PI};
  });
  let enabled=true;
  button.onclick=()=>{
    enabled=!enabled;
    button.setAttribute('aria-pressed',String(enabled));
    layer.hidden=!enabled;
    if(enabled)project(now);
  };
  function project(t) {
    button.hidden=t<74;
    layer.hidden=!enabled||t<74;
    if(layer.hidden)return;
    const w=innerWidth,h=innerHeight, yaw=-camera.rotation.y*180/Math.PI;
    const boxes=[];
    const visible=[];
    for (const item of tags) {
      const {tag,bearing,point}=item;
      tag.style.opacity=0;
      const diff=Math.abs((bearing-yaw+540)%360-180);
      if(diff>36)continue;
      const p=point.clone().project(camera);
      const x=(p.x+1)*w/2,y=(1-p.y)*h/2;
      if(y<95||y>h*.83||Math.abs(p.x)>.86||(x<w*.44&&y>h*.74))continue;
      visible.push({...item,x,y,diff});
    }
    for(const {tag,x,y,diff} of visible.sort((a,b)=>a.diff-b.diff)){
      const radius=tag.offsetWidth/2+6;
      if(x<radius||x>w-radius||boxes.length>=(w<680?2:3))continue;
      const short=tag.textContent==='Brandenburger Tor';
      const stem=Math.round(Math.min(h*(short ? .041 : .074),short?42:66));
      const top=y-stem-12;
      if(top<h*.105||boxes.some(b=>Math.abs(x-b.x)<radius+b.radius && Math.abs(top-b.top)<34))continue;
      const opacity=Math.min(1,(36-diff)/9,(x-radius)/45,(w-x-radius)/45,(t-74)*3);
      if(opacity<=0)continue;
      boxes.push({x,top,radius});
      tag.style.left=x+'px';
      tag.style.top=(y-stem)+'px';
      tag.style.setProperty('--stem',stem+'px');
      tag.style.opacity=opacity;
    }
  }
  return project;
}
