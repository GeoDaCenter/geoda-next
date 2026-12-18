// Small executable specification only. The real Rust reducer must be tested
// against these examples independently. Keys are not table display positions.
import type { Mode, Command } from './protocol'

const keys = ['a','b','c','d','e']
const sorted = ['e','c','a','d','b']
function apply(before: string[], hit: string[], mode: Mode) {
  if (hit.some(k => !keys.includes(k))) throw Error('unknown key')
  return keys.filter(k => {
    const a = before.includes(k), b = hit.includes(k)
    switch (mode) {
      case 'replace': return b
      case 'add': return a || b
      case 'subtract': return a && !b
      case 'toggle': return a !== b
    }
  })
}
function check(value: unknown, expected: unknown) {
  if (JSON.stringify(value) !== JSON.stringify(expected)) throw Error(JSON.stringify({value, expected}))
}
function pack(rows: string[]) {
  return keys.reduce((v,k,i) => rows.includes(k) ? v | (1 << i) : v, 0)
}
const scope = {session:'s1',dataset:'d1',epoch:'1'}
const cmd: Command = {...scope,version:1,request:'r1',body:{
  op:'rows',view:'table',mode:'add',keys:[sorted[0]],base:'9007199254740993'
}}
check(JSON.parse(JSON.stringify(cmd)),cmd)
const initial = apply([], ['b','d'], 'replace')
check(pack(initial),10)
const first = apply(initial, ['a','c'], 'add')
check(pack(first),15)
const last = apply(initial, ['c'], 'add')
check(last,['b','c','d'])
check(pack(last),14)
check(pack(apply(last,[sorted[0]],'add')),30)
check(pack(apply(last,['c'],'subtract')),10)
check(pack(apply(last,['a','b','b'],'toggle')),13)
check(pack(apply(last,keys,'toggle')),17)
check(pack(apply(last,[],'replace')),0)
check(pack(apply(last,[],'add')),14)
let badKey = false
try { apply(last,['z'],'add') } catch { badKey = true }
check(badKey,true)
console.log('PASS selection examples and wire revision round trip')
