import { useState, useEffect, useRef, useCallback } from "react";

// ─── Pure-JS GIF89a Encoder ───
class GIFEncoder {
  constructor(w, h) { this.width=w; this.height=h; this.frames=[]; this.delay=80; }
  setDelay(ms) { this.delay=ms; }
  addFrame(ctx) { this.frames.push(ctx.getImageData(0,0,this.width,this.height)); }
  encode() {
    const {width,height,frames,delay}=this;
    if(!frames.length) return null;
    const colorMap=new Map(),palette=[],indexedFrames=[];
    for(const frame of frames){
      const indices=new Uint8Array(width*height);
      for(let i=0;i<frame.data.length;i+=4){
        const r=frame.data[i],g=frame.data[i+1],b=frame.data[i+2];
        const qr=(r>>3)<<3,qg=(g>>3)<<3,qb=(b>>3)<<3;
        const key=(qr<<16)|(qg<<8)|qb;
        let idx;
        if(colorMap.has(key)){idx=colorMap.get(key);}
        else{idx=palette.length;if(idx<256){palette.push([qr,qg,qb]);colorMap.set(key,idx);}
        else{let best=Infinity,bi=0;for(let j=0;j<palette.length;j++){const dr=palette[j][0]-qr,dg=palette[j][1]-qg,db=palette[j][2]-qb;const d=dr*dr+dg*dg+db*db;if(d<best){best=d;bi=j;}}idx=bi;}}
        indices[i/4]=idx;
      }
      indexedFrames.push(indices);
    }
    while(palette.length<256)palette.push([0,0,0]);
    const out=[];
    const w8=(b)=>out.push(b&0xFF),w16=(v)=>{w8(v);w8(v>>8);},ws=(s)=>{for(let i=0;i<s.length;i++)w8(s.charCodeAt(i));};
    ws("GIF89a");w16(width);w16(height);w8(0xF7);w8(0);w8(0);
    for(let i=0;i<256;i++){w8(palette[i][0]);w8(palette[i][1]);w8(palette[i][2]);}
    w8(0x21);w8(0xFF);w8(11);ws("NETSCAPE2.0");w8(3);w8(1);w16(0);w8(0);
    for(let f=0;f<indexedFrames.length;f++){
      w8(0x21);w8(0xF9);w8(4);w8(0x04);w16(Math.round(delay/10));w8(0);w8(0);
      w8(0x2C);w16(0);w16(0);w16(width);w16(height);w8(0);
      const minCode=8;w8(minCode);
      const lzw=this._lzw(indexedFrames[f],minCode);
      let pos=0;
      while(pos<lzw.length){const chunk=Math.min(255,lzw.length-pos);w8(chunk);for(let i=0;i<chunk;i++)w8(lzw[pos++]);}
      w8(0);
    }
    w8(0x3B);
    return new Uint8Array(out);
  }
  _lzw(indices,minCodeSize){
    const clearCode=1<<minCodeSize,eoiCode=clearCode+1;
    let codeSize=minCodeSize+1,nextCode=eoiCode+1;
    const table=new Map();
    const init=()=>{table.clear();for(let i=0;i<clearCode;i++)table.set(String(i),i);codeSize=minCodeSize+1;nextCode=eoiCode+1;};
    const output=[];let buffer=0,bufLen=0;
    const emit=(code)=>{buffer|=(code<<bufLen);bufLen+=codeSize;while(bufLen>=8){output.push(buffer&0xFF);buffer>>=8;bufLen-=8;}};
    init();emit(clearCode);
    let cur=String(indices[0]);
    for(let i=1;i<indices.length;i++){
      const next=String(indices[i]),combined=cur+","+next;
      if(table.has(combined)){cur=combined;}
      else{emit(table.get(cur));if(nextCode<4096){table.set(combined,nextCode++);if(nextCode>(1<<codeSize)&&codeSize<12)codeSize++;}else{emit(clearCode);init();}cur=next;}
    }
    emit(table.get(cur));emit(eoiCode);
    if(bufLen>0)output.push(buffer&0xFF);
    return output;
  }
}

// ─── Theme Data ───
const ENERGY_HUE={Fire:"#ff4d1a",Ice:"#4db8ff",Grass:"#39d96b",Electric:"#ffe533",Ghost:"#b07aff",Dragon:"#4d7fff",Metal:"#99aabb",Toxic:"#88ff33",Rock:"#cc9955",Bug:"#66dd33",Ocean:"#00ccee",Earth:"#cc7733",Underworld:"#8855ff",Mythic:"#ff88ee",Celestial:"#ffdd00",Fossil:"#ddbb88"};
const ENERGY_EMOJI={Fire:"🔥",Ice:"❄️",Grass:"🌿",Electric:"⚡",Ghost:"👻",Dragon:"🐉",Metal:"⚙️",Toxic:"☠️",Rock:"🪨",Bug:"🐛",Ocean:"🌊",Earth:"🌍",Underworld:"🌑",Mythic:"✨",Celestial:"☀️",Fossil:"🦴"};
const RARITY_COLOR={Common:"#aaaacc",Uncommon:"#39d96b",Rare:"#4d9fff",Epic:"#cc66ff",Legendary:"#ffcc00"};

