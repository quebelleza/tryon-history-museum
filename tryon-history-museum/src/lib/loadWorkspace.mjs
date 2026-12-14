export async function loadWorkspace(store){
  const {data,error}=await store.list("workspace",{limit:1,sortBy:{column:"name",order:"desc"}});
  if(error)throw Error();
  if(!data.length)return {version:0,done:{},bills:[],grants:[]};
  const file=await store.download("workspace/"+data[0].name);
  return JSON.parse(await file.data.text());
}
