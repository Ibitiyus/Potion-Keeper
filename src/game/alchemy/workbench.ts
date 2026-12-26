import { sameBatch, type Batch } from './batches.ts';
import { brew, type AlchemyProgress, type BrewInput, type BrewResult } from './brewing.ts';
export interface Portion {
  source:'bag'|'chest'; slot:number; id:string; batch?:Batch; method:Batch['preparation'];
}
/** Validate all sources and batch identities before brewing; the brew transaction
 * consumes directly from their source containers and inserts the potion once. */
export function brewAtBench(state:AlchemyProgress,base:Portion,parts:Portion[],input:BrewInput,
  improvedCauldron=false,equipment:readonly string[]=[]):BrewResult {
  const portions=[base,...parts];
  const used=new Map<string,number>();
  for(const p of portions){
    const stack=state[p.source]?.[p.slot], key=p.source+':'+p.slot;
    const count=(used.get(key)??0)+1;
    if(!stack || stack.id!==p.id || stack.quantity<count || !sameBatch(stack.batch,p.batch))return {ok:false,reason:'missing'};
    used.set(key,count);
  }
  return brew(state,{...input,base:base.id,ingredients:parts.map(p=>p.id),portions:undefined,sources:portions.map(p=>({container:p.source,slot:p.slot})),
    steps:parts.map((p,i)=>({method:p.method,at:input.steps?.[i]?.at??0}))},improvedCauldron,equipment);
}
