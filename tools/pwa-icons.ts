import { deflateSync } from 'node:zlib'

// Misma M del icono SVG existente, en PNG para lectores de iconos móviles.
export function pwaIcon(size:number):Buffer {
  const points=[[40,142],[40,50],[66,50],[96,98],[126,50],[152,50],[152,142],[126,142],[126,96],[96,141],[66,96],[66,142]]
  function inside(x:number,y:number){let hit=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i]!,b=points[j]!;if((a[1]!>y)!==(b[1]!>y)&&x<(b[0]!-a[0]!)*(y-a[1]!)/(b[1]!-a[1]!)+a[0]!)hit=!hit}return hit}
  function chunk(type:string,data:Buffer){const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const b of body){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}const result=Buffer.alloc(data.length+12);result.writeUInt32BE(data.length);body.copy(result,4);result.writeUInt32BE((crc^0xffffffff)>>>0,result.length-4);return result}
  const rows=Buffer.alloc((size*3+1)*size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const offset=y*(size*3+1)+1+x*3;const color=inside((x+.5)*192/size,(y+.5)*192/size)?[255,255,255]:[36,55,70];for(let c=0;c<3;c++)rows[offset+c]=color[c]!}
  const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=2
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
}