const MEMES={
  pump:[{top:"FLOOR IS PUMPING",bottom:"AND I'M STILL NOT SELLING"},{top:"PAPER HANDS CRYING",bottom:"DIAMOND HANDS DINING"},{top:"WE'RE ALL GONNA MAKE IT",bottom:""},{top:"MOM I'M A GENIUS",bottom:"I BOUGHT THE DIP"},{top:"BEARS IN SHAMBLES",bottom:"CC0MON ON TOP"},{top:"UP ONLY",bottom:"THIS IS THE WAY"},{top:"JUST CALLED MY BOSS",bottom:"I DON'T WORK THERE ANYMORE"}],
  dump:[{top:"IT'S JUST A DIP",bottom:"HE SAID FOR THE 47TH TIME"},{top:"DOWN BAD",bottom:"BUT STILL HOLDING"},{top:"FLOOR IS GONE",bottom:"JUST LIKE MY SAVINGS"},{top:"MOM COME PICK ME UP",bottom:"THE MARKET IS SCARY"},{top:"THIS IS FINE",bottom:""},{top:"BOUGHT THE DIP",bottom:"BUT IT KEPT DIPPING"},{top:"PAIN",bottom:""}],
  crab:[{top:"DOING ABSOLUTELY NOTHING",bottom:"JUST LIKE THE FLOOR"},{top:"DAY 47 OF CRAB MARKET",bottom:"STILL VIBING"},{top:"NOBODY IS SELLING",bottom:"NOBODY IS BUYING EITHER"},{top:"STILL EARLY SER",bottom:""},{top:"FLOOR HASN'T MOVED",bottom:"NEITHER HAVE I"}],
  generic:[{top:"GM",bottom:"FROM YOUR LOCAL CC0MON"},{top:"NGMI",bottom:"IF YOU DON'T OWN A CC0MON"},{top:"ONCHAIN FOREVER",bottom:""},{top:"MY PFP > YOUR PFP",bottom:""},{top:"FULLY ON-CHAIN",bottom:"CAN'T RUG THE ART"},{top:"CT BE LIKE",bottom:"NICE PFP ANON"},{top:"CC0MON GANG",bottom:"FREE TO USE"}],
};

const ANIM_STYLES=[
  {id:"none",label:"None",icon:"⏸"},{id:"breathe",label:"Breathe",icon:"🌬"},{id:"float",label:"Float",icon:"🎈"},
  {id:"bounce",label:"Bounce",icon:"⬆"},{id:"shake",label:"Shake",icon:"📳"},{id:"spin",label:"Spin",icon:"🔄"},
  {id:"tilt",label:"Tilt",icon:"↩"},{id:"zoom",label:"Zoom",icon:"🔍"},{id:"rubber",label:"Rubber",icon:"🪃"},
  {id:"orbit",label:"Orbit",icon:"🪐"},{id:"wave",label:"Wave",icon:"🌊"},{id:"glitch",label:"Glitch",icon:"⚡"},
  {id:"flipX",label:"Flip",icon:"🔃"},{id:"party",label:"Party",icon:"🎉"},
];

// Compute sprite position+size for each slot given layout
// Returns { canvasW, canvasH, aspectRatio } based on count
function getCanvasDims(count) {
  if (count <= 1) return { canvasW: 1000, canvasH: 1000, aspectRatio: "1/1" };
  if (count === 2) return { canvasW: 1800, canvasH: 1000, aspectRatio: "18/10" };
  if (count === 3) return { canvasW: 1800, canvasH: 1000, aspectRatio: "18/10" };
  return { canvasW: 1600, canvasH: 1600, aspectRatio: "1/1" }; // 4 = 2×2 grid
}

function getSlots(count, W, H, topPad, botPad) {
  const availH = H - topPad - botPad;
  const pad = W * 0.025;
  if (count === 1) return [
    { x: W*0.06, y: topPad + availH*0.03, w: W*0.88, h: availH*0.94 },
  ];
  if (count === 2) return [
    { x: pad,           y: topPad + pad*0.5, w: W/2 - pad*1.5, h: availH - pad },
    { x: W/2 + pad*0.5, y: topPad + pad*0.5, w: W/2 - pad*1.5, h: availH - pad },
  ];
  if (count === 3) return [
    // left half: one tall sprite
    { x: pad,           y: topPad + pad*0.5, w: W/2 - pad*1.5, h: availH - pad },
    // right half: two stacked
    { x: W/2 + pad*0.5, y: topPad + pad*0.5,              w: W/2 - pad*1.5, h: availH/2 - pad },
    { x: W/2 + pad*0.5, y: topPad + availH/2 + pad*0.5,   w: W/2 - pad*1.5, h: availH/2 - pad },
  ];
  // 4 — 2×2 grid
  const hw = W/2 - pad*1.5, hh = availH/2 - pad;
  return [
    { x: pad,           y: topPad + pad*0.5,            w: hw, h: hh },
    { x: W/2 + pad*0.5, y: topPad + pad*0.5,            w: hw, h: hh },
    { x: pad,           y: topPad + availH/2 + pad*0.5, w: hw, h: hh },
    { x: W/2 + pad*0.5, y: topPad + availH/2 + pad*0.5, w: hw, h: hh },
  ];
}

