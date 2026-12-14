import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyIndex,planImport,commitImport,figures,fullYears} from "../src/lib/reportImports.mjs";

const file={name:"other.pdf",bytes:Buffer.from("%PDF-1.4\n%%EOF")};
test("same content in multiple files and renamed copies count once",()=>{
  const plan=planImport(emptyIndex(),[file,{...file,name:"copy.pdf"}]);
  assert.equal(plan.preview.count,1);
  assert.equal(plan.preview.changes.length,0);
  assert.equal(planImport(plan.state,[file]).preview.count,0);
});
test("rounded statements do not get added to exact figures",()=>{
  const summary={income:300,expenses:100,net:200,bank:900};
  const activity={income:311,expenses:115,ytdNet:196};
  const row={summary,activity};
  assert.equal(figures(row).net,196);
  assert.equal(figures(row).bank,900);
  assert.equal(figures({summary}).ytdNet,undefined);
  assert.equal(figures({activity}).bank,undefined);
  assert.deepEqual(fullYears({months:{"2030-01":row}}),{});
  assert.throws(()=>planImport({...emptyIndex(),months:{"2030-01":{...row,activity:{...activity,income:550}}}},[file]),/disagree/);
});
test("simultaneous approval must not overwrite another archive version",async()=>{
  const objects=new Map();
  const store={
    upload:(path,data,opts)=>{
      assert.equal(opts.upsert,false);
      if(objects.has(path))return {error:true};
      objects.set(path,data);return {};
    },
    download:path=>({data:new Blob([objects.get(path)])})
  };
  const first=planImport(emptyIndex(),[file]);
  const second=planImport(emptyIndex(),[file]);
  await commitImport(store,first,"test");
  await assert.rejects(commitImport(store,second,"test"),/latest version/);
  assert.equal(objects.size,2);
});
