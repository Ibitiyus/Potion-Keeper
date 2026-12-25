import type { Action } from '../game/model.ts';
const steps: [Action,string,string][]=[
  ['chest','stock','Я оставила тебе запас в сундуке. Возьми один компонент.'],
  ['alchemy','cauldron','Подойди к котлу. Остальные компоненты можно брать прямо из сундука.'],
  ['alchemy','prepared','Выбери серебролист и янтарную смолу, затем начни варку.'],
  ['alchemy','brewed','Следи за смесью и доведи её до розлива.'],
  ['book','book','Загляни в гримуар. Твой первый рецепт уже там.'],
  ['trade','opened','На прилавке открой лавку для посетителей.'],
  ['trade','sold','Выбери зелье для Миры и подтверди предложение.'],
  ['trade','bought','В закупках выбери партию и пополни запасы.']
];
export function guide(go:(a:Action)=>void, returning:boolean) {
  const panel=document.querySelector<HTMLElement>('#agata')!;
  const text=panel.querySelector('p')!;
  const key='potion-keeper-guide-41';
  let index=Number(localStorage.getItem(key)??(returning?-1:0));
  const show=()=>{panel.hidden=index<0||index>=steps.length;text.textContent=steps[index]?.[2]??'';localStorage.setItem(key,String(index));};
  panel.querySelector('button')!.onclick=()=>go(steps[index][0]);
  panel.querySelectorAll('button')[1].onclick=()=>{index=-1;show();};
  document.querySelector<HTMLButtonElement>('#restart-guide')!.onclick=()=>{index=0;show();document.querySelector<HTMLDialogElement>('#control-dialog')!.close();};
  window.addEventListener('keeper-task',e=>{if(steps[index]?.[1]===(e as CustomEvent).detail){index++;show();}});
  show();return ()=>steps[index]?.[0];
}
export const task=(name:string)=>window.dispatchEvent(new CustomEvent('keeper-task',{detail:name}));