function applyAnim(ctx, slot, t, animStyle, animating, isStatic) {
  const cx = slot.x + slot.w/2, cy = slot.y + slot.h/2;
  if (isStatic || !animating || animStyle === "none") return;
  if (animStyle==="breathe"){const s=1+Math.sin(t*1.2)*0.045;ctx.translate(cx,cy);ctx.scale(s,s);ctx.translate(-cx,-cy);}
  else if(animStyle==="float"){const dy=Math.sin(t*1.1)*slot.h*0.025;const angle=Math.sin(t*0.7)*0.025;ctx.translate(cx,cy);ctx.rotate(angle);ctx.translate(-cx,-cy);ctx.translate(0,dy);}
  else if(animStyle==="bounce"){const dy=-Math.abs(Math.sin(t*1.8))*slot.h*0.055;const sx=1-Math.abs(Math.sin(t*1.8))*0.04,sy=1+Math.abs(Math.sin(t*1.8))*0.06;ctx.translate(cx,cy+slot.h*0.055);ctx.scale(sx,sy);ctx.translate(-cx,-(cy+slot.h*0.055));ctx.translate(0,dy);}
  else if(animStyle==="shake"){const dx=(Math.sin(t*19)+Math.sin(t*29))*slot.w*0.011,dy=(Math.cos(t*16)+Math.cos(t*25))*slot.h*0.007;ctx.translate(dx,dy);}
  else if(animStyle==="spin"){const angle=Math.sin(t*0.65)*0.22;ctx.translate(cx,cy);ctx.rotate(angle);ctx.translate(-cx,-cy);}
  else if(animStyle==="tilt"){const angle=Math.sin(t*0.9)*0.15;ctx.translate(cx,cy);ctx.rotate(angle);ctx.translate(-cx,-cy);ctx.translate(0,Math.abs(Math.sin(t*0.9))*slot.h*0.01);}
  else if(animStyle==="zoom"){const s=1+(Math.sin(t*0.8)*0.5+0.5)*0.2;ctx.translate(cx,cy);ctx.scale(s,s);ctx.translate(-cx,-cy);}
  else if(animStyle==="rubber"){const sx=1+Math.sin(t*1.6)*0.1,sy=1-Math.sin(t*1.6)*0.07;ctx.translate(cx,cy);ctx.scale(sx,sy);ctx.translate(-cx,-cy);}
  else if(animStyle==="orbit"){const r=slot.w*0.022,dx=Math.cos(t*1.4)*r,dy=Math.sin(t*1.4)*r,angle=Math.sin(t*1.4)*0.07;ctx.translate(cx+dx,cy+dy);ctx.rotate(angle);ctx.translate(-(cx+dx),-(cy+dy));ctx.translate(dx,dy);}
  else if(animStyle==="flipX"){const sx=Math.cos(t*1.1);ctx.translate(cx,cy);ctx.scale(sx,1);ctx.translate(-cx,-cy);}
  else if(animStyle==="party"){const s=1+Math.sin(t*3)*0.05,dx=Math.sin(t*5)*slot.w*0.01,dy=Math.cos(t*4)*slot.h*0.01;ctx.translate(cx+dx,cy+dy);ctx.scale(s,s);ctx.rotate(Math.sin(t*2)*0.05);ctx.translate(-(cx+dx),-(cy+dy));ctx.filter=`hue-rotate(${(t*60)%360}deg) saturate(1.5)`;}
}

function drawSprite(ctx, imageEl, slot, t, animStyle, animating, isStatic) {
  if (!imageEl) return;
  ctx.save();
  if (animStyle === "glitch" && !isStatic && animating) {
    const ox=Math.sin(t*23)*slot.w*0.014,oy=Math.cos(t*17)*slot.h*0.008;
    ctx.globalAlpha=0.55; ctx.drawImage(imageEl,slot.x+ox*2,slot.y,slot.w,slot.h);
    ctx.globalAlpha=0.55; ctx.drawImage(imageEl,slot.x-ox,slot.y+oy,slot.w,slot.h);
    ctx.globalAlpha=1;    ctx.drawImage(imageEl,slot.x,slot.y,slot.w,slot.h);
  } else if (animStyle === "wave" && !isStatic && animating) {
    const slices=40, sliceH=slot.h/slices;
    const nH=imageEl.naturalHeight||600, nW=imageEl.naturalWidth||600;
    for(let i=0;i<slices;i++){
      const sy=(i/slices)*nH,sh=nH/slices;
      const dx=Math.sin(t*2+i*0.35)*slot.w*0.022;
      ctx.drawImage(imageEl,0,sy,nW,sh,slot.x+dx,slot.y+i*sliceH,slot.w,sliceH+1);
    }
  } else {
    applyAnim(ctx, slot, t, animStyle, animating, isStatic);
    ctx.drawImage(imageEl, slot.x, slot.y, slot.w, slot.h);
    ctx.filter="none";
  }
  ctx.restore();
}

