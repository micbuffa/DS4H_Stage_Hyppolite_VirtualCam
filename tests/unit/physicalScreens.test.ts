import {expect,it} from 'vitest';
import {physicalScreens} from '../../src/domain/concert/physicalScreens';
import {decorScreenSlots} from '../../src/domain/concert/decorScreens';
import {sourceFromDocument} from '../../src/domain/concert/concertSource';
import {createPreset,newObject} from '../../src/domain/decors/decorDocument';
import type {RoutingTable} from '../../src/domain/direction/screenRouting';
const routes:RoutingTable={1:4,2:7,3:1};
it('décrit le socle historique et ses trois écrans sans inventer des objets éditables',()=>{
 const screens=physicalScreens(undefined,routes);expect(screens).toHaveLength(3);expect(screens.map(screen=>screen.camera)).toEqual([4,7,1]);expect(screens.every(screen=>!screen.editable)).toBe(true);
});
it('numérote chaque écran vidéo du décor comme un écran du pupitre, avec sa propre route',()=>{
 const document=createPreset('compact'),cylinder=newObject('cylinder_screen','cylinder');cylinder.videoChannel=1;document.objects[0].videoChannel=2;document.objects.push(cylinder);
 const source=sourceFromDocument(document),screens=physicalScreens(source,routes);
 // Old shared channels (2, then 1) no longer group the screens: decor order gives screens 1 and 2.
 expect(screens.map(screen=>[screen.label,screen.kind,screen.channel,screen.camera])).toEqual([['Écran 1','Plat',1,4],['Écran 2','Cylindrique',2,7]]);
 source.content.objects=source.content.objects.filter(object=>object.id!=='screen-0');
 expect(physicalScreens(source,routes)).toMatchObject([{id:'cylinder',label:'Écran 1',channel:1,camera:4}]);
 source.content.objects[3].videoChannel=0;
 expect(physicalScreens(source,routes)[0]).toMatchObject({label:'Écran décoratif',channel:0,camera:null});
 source.content.objects=source.content.objects.filter(object=>object.kind==='lamp');expect(physicalScreens(source,routes)).toEqual([]);
});
it('arrête la numérotation à six écrans ; les écrans couleur ou texture ne comptent pas',()=>{
 const screens=Array.from({length:8},(_,i)=>newObject('screen','s'+i));screens[1].videoChannel=0;
 expect(decorScreenSlots(screens)).toEqual([1,0,2,3,4,5,6,0]);
});
