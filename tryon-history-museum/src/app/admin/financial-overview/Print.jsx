"use client";
export default function Print(){
  return <><button type="button" className="border px-4 py-2" onClick={()=>window.print()}>Print / Save PDF</button>
    <style>{`@media print {
      @page { size:letter; margin:.45in }
      body:has(#board-sheet) * { print-color-adjust:exact }
      body:has(#board-sheet) :is(aside,button,form,.screen-only), #board-sheet details dl, body:has(#board-sheet) div.flex.min-h-screen > :not(:has(#board-sheet)), body:has(#board-sheet) div.flex.min-h-screen > div > div:first-child {display:none!important}
      #board-sheet {background:white;padding:0;font-size:9pt;line-height:1.25}
      #board-sheet * {margin-block:0!important}
      #board-sheet .grid {grid-template-columns:repeat(2,1fr);gap:12px}
      #board-sheet section .grid {grid-template-columns:repeat(3,1fr)}
      #board-sheet :is(section,.p-6,h2) {padding:8px}
      #board-sheet h2 {font-size:15pt}
      #board-sheet .py-2 {padding-block:2px}
      #board-sheet .text-3xl {font-size:18pt}
    }`}</style></>;
}
