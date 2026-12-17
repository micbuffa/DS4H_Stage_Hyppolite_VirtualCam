import {describe,it,expect} from 'vitest';
import {createHistory} from '../../src/domain/decors/history';
describe('historique',()=>{
 it('annule et rétablit sans modifier les snapshots',()=>{const h=createHistory({x:1});const next={x:2};h.record(next);next.x=9;expect(h.undo()).toEqual({x:1});const result=h.redo()!;expect(result).toEqual({x:2});result.x=10;expect(h.undo()).toEqual({x:1});expect(h.redo()).toEqual({x:2});});
 it('invalide le futur après une nouvelle modification',()=>{const h=createHistory(1);h.record(2);h.undo();h.record(3);expect(h.canRedo).toBe(false);expect(h.undo()).toBe(1);});
 it('borne la mémoire et ignore les états identiques',()=>{const h=createHistory(0,2);h.record(0);expect(h.canUndo).toBe(false);h.record(1);h.record(2);h.record(3);expect(h.undo()).toBe(2);expect(h.undo()).toBe(1);expect(h.undo()).toBeUndefined();});
});
