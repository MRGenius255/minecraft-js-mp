// === Платформа ===
let isMobile = false;
const platformMenu = document.getElementById("platformMenu");
const worldMenu = document.getElementById("worldMenu");
document.getElementById("pcBtn").addEventListener("click", ()=>{
  isMobile=false; platformMenu.style.display="none"; worldMenu.style.display="flex";
});
document.getElementById("mobileBtn").addEventListener("click", ()=>{
  isMobile=true; platformMenu.style.display="none"; worldMenu.style.display="flex";
});

// === Выбор мира ===
let worldSize = "4chunk"; 
document.querySelectorAll(".worldBtn").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    worldSize = btn.dataset.size;
    worldMenu.style.display="none";
    document.getElementById("menu").style.display="flex"; 
    console.log("Выбран мир:", worldSize);
  });
});

// === Three.js ===
const scene = new THREE.Scene(); scene.background=new THREE.Color(0x87CEEB);
const camera=new THREE.PerspectiveCamera(75,window.innerWidth/window.innerHeight,0.1,1000);
const renderer=new THREE.WebGLRenderer({antialias:true, canvas:document.getElementById("gameCanvas")});
renderer.setSize(window.innerWidth,window.innerHeight); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;

// === Лампы ===
const dirLight = new THREE.DirectionalLight(0xffffff,1.2);
dirLight.position.set(20,50,20); scene.add(dirLight); scene.add(new THREE.AmbientLight(0x888888));

// === Текстуры ===
const loader = new THREE.TextureLoader();
const textures = {
  grass: loader.load("textures/grass.png"),
  dirt: loader.load("textures/dirt.png"),
  stone: loader.load("textures/stone.png")
};
const materials = {
  grass: new THREE.MeshLambertMaterial({map:textures.grass}),
  dirt: new THREE.MeshLambertMaterial({map:textures.dirt}),
  stone: new THREE.MeshLambertMaterial({map:textures.stone})
};

// === Блоки ===
const blockMeshes={};
const geometry=new THREE.BoxGeometry(1,1,1);
function addBlock(x,y,z,type){ const cube=new THREE.Mesh(geometry,materials[type]); cube.position.set(x,y,z); cube.castShadow=true; cube.receiveShadow=true; scene.add(cube); blockMeshes[`${x},${y},${z}`]=cube;}
function removeBlock(x,y,z){ const key=`${x},${y},${z}`; if(blockMeshes[key]){ scene.remove(blockMeshes[key]); delete blockMeshes[key]; }}

// === Генерация мира ===
function generateTerrain(size){
  let range=15;
  if(size==="2chunk") range=5;
  else if(size==="4chunk") range=10;
  else if(size==="infinite") range=30;

  for(let x=-range;x<=range;x++){
    for(let z=-range;z<=range;z++){
      let y=Math.floor(Math.sin(x*0.3)*2+Math.cos(z*0.3)*2+3);
      for(let layerY=-2;layerY<=y;layerY++){
        let type="dirt";
        if(layerY===y) type="grass";
        if(layerY<0) type="stone";
        addBlock(x,layerY,z,type);
      }
    }
  }
}

// === Камера ===
camera.position.set(0,10,20); camera.lookAt(0,0,0);

// === Управление ===
let pitch=0, yaw=0, keys={}, velocity=new THREE.Vector3(0,0,0), speed=0.15, canJump=false;
document.addEventListener("keydown",e=>{
  const k=e.key.toLowerCase();
  if(!isMobile){ if(["w","в"].includes(k)) keys.forward=true; if(["s","ы"].includes(k)) keys.back=true; if(["a","ф"].includes(k)) keys.left=true; if(["d","в"].includes(k)) keys.right=true; if(k===" ") keys.jump=true; }
});
document.addEventListener("keyup",e=>{
  const k=e.key.toLowerCase();
  if(!isMobile){ if(["w","в"].includes(k)) keys.forward=false; if(["s","ы"].includes(k)) keys.back=false; if(["a","ф"].includes(k)) keys.left=false; if(["d","в"].includes(k)) keys.right=false; if(k===" ") keys.jump=false; }
});
document.addEventListener("mousemove",e=>{ if(document.pointerLockElement===renderer.domElement){ yaw-=e.movementX*0.002; pitch-=e.movementY*0.002; pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch)); }});
renderer.domElement.addEventListener("click",()=>{renderer.domElement.requestPointerLock();});