export default function CC0monMemeGen() {
  // Multi-character slots: each is { id, imageEl, name, energy, rarity, loading, error }
  const [slots, setSlots]           = useState([{ id:null,imageEl:null,name:"",energy:"",rarity:"",loading:false,error:"",idInput:"" }]);
  const [memeText, setMemeText]     = useState({ top:"", bottom:"" });
  const [customTop, setCustomTop]   = useState("");
  const [customBottom, setCustomBottom] = useState("");
  const [isCustom, setIsCustom]     = useState(false);
  const [sentiment, setSentiment]   = useState("generic");
  const [showWatermark, setShowWatermark] = useState(true);
  const [animating, setAnimating]   = useState(false);
  const [animStyle, setAnimStyle]   = useState("float");
  const [animSpeed, setAnimSpeed]   = useState(1);
  const [gifProgress, setGifProgress] = useState(null);
  const [activeTab, setActiveTab]   = useState("basic");
  const [colorMode, setColorMode]   = useState("white");
  const [copied, setCopied]         = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  const canvasRef = useRef(null);
  const animRef   = useRef(null);
  const frameRef  = useRef(0);

  const loadedSlots = slots.filter(s => s.imageEl);
  const primarySlot = loadedSlots[0] || {};
  const energyAccent = ENERGY_HUE[primarySlot.energy] || "#00ccff";
  const hasAny = loadedSlots.length > 0;

  // ─── Load one slot ───
  const loadSlot = async (idx, rawId) => {
    const id = rawId !== undefined ? rawId : Math.floor(Math.random()*9999)+1;
    setSlots(prev => prev.map((s,i) => i===idx ? {...s,loading:true,error:"",id} : s));
    try {
      const res = await fetch(`https://api.cc0mon.com/cc0mon/${id}`);
      if (!res.ok) throw new Error(`#${id} not minted yet`);
      const data = await res.json();
      const energy = data.attributes?.find(a=>a.trait_type==="Energy")?.value||"";
      const rarity = data.attributes?.find(a=>a.trait_type==="Rarity")?.value||"";
      const name   = data.name||`#${id}`;
      const img = new Image();
      img.crossOrigin="anonymous";
      await new Promise((res,rej)=>{ img.onload=res; img.onerror=rej; img.src=`https://api.cc0mon.com/cc0mon/${id}/image.png?size=800`; });
      setSlots(prev => prev.map((s,i) => i===idx ? {...s,imageEl:img,name,energy,rarity,loading:false,error:""} : s));
    } catch(e) {
      setSlots(prev => prev.map((s,i) => i===idx ? {...s,loading:false,error:e.message,imageEl:null} : s));
    }
    if (!isCustom) {
      const pool=MEMES[sentiment]||MEMES.generic;
      setMemeText(pool[Math.floor(Math.random()*pool.length)]);
    }
    setAnimating(true);
  };

  const addSlot = () => { if(slots.length<4) setSlots(prev=>[...prev,{id:null,imageEl:null,name:"",energy:"",rarity:"",loading:false,error:"",idInput:""}]); };
  const removeSlot = (idx) => { setSlots(prev=>prev.filter((_,i)=>i!==idx)); };
  const updateIdInput = (idx, val) => setSlots(prev=>prev.map((s,i)=>i===idx?{...s,idInput:val}:s));

  const shuffleMeme = () => { const pool=MEMES[sentiment]||MEMES.generic; setMemeText(pool[Math.floor(Math.random()*pool.length)]); setIsCustom(false); };
  const applyCustom = () => { if(customTop||customBottom){ setMemeText({top:customTop.toUpperCase()||memeText.top,bottom:customBottom.toUpperCase()||memeText.bottom}); setIsCustom(true); } };

  // ─── Canvas Draw ───
  const loadedCount = loadedSlots.length || 1;
  const { canvasW: CANVAS_W, canvasH: CANVAS_H, aspectRatio: CANVAS_RATIO } = getCanvasDims(loadedCount);
  const TEXT_PAD_TOP  = Math.floor(CANVAS_H * 0.09);
  const TEXT_PAD_BOT  = Math.floor(CANVAS_H * 0.09);

  const drawFrame = useCallback((ctx, W, H, frame, isStatic) => {
    const t = frame * 0.04 * animSpeed;
    ctx.clearRect(0,0,W,H);

    // Background
    const bg=ctx.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,"#08081a"); bg.addColorStop(1,"#0d0d20");
    ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);

    // Grid
    ctx.globalAlpha=0.035; ctx.strokeStyle="#ffffff"; ctx.lineWidth=0.8;
    const gs=W/24;
    for(let i=0;i<=24;i++){ctx.beginPath();ctx.moveTo(i*gs,0);ctx.lineTo(i*gs,H);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*gs);ctx.lineTo(W,i*gs);ctx.stroke();}
    ctx.globalAlpha=1;

    // Energy border glow
    if(primarySlot.energy){
      const grad=ctx.createLinearGradient(0,0,W,H);
      grad.addColorStop(0,energyAccent+"99"); grad.addColorStop(0.5,energyAccent+"22"); grad.addColorStop(1,energyAccent+"99");
      ctx.strokeStyle=grad; ctx.lineWidth=4;
      ctx.strokeRect(2,2,W-4,H-4);
    }

    // Draw all sprites
    const activeSlots = slots.filter(s=>s.imageEl);
    if(activeSlots.length>0){
      const positions = getSlots(activeSlots.length, W, H, TEXT_PAD_TOP, TEXT_PAD_BOT);
      activeSlots.forEach((slot,i)=>{
        drawSprite(ctx, slot.imageEl, positions[i], t, animStyle, animating, isStatic);
      });
    }

    // Meme text
    const renderText=(text,yCenter,maxW)=>{
      if(!text) return;
      let fs=Math.floor(W*0.068);
      ctx.font=`900 ${fs}px Impact,"Arial Black",Arial`;
      ctx.textAlign="center"; ctx.textBaseline="middle";
      while(ctx.measureText(text).width>maxW&&fs>16){fs-=2;ctx.font=`900 ${fs}px Impact,"Arial Black",Arial`;}
      const words=text.split(" ");const lines=[];let cur="";
      for(const w of words){const test=cur?`${cur} ${w}`:w;if(ctx.measureText(test).width>maxW){if(cur)lines.push(cur);cur=w;}else cur=test;}
      if(cur)lines.push(cur);
      const lh=fs*1.28,startY=yCenter-((lines.length-1)*lh)/2;
      lines.forEach((line,i)=>{
        const ly=startY+i*lh;
        let fill="#ffffff";
        if(colorMode==="energy")fill=energyAccent;
        else if(colorMode==="rainbow")fill=`hsl(${((t*30)+i*60)%360},95%,62%)`;
        ctx.strokeStyle="rgba(0,0,0,0.95)";ctx.lineWidth=Math.max(8,fs*0.17);ctx.lineJoin="round";
        ctx.strokeText(line,W/2,ly);ctx.fillStyle=fill;ctx.fillText(line,W/2,ly);
      });
    };
    if(memeText.top)    renderText(memeText.top,    H*0.05, W-48);
    if(memeText.bottom) renderText(memeText.bottom, H*0.95, W-48);

    // Watermark
    if(showWatermark){
      const wfs=Math.floor(W*0.018);
      ctx.font=`700 ${wfs}px "Courier New",monospace`;
      ctx.textAlign="left"; ctx.textBaseline="bottom";
      ctx.fillStyle="rgba(255,255,255,0.3)";
      const ids=slots.filter(s=>s.id).map(s=>`#${s.id}`).join(" · ");
      ctx.fillText(`@cc0mon · ${ids}`,12,H-10);
      if(primarySlot.energy){
        ctx.textAlign="right"; ctx.fillStyle=energyAccent+"77";
        ctx.fillText(`${ENERGY_EMOJI[primarySlot.energy]||""} ${primarySlot.energy}`,W-12,H-10);
      }
    }
  },[slots,memeText,showWatermark,energyAccent,animating,animStyle,animSpeed,colorMode,primarySlot]);

  // ─── Anim loop ───
  useEffect(()=>{
    if(!animating||!canvasRef.current||!hasAny) return;
    const canvas=canvasRef.current; canvas.width=CANVAS_W; canvas.height=CANVAS_H;
    const ctx=canvas.getContext("2d");
    let running=true;
    const loop=()=>{ if(!running)return; drawFrame(ctx,CANVAS_W,CANVAS_H,frameRef.current,false); frameRef.current++; animRef.current=requestAnimationFrame(loop); };
    loop();
    return()=>{ running=false; if(animRef.current)cancelAnimationFrame(animRef.current); };
  },[animating,hasAny,drawFrame]);

  useEffect(()=>{
    if(animating||!hasAny||!canvasRef.current) return;
    const canvas=canvasRef.current; canvas.width=CANVAS_W; canvas.height=CANVAS_H;
    drawFrame(canvas.getContext("2d"),CANVAS_W,CANVAS_H,frameRef.current,true);
  },[animating,hasAny,drawFrame]);

  // ─── Exports ───
  const downloadPNG=()=>{
    const c=document.createElement("canvas"); c.width=CANVAS_W; c.height=CANVAS_H;
    drawFrame(c.getContext("2d"),CANVAS_W,CANVAS_H,frameRef.current,true);
    const a=document.createElement("a"); a.download=`cc0mon-meme-${Date.now()}.png`; a.href=c.toDataURL("image/png",1.0); a.click();
  };

  const exportGIF=async()=>{
    if(!hasAny) return;
    setGifProgress(0);
    const GW=600,GH=600;
    const off=document.createElement("canvas"); off.width=GW; off.height=GH;
    const offCtx=off.getContext("2d");
    const enc=new GIFEncoder(GW,GH); enc.setDelay(65);
    const total=36;
    for(let i=0;i<total;i++){
      drawFrame(offCtx,GW,GH,i*2,false); enc.addFrame(offCtx);
      setGifProgress(Math.round(((i+1)/total)*100));
      await new Promise(r=>setTimeout(r,4));
    }
    const data=enc.encode();
    if(data){ const blob=new Blob([data],{type:"image/gif"}); const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=`cc0mon-meme-${Date.now()}.gif`; a.click(); }
    setGifProgress(null);
  };

  const copyImg=async()=>{
    try{
      const c=document.createElement("canvas"); c.width=CANVAS_W; c.height=CANVAS_H;
      drawFrame(c.getContext("2d"),CANVAS_W,CANVAS_H,frameRef.current,true);
      const blob=await new Promise(r=>c.toBlob(r,"image/png",1.0));
      await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);
      setCopied(true); setTimeout(()=>setCopied(false),2000);
    }catch(e){ alert("Copy failed – try Download PNG instead"); }
  };

  const sdMap={pump:{e:"🚀",l:"PUMP",c:"#39d96b"},dump:{e:"📉",l:"DUMP",c:"#ff4455"},crab:{e:"🦀",l:"CRAB",c:"#ffcc00"},generic:{e:"⚡",l:"VIBE",c:"#00ccff"}};
  const sd=sdMap[sentiment];

  return (
    <div style={{height:"100vh",width:"100vw",background:"#08081a",color:"#e0e0f0",fontFamily:"'SF Mono','Menlo','Courier New',monospace",backgroundImage:"radial-gradient(ellipse at 25% 15%,rgba(0,180,255,0.05) 0%,transparent 55%),radial-gradient(ellipse at 75% 85%,rgba(160,80,255,0.05) 0%,transparent 55%)",overflow:"hidden",display:"flex",flexDirection:"column"}}>

      {/* ── HEADER ── */}
      <header style={{borderBottom:"1px solid rgba(255,255,255,0.07)",background:"rgba(0,0,0,0.5)",backdropFilter:"blur(16px)",position:"sticky",top:0,zIndex:100,width:"100%"}}>
        <div style={{width:"100%",padding:"0 28px",height:52,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,boxSizing:"border-box"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,flexShrink:0}}>
            <span style={{fontSize:20}}>👾</span>
            <div>
              <div style={{fontSize:12,fontWeight:800,letterSpacing:"1.5px",color:"#fff",lineHeight:1.2}}>CC0MON</div>
              <div style={{fontSize:7,color:"rgba(255,255,255,0.28)",letterSpacing:"2.5px"}}>MEME GENERATOR · ON-CHAIN · CC0</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
            <Chip c={sd.c}>{sd.e} {sd.l}</Chip>
            {primarySlot.energy && <Chip c={energyAccent}>{ENERGY_EMOJI[primarySlot.energy]} {primarySlot.energy}</Chip>}
            {primarySlot.rarity && <Chip c={RARITY_COLOR[primarySlot.rarity]||"#aaa"}>{primarySlot.rarity}</Chip>}
            {loadedSlots.length>0 && <Chip c="rgba(255,255,255,0.25)">{loadedSlots.length} CC0MON</Chip>}
          </div>
          <button onClick={()=>setShowUpload(v=>!v)} style={{flexShrink:0,padding:"6px 14px",background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:6,color:"rgba(255,255,255,0.6)",fontFamily:"inherit",fontSize:8,fontWeight:700,cursor:"pointer",letterSpacing:"1px"}}>
            📤 HOW TO SHARE
          </button>
        </div>
      </header>

      {/* ── UPLOAD GUIDE BANNER ── */}
      {showUpload && (
        <div style={{width:"100%",background:"rgba(0,200,100,0.08)",borderBottom:"1px solid rgba(0,200,100,0.15)",padding:"16px 28px",boxSizing:"border-box"}}>
          <div style={{display:"flex",gap:24,flexWrap:"wrap",alignItems:"flex-start"}}>
            <div style={{fontSize:8,color:"rgba(255,255,255,0.45)",letterSpacing:"1.5px",fontWeight:700,paddingTop:2,flexShrink:0}}>SHARE STEPS</div>
            {[
              ["1","Generate","Load a CC0mon (or up to 4!) and pick an animation style"],
              ["2","Add Text","Use the BASIC tab to add top/bottom meme text"],
              ["3","Download","Hit ↓ PNG for a high-res image (size adapts to how many CC0mon you loaded), or ↓ GIF for animated"],
              ["4","Post to X","On X/Twitter: New Post → 📷 → select file → post with #CC0mon"],
              ["5","OpenSea","Right-click your meme → 'Use as profile picture' on any platform"],
              ["6","Copy","Hit Copy to paste directly into Discord, Telegram, or iMessage"],
            ].map(([n,title,desc])=>(
              <div key={n} style={{flex:"1 1 160px",minWidth:140}}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
                  <span style={{width:18,height:18,borderRadius:"50%",background:energyAccent+"33",border:`1px solid ${energyAccent}55`,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:8,fontWeight:700,color:energyAccent,flexShrink:0}}>{n}</span>
                  <span style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:"0.5px"}}>{title}</span>
                </div>
                <div style={{fontSize:8,color:"rgba(255,255,255,0.35)",lineHeight:1.6,paddingLeft:24}}>{desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── MAIN BODY ── */}
      <div style={{display:"flex",flex:1,width:"100%",overflow:"hidden"}}>

        {/* ── LEFT SIDEBAR: Slots & Controls ── */}
        <div style={{width:300,minWidth:300,flexShrink:0,borderRight:"1px solid rgba(255,255,255,0.06)",overflowY:"auto",padding:"16px 14px",display:"flex",flexDirection:"column",gap:10,boxSizing:"border-box",background:"rgba(0,0,0,0.25)"}}>

          {/* Character slots */}
          <div style={{fontSize:8,color:"rgba(255,255,255,0.25)",letterSpacing:"2px",fontWeight:700,marginBottom:2}}>CC0MON SLOTS ({slots.length}/4)</div>
          {slots.map((slot,idx)=>(
            <div key={idx} style={{background:"rgba(255,255,255,0.04)",border:`1px solid ${slot.imageEl?energyAccent+"44":"rgba(255,255,255,0.08)"}`,borderRadius:8,padding:10}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8}}>
                <div style={{width:28,height:28,borderRadius:4,overflow:"hidden",background:"rgba(0,0,0,0.3)",flexShrink:0,border:"1px solid rgba(255,255,255,0.08)"}}>
                  {slot.imageEl && <img src={slot.imageEl.src} style={{width:"100%",height:"100%",objectFit:"cover"}} alt=""/>}
                  {!slot.imageEl && <div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,opacity:0.3}}>👾</div>}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  {slot.imageEl ? (
                    <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,0.8)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{slot.name}</div>
                  ) : (
                    <div style={{fontSize:8,color:"rgba(255,255,255,0.25)"}}>Slot {idx+1} — empty</div>
                  )}
                  {slot.energy && <div style={{fontSize:7,color:ENERGY_HUE[slot.energy]||"#aaa",marginTop:2}}>{ENERGY_EMOJI[slot.energy]} {slot.energy} · {slot.rarity}</div>}
                </div>
                {slots.length>1 && (
                  <button onClick={()=>removeSlot(idx)} style={{flexShrink:0,width:20,height:20,borderRadius:"50%",background:"rgba(255,60,60,0.15)",border:"1px solid rgba(255,60,60,0.25)",color:"rgba(255,100,100,0.8)",fontFamily:"inherit",fontSize:10,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",lineHeight:1}}>×</button>
                )}
              </div>
              <div style={{display:"flex",gap:5}}>
                <input type="number" min="1" max="9999" placeholder={`ID #1-9999`}
                  value={slot.idInput||""} onChange={e=>updateIdInput(idx,e.target.value)}
                  onKeyDown={e=>{if(e.key==="Enter"&&slot.idInput)loadSlot(idx,parseInt(slot.idInput));}}
                  style={{...inp,flex:1}}/>
                <SBtn onClick={()=>slot.idInput?loadSlot(idx,parseInt(slot.idInput)):loadSlot(idx)} disabled={slot.loading}>
                  {slot.loading?"...":slot.imageEl?"↺":"Load"}
                </SBtn>
                <SBtn onClick={()=>loadSlot(idx)} disabled={slot.loading} title="Random">⚡</SBtn>
              </div>
              {slot.error && <div style={{fontSize:8,color:"#ff6666",marginTop:5}}>⚠ {slot.error}</div>}
            </div>
          ))}

          {slots.length < 4 && (
            <button onClick={addSlot} style={{padding:"9px",background:"rgba(255,255,255,0.03)",border:"1px dashed rgba(255,255,255,0.12)",borderRadius:8,color:"rgba(255,255,255,0.3)",fontFamily:"inherit",fontSize:8,fontWeight:700,cursor:"pointer",letterSpacing:"1px",transition:"all 0.15s"}}>
              + ADD CC0MON
            </button>
          )}

          <div style={{height:1,background:"rgba(255,255,255,0.06)",margin:"4px 0"}}/>

          {/* Tabs */}
          <div style={{display:"flex",gap:4}}>
            {["basic","advanced","traits"].map(tab=>(
              <button key={tab} onClick={()=>setActiveTab(tab)} style={{flex:1,padding:"6px 2px",background:activeTab===tab?"rgba(255,255,255,0.09)":"transparent",border:`1px solid ${activeTab===tab?"rgba(255,255,255,0.15)":"rgba(255,255,255,0.06)"}`,borderRadius:5,color:activeTab===tab?"#fff":"rgba(255,255,255,0.3)",fontFamily:"inherit",fontSize:7,fontWeight:700,cursor:"pointer",letterSpacing:"1px",textTransform:"uppercase",transition:"all 0.15s"}}>
                {tab}
              </button>
            ))}
          </div>

          {activeTab==="basic" && <>
            <Card>
              <SLabel>TEXT</SLabel>
              <input type="text" placeholder="Top text..." value={customTop} onChange={e=>setCustomTop(e.target.value)} style={{...inp,marginTop:8}}/>
              <input type="text" placeholder="Bottom text..." value={customBottom} onChange={e=>setCustomBottom(e.target.value)} style={{...inp,marginTop:5}}/>
              <SBtn onClick={applyCustom} style={{width:"100%",marginTop:7}}>Apply Text</SBtn>
            </Card>
            <Card>
              <SLabel>MOOD</SLabel>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,marginTop:8}}>
                {["pump","dump","crab","generic"].map(s=>(
                  <button key={s} onClick={()=>setSentiment(s)} style={{padding:"8px 4px",background:sentiment===s?sdMap[s].c+"22":"rgba(255,255,255,0.04)",border:`1px solid ${sentiment===s?sdMap[s].c+"66":"rgba(255,255,255,0.07)"}`,borderRadius:6,color:sentiment===s?sdMap[s].c:"rgba(255,255,255,0.4)",fontFamily:"inherit",fontSize:8,fontWeight:700,cursor:"pointer",transition:"all 0.15s",letterSpacing:"0.5px"}}>
                    {sdMap[s].e} {s.toUpperCase()}
                  </button>
                ))}
              </div>
            </Card>
            <Card>
              <label style={{display:"flex",alignItems:"center",gap:8,fontSize:8,color:"rgba(255,255,255,0.4)",cursor:"pointer"}}>
                <input type="checkbox" checked={showWatermark} onChange={e=>setShowWatermark(e.target.checked)} style={{accentColor:energyAccent}}/>
                Show watermark
              </label>
            </Card>
          </>}

          {activeTab==="advanced" && <>
            <Card>
              <SLabel>TEXT COLOUR</SLabel>
              <div style={{display:"flex",flexDirection:"column",gap:4,marginTop:8}}>
                {[["white","⬜ White"],["energy","🌈 Energy colour"],["rainbow","✨ Rainbow"]].map(([v,l])=>(
                  <button key={v} onClick={()=>setColorMode(v)} style={{padding:"7px 10px",background:colorMode===v?energyAccent+"22":"rgba(255,255,255,0.04)",border:`1px solid ${colorMode===v?energyAccent+"66":"rgba(255,255,255,0.07)"}`,borderRadius:5,color:colorMode===v?energyAccent:"rgba(255,255,255,0.4)",fontFamily:"inherit",fontSize:8,fontWeight:700,cursor:"pointer",transition:"all 0.15s",textAlign:"left"}}>
                    {l}
                  </button>
                ))}
              </div>
            </Card>
          </>}

          {activeTab==="traits" && (
            <Card>
              {loadedSlots.length ? loadedSlots.map((slot,i)=>(
                <div key={i} style={{marginBottom:i<loadedSlots.length-1?12:0}}>
                  <div style={{fontSize:8,color:ENERGY_HUE[slot.energy]||"#aaa",fontWeight:700,marginBottom:5,letterSpacing:"0.5px"}}>
                    {ENERGY_EMOJI[slot.energy]} {slot.name} · #{slot.id}
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",fontSize:8,padding:"3px 0",color:"rgba(255,255,255,0.3)"}}>
                    <span>Energy</span><span style={{color:ENERGY_HUE[slot.energy]||"#fff",fontWeight:700}}>{slot.energy}</span>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",fontSize:8,padding:"3px 0",color:"rgba(255,255,255,0.3)",borderBottom:i<loadedSlots.length-1?"1px solid rgba(255,255,255,0.06)":"none",paddingBottom:8}}>
                    <span>Rarity</span><span style={{color:RARITY_COLOR[slot.rarity]||"#fff",fontWeight:700}}>{slot.rarity}</span>
                  </div>
                </div>
              )) : <div style={{fontSize:8,color:"rgba(255,255,255,0.2)",textAlign:"center",padding:"10px 0"}}>Load a CC0mon first</div>}
            </Card>
          )}
        </div>

        {/* ── CENTRE: Canvas ── */}
        <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"stretch",justifyContent:"flex-start",overflowY:"auto",padding:"16px",gap:12,boxSizing:"border-box"}}>

          {/* Canvas — fills all available space as a square */}
          <div style={{position:"relative",borderRadius:12,overflow:"hidden",background:"#0c0c20",border:`2px solid ${hasAny?energyAccent+"44":"rgba(255,255,255,0.07)"}`,boxShadow:hasAny?`0 0 60px ${energyAccent}18,0 0 120px ${energyAccent}08`:"none",transition:"box-shadow 0.4s,border-color 0.4s,aspect-ratio 0.3s",width:"100%",aspectRatio:CANVAS_RATIO}}>
            {!hasAny && !slots.some(s=>s.loading) && (
              <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:14}}>
                <div style={{fontSize:60,opacity:0.12}}>👾</div>
                <div style={{fontSize:10,color:"rgba(255,255,255,0.2)",textAlign:"center",lineHeight:2,letterSpacing:"1px"}}>
                  Enter a token ID or hit ⚡<br/>in a slot to load a CC0mon
                </div>
              </div>
            )}
            {slots.some(s=>s.loading) && !hasAny && (
              <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10}}>
                <div style={{fontSize:10,color:"rgba(255,255,255,0.35)",letterSpacing:"2px"}}>LOADING...</div>
                <div style={{width:140,height:2,background:"rgba(255,255,255,0.07)",borderRadius:1,overflow:"hidden"}}>
                  <div style={{height:"100%",width:"55%",background:energyAccent,animation:"shimmer 1s ease-in-out infinite",borderRadius:1}}/>
                </div>
              </div>
            )}
            <canvas ref={canvasRef} style={{width:"100%",height:"100%",display:hasAny?"block":"none"}}/>
            {primarySlot.rarity && hasAny && (
              <div style={{position:"absolute",top:10,right:10,background:"rgba(0,0,0,0.75)",border:`1px solid ${RARITY_COLOR[primarySlot.rarity]||"#aaa"}44`,color:RARITY_COLOR[primarySlot.rarity]||"#aaa",fontSize:7,fontWeight:700,padding:"3px 8px",borderRadius:4,letterSpacing:"1px",backdropFilter:"blur(8px)"}}>
                {primarySlot.rarity?.toUpperCase()}
              </div>
            )}
          </div>

          {/* Action row */}
          <div style={{display:"flex",gap:8,width:"100%",flexWrap:"wrap"}}>
            {hasAny && <>
              <SBtn onClick={shuffleMeme} style={{flex:1}}>Shuffle</SBtn>
              <SBtn onClick={()=>setAnimating(a=>!a)} style={{flex:1,color:animating?"#00ccff":"inherit",borderColor:animating?"rgba(0,200,255,0.35)":"rgba(255,255,255,0.1)"}}>{animating?"⏸ Pause":"▶ Play"}</SBtn>
            </>}
            <SBtn onClick={downloadPNG} disabled={!hasAny} style={{flex:2,minWidth:100}}>↓ PNG ({CANVAS_W}×{CANVAS_H})</SBtn>
            <SBtn onClick={exportGIF} disabled={!hasAny||gifProgress!==null} style={{flex:2,minWidth:100}}>
              {gifProgress!==null?`GIF ${gifProgress}%`:"↓ GIF (600×600)"}
            </SBtn>
            <SBtn onClick={copyImg} disabled={!hasAny} style={{flex:1}}>{copied?"✓ Copied":"Copy"}</SBtn>
          </div>

          {gifProgress!==null && (
            <div style={{width:"100%",height:3,background:"rgba(255,255,255,0.07)",borderRadius:2,overflow:"hidden"}}>
              <div style={{width:`${gifProgress}%`,height:"100%",background:energyAccent,transition:"width 0.15s",borderRadius:2}}/>
            </div>
          )}

          {/* Animation picker */}
          {hasAny && (
            <div style={{width:"100%"}}>
              <div style={{fontSize:8,color:"rgba(255,255,255,0.25)",letterSpacing:"2px",fontWeight:700,marginBottom:8}}>ANIMATION</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:6}}>
                {ANIM_STYLES.map(a=>(
                  <button key={a.id} onClick={()=>setAnimStyle(a.id)} style={{padding:"9px 4px",background:animStyle===a.id?energyAccent+"22":"rgba(255,255,255,0.04)",border:`1px solid ${animStyle===a.id?energyAccent+"88":"rgba(255,255,255,0.07)"}`,borderRadius:7,color:animStyle===a.id?energyAccent:"rgba(255,255,255,0.45)",fontFamily:"inherit",fontSize:7,fontWeight:700,cursor:"pointer",textAlign:"center",letterSpacing:"0.5px",transition:"all 0.15s",display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                    <span style={{fontSize:15}}>{a.icon}</span>
                    <span>{a.label.toUpperCase()}</span>
                  </button>
                ))}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8,marginTop:10}}>
                <span style={{fontSize:7,color:"rgba(255,255,255,0.25)",letterSpacing:"2px",fontWeight:700,whiteSpace:"nowrap"}}>SPEED</span>
                {[0.5,1,2,3].map(s=>(
                  <button key={s} onClick={()=>setAnimSpeed(s)} style={{flex:1,padding:"6px",background:animSpeed===s?energyAccent+"22":"rgba(255,255,255,0.04)",border:`1px solid ${animSpeed===s?energyAccent+"66":"rgba(255,255,255,0.07)"}`,borderRadius:5,color:animSpeed===s?energyAccent:"rgba(255,255,255,0.35)",fontFamily:"inherit",fontSize:8,fontWeight:700,cursor:"pointer",transition:"all 0.15s"}}>
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        html,body,#root{margin:0;padding:0;height:100%;width:100%;overflow:hidden;}
        @keyframes shimmer{0%,100%{opacity:0.3}50%{opacity:1}}
        input:focus{outline:none;border-color:rgba(255,255,255,0.22)!important;}
        button:active:not(:disabled){transform:scale(0.96);}
        input[type=number]::-webkit-outer-spin-button,input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;}
        *{box-sizing:border-box;}
        ::-webkit-scrollbar{width:4px;} ::-webkit-scrollbar-track{background:transparent;} ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.1);border-radius:2px;}
        @media(max-width:680px){
          div[style*="width:300px"]{width:100%!important;min-width:unset!important;border-right:none!important;border-bottom:1px solid rgba(255,255,255,0.06)!important;}
          div[style*="display:flex;width:100%;height"]{flex-direction:column!important;height:auto!important;}
          div[style*="repeat(7,1fr)"]{grid-template-columns:repeat(4,1fr)!important;}
        }
      `}</style>
    </div>
  );
}

// ─── Atoms ───
const inp={padding:"6px 9px",background:"rgba(255,255,255,0.05)",color:"#e0e0f0",border:"1px solid rgba(255,255,255,0.1)",borderRadius:5,fontFamily:"'SF Mono','Menlo','Courier New',monospace",fontSize:9,width:"100%"};

function SBtn({children,onClick,disabled,style={},title}){
  return(
    <button onClick={onClick} disabled={disabled} title={title} style={{padding:"7px 10px",background:"rgba(255,255,255,0.06)",color:"rgba(255,255,255,0.6)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:5,fontFamily:"'SF Mono','Menlo','Courier New',monospace",fontSize:8,fontWeight:700,cursor:disabled?"not-allowed":"pointer",textTransform:"uppercase",letterSpacing:"0.5px",opacity:disabled?0.3:1,transition:"all 0.15s",whiteSpace:"nowrap",...style}}>
      {children}
    </button>
  );
}
function Card({children}){return(<div style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.07)",borderRadius:7,padding:10}}>{children}</div>);}
function SLabel({children}){return(<div style={{fontSize:7,color:"rgba(255,255,255,0.22)",letterSpacing:"2px",fontWeight:700}}>{children}</div>);}
function Chip({children,c}){return(<span style={{fontSize:7,fontWeight:700,color:c,background:c+"18",border:`1px solid ${c}33`,padding:"3px 7px",borderRadius:20,letterSpacing:"0.5px",whiteSpace:"nowrap"}}>{children}</span>);}
