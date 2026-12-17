import type { TextureDefinition } from '../../../packages/stage-kit/src/domain/decors/textureDefinition';

export function decodeTexture(url:string):Promise<HTMLImageElement> {
  return new Promise((resolve,reject)=>{
    const image=new Image(),timer=setTimeout(()=>{image.src='';reject(new Error('Décodage de l’image trop long.'));},8000);
    image.onload=()=>{clearTimeout(timer);resolve(image);};
    image.onerror=()=>{clearTimeout(timer);reject(new Error('Image illisible.'));};image.src=url;
  });
}
export async function importTexture(file:File):Promise<TextureDefinition> {
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4_000_000)throw new Error('Choisissez une image PNG/JPEG/WebP de moins de 4 Mo.');
  const url=URL.createObjectURL(file);
  try{
    const image=await decodeTexture(url);
    if(image.naturalWidth>8192||image.naturalHeight>8192)throw new Error('Image source trop grande (8192 px maximum).');
    const ratio=Math.min(1,512/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const context=canvas.getContext('2d');if(!context)throw new Error('Conversion d’image indisponible.');
    context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
    return {id:crypto.randomUUID(),name:file.name.slice(0,100),width:canvas.width,height:canvas.height,dataUrl:canvas.toDataURL('image/jpeg',.88)};
  }finally{URL.revokeObjectURL(url);}
}
