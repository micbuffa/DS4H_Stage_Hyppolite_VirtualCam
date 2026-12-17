/** Bounded immutable snapshots; saving/exporting never adds history entries. */
export function createHistory<T>(initial:T,limit=50) {
  let current=structuredClone(initial);
  const past:T[]=[],future:T[]=[];
  return {
    get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},
    record(next:T) {
      if(JSON.stringify(next)===JSON.stringify(current))return;
      past.push(current);if(past.length>limit)past.shift();
      current=structuredClone(next);future.length=0;
    },
    undo():T|undefined {
      if(!past.length)return;
      future.push(current);current=past.pop()!;return structuredClone(current);
    },
    redo():T|undefined {
      if(!future.length)return;
      past.push(current);current=future.pop()!;return structuredClone(current);
    },
  };
}
