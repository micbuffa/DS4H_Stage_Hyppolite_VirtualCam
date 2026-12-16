import {expect,it} from 'vitest';
import {physicalScreens} from '../../src/domain/concert/physicalScreens';
import {sourceFromDocument} from '../../src/domain/concert/concertSource';
import {createPreset,newObject} from '../../src/domain/decors/decorDocument';
import type {RoutingTable} from '../../src/domain/direction/screenRouting';
const routes:RoutingTable={1:4,2:7,3:1};
it('décrit le socle historique et ses trois sorties sans inventer des objets éditables',()=>{
 const screens=physicalScreens(undefined,routes);expect(screens).toHaveLength(3);expect(screens.map(screen=>screen.camera)).toEqual([4,7,1]);expect(screens.every(screen=>!screen.editable)).toBe(true);
});
it('suit les écrans physiques, les sorties partagées et les suppressions sans décaler un canal',()=>{
 const document=createPreset('compact'),cylinder=newObject('cylinder_screen','cylinder');cylinder.videoChannel=1;document.objects[0].videoChannel=2;document.objects.push(cylinder);
 const source=sourceFromDocument(document),screens=physicalScreens(source,routes);
 expect(screens.map(screen=>[screen.kind,screen.channel,screen.camera])).toEqual([['Plat',2,7],['Cylindrique',1,4]]);
 source.content.objects=source.content.objects.filter(object=>object.id!=='screen-0');
 expect(physicalScreens(source,routes)).toMatchObject([{id:'cylinder',channel:1,camera:4}]);
 source.content.objects[3].videoChannel=0;
 expect(physicalScreens(source,routes)[0]).toMatchObject({channel:0,camera:null});
 source.content.objects=source.content.objects.filter(object=>object.kind==='lamp');expect(physicalScreens(source,routes)).toEqual([]);
});