// === HUD ===
let placedBlocks=0, brokenBlocks=0, selectedBlock="dirt";
const blockInfoEl=document.getElementById("block-info");
const statsEl=document.getElementById("stats");
function updateHUD(){ blockInfoEl.textContent="Выбран блок: "+selectedBlock.charAt(0).toUpperCase()+selectedBlock.slice(1); statsEl.textContent=`Блоков поставлено: ${placedBlocks} | сломано: ${brokenBlocks}`;}
updateHUD();
document.addEventListener("keydown",e=>{ if(e.key==="1") selectedBlock="dirt"; if(e.key==="2") selectedBlock="grass"; if(e.key==="3") selectedBlock="stone"; updateHUD(); });

// === Raycasting ===
const raycaster=new THREE.Raycaster(); const mouse=new THREE.Vector2(0,0);
document.addEventListener("mousedown",e=>{
  if(document.pointerLockElement!==renderer.domElement) return;
  raycaster.setFromCamera(mouse,camera);
  const intersects=raycaster.intersectObjects(Object.values(blockMeshes));
  if(intersects.length>0){
    const hit=intersects[0],p=hit.object.position;
    if(e.button===0){ removeBlock(p.x,p.y,p.z); brokenBlocks++; updateHUD(); }
    else if(e.button===2){ const n=hit.face.normal; addBlock(p.x+n.x,p.y+n.y,p.z+n.z,selectedBlock); placedBlocks++; updateHUD(); }
  }
});
document.addEventListener("contextmenu",e=>e.preventDefault());

// === Мульти-плеер ===
const otherPlayers={};
let ws;
document.getElementById("connectBtn").addEventListener("click", ()=>{
  generateTerrain(worldSize); // Генерируем выбранный мир
  const playerName=document.getElementById("playerName").value||"Player";
  const serverAddr=document.getElementById("serverAddr").value;
  ws=new WebSocket(serverAddr);
  ws.onopen=()=>{ document.getElementById("menu").style.display="none"; ws.send(JSON.stringify({type:"join", name:playerName})); };
  ws.onmessage=(msg)=>{ const data=JSON.parse(msg.data); if(data.type==="update"){ for(const p of data.players){ if(p.id===ws.id) continue; if(!otherPlayers[p.id]) otherPlayers[p.id]=createPlayerMesh(0xff0000); otherPlayers[p.id].position.set(p.x,p.y,p.z); } } };
});

function createPlayerMesh(color=0x00ff00){ const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(0.3,1,4,8),new THREE.MeshStandardMaterial({color})); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh); return mesh; }

function sendPosition(){ if(ws && ws.readyState===WebSocket.OPEN) ws.send(JSON.stringify({type:"position",x:camera.position.x,y:camera.position.y,z:camera.position.z})); }

// === Движение игрока ===
function updateMovement(){
  const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  let moveDir=new THREE.Vector3();
  if(keys.forward) moveDir.add(forward);
  if(keys.back) moveDir.sub(forward);
  if(keys.left) moveDir.sub(right);
  if(keys.right) moveDir.add(right);
  moveDir.normalize().multiplyScalar(speed);
  velocity.x=moveDir.x; velocity.z=moveDir.z;
  if(keys.jump && canJump){ velocity.y=0.25; canJump=false; }
  velocity.y-=0.01;
  camera.position.add(velocity);
  if(camera.position.y<5){ camera.position.y=5; velocity.y=0; canJump=true; }
  camera.rotation.set(pitch,yaw,0);
}

// === Render loop ===
function animate(){ requestAnimationFrame(animate); updateMovement(); renderer.render(scene,camera); if(ws && ws.readyState===WebSocket.OPEN) sendPosition(); }
animate();