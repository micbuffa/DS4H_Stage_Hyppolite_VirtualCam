import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
test('jour, sunset, nuit lisible et paysage conservé dans le JSON',async({page},info)=>{
  test.setTimeout(240000);
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/decors.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#decor-status')).toContainText('Prêt',{timeout:90000});
  await page.locator('#quality-profile').selectOption('performance');
  await page.locator('#ground-kind').selectOption('garden');
  const averages:number[]=[];
  for(const mode of ['day','sunset','night']){
    await page.locator('button[data-environment="'+mode+'"]').click();
    await expect(page.locator('#decor-app')).toHaveAttribute('data-environment',mode);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const luminance=await page.evaluate(()=>{
      const source=document.querySelector<HTMLCanvasElement>('#decor-canvas')!,copy=document.createElement('canvas');copy.width=64;copy.height=36;
      const ctx=copy.getContext('2d')!;ctx.drawImage(source,0,0,64,36);const pixels=ctx.getImageData(0,0,64,36).data;
      let sum=0;for(let i=0;i<pixels.length;i+=4)sum+=(pixels[i]+pixels[i+1]+pixels[i+2])/3;return sum/(64*36);
    });
    averages.push(luminance);await page.screenshot({path:info.outputPath(mode+'.png')});
  }
  expect(averages.every(value=>value>18)).toBe(true);
  expect(Math.max(...averages)-Math.min(...averages)).toBeGreaterThan(10);
  const pending=page.waitForEvent('download');await page.locator('#export').click();
  const file=info.outputPath('environnement.json');await(await pending).saveAs(file);
  const doc=JSON.parse(await readFile(file,'utf8'));expect(doc.environment).toMatchObject({mode:'night',ground:'garden',quality:'performance'});
  expect(errors).toEqual([]);
});
