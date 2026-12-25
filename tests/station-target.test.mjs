import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectStation,panelForAction } from '../src/game/input/station-target.ts';
const map=JSON.parse(await readFile(new URL('../src/data/shop.json',import.meta.url),'utf8'));
const station=id=>map.objects.find(o=>o.id===id);
test('labels map to matching actual alchemy/shop panel, including workbench and door',()=>{
 for(const [id,panel] of [['desk','grimoire'],['grimoire','grimoire'],['cauldron','cauldron'],['crate','chest'],['door','trade'],['counter','trade'],['shelf-left','display'],['bed','day']]) assert.equal(panelForAction(station(id).action),panel);
});
test('exact foreground station wins over adjacent padded bounds, fuzzy touch is bounded',()=>{
 const entries=[{object:station('desk'),bounds:{x:381,y:91,width:118,height:62},depth:153},{object:station('cauldron'),bounds:{x:484,y:111,width:76,height:59},depth:170}];
 assert.equal(selectStation({x:490,y:135},entries,8).id,'cauldron');
 assert.equal(selectStation({x:479,y:132},entries,8).id,'desk');
 assert.equal(selectStation({x:564,y:145},entries,8).id,'cauldron');
 assert.equal(selectStation({x:595,y:145},entries,100),undefined);
});
