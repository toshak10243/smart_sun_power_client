import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
const require=createRequire(import.meta.url);
const parser=require('@babel/parser'),traverse=require('@babel/traverse').default;
const unsupported=new Set('p px py pt pb pl pr m mx my mt mb ml mr gap alignItems justifyContent flexWrap fontWeight fontFamily textAlign'.split(' '));
for(const file of ['src/components/BackOffice/ProjectSummaryTable.jsx','src/pages/BackOffice/WebOperationsWorkspace.jsx','src/components/BackOffice/WebFileWorkspace.jsx','src/components/WonStageModal.jsx','src/components/BackOffice/ReceiptPrintModal.jsx']){
  const ast=parser.parse(fs.readFileSync(file,'utf8'),{sourceType:'module',plugins:['jsx']});
  traverse(ast,{JSXOpeningElement(p){if(!['Box','Stack','Typography','Paper','TableCell'].includes(p.node.name.name))return;for(const attr of p.node.attributes)assert.ok(!unsupported.has(attr.name?.name),file+': unsupported shorthand '+attr.name?.name);}});
}
console.log('PASS: operations pages/dialogs do not use ignored MUI style props');
const server=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try{
  const {createProjectFileFromLead}=await server.ssrLoadModule('/src/services/projectFileIntake.js');
  const calls=[];
  const client={get:async url=>{calls.push(['get',url]);throw {response:{status:404}};},patch:async(...args)=>calls.push(['patch',...args]),post:async(...args)=>{calls.push(['post',...args]);return {data:{file_id:44,file_number:'TEST'}};}};
  const intake={lead:{id:10,status:'Won',payment_status:'Paid'},filePayload:{lead_id:10},statusPayload:{status:'Won',payment_status:'Advance'}};
  assert.equal((await createProjectFileFromLead(intake,client)).file_id,44);
  assert(!calls.some(([method])=>method==='patch'),'Existing Won lead must not change CRM status/payment fields');
  calls.length=0;
  await createProjectFileFromLead({...intake,lead:{id:10,status:'Negotiation'}},client);
  assert.deepEqual(calls.map(([method])=>method),['get','patch','post']);
  calls.length=0;
  assert.equal((await createProjectFileFromLead({...intake,pendingFile:{id:44,number:'TEST'}},client)).file_id,44);
  assert.equal(calls.length,0,'Document retries must reuse the existing project file');
  for(const status of [403,500]) {
    calls.length=0;
    await assert.rejects(()=>createProjectFileFromLead(intake,{...client,get:async()=>{throw {response:{status}};}}));
    assert.equal(calls.length,0,'Lookup failure must not create or update anything');
  }
  calls.length=0;
  await assert.rejects(()=>createProjectFileFromLead(intake,{...client,get:async()=>({data:{file:{id:44}}})}),/already exists/);
  assert.equal(calls.length,0,'Existing file must not trigger duplicate create or status update');
  console.log('PASS: existing Won intake preserves CRM fields; new conversion, duplicate guard, lookup failures and upload retry verified');
  const {default:Summary,DetailRow}=await server.ssrLoadModule('/src/components/BackOffice/ProjectSummaryTable.jsx');
  const summary=renderToStaticMarkup(React.createElement(Summary,null,
    React.createElement(DetailRow,{label:'K-number',value:'7667678679389'}),
    React.createElement(DetailRow,{label:'Panel',value:'Waaree | 615W'}),
    React.createElement(DetailRow,{label:'Inverter',value:'Polycab | 3 Phase'})));
  for(const expected of ['<table','<thead','<tbody','scope="row"','Field','Details','7667678679389','Waaree | 615W','Polycab | 3 Phase','table-layout:fixed','overflow-wrap:anywhere'])assert.ok(summary.includes(expected),'Missing summary table content/style: '+expected);
  console.log('PASS: shared project summary renders labelled table rows and complete values');
  const {default:Operations}=await server.ssrLoadModule('/src/pages/BackOffice/WebOperationsWorkspace.jsx');
  const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:['/back-office']},React.createElement(Operations)));
  for(const expected of ['Back-Office Operations','All files','Assigned desk','padding:18px','gap:12px','font-size:1.75rem','min-height:40px','white-space:nowrap'])assert.ok(html.includes(expected),'Missing applied UI style/content: '+expected);
  const docs=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:['/documents']},React.createElement(Operations,{documentsOnly:true})));
  assert.ok(docs.includes('Project Documents'));
  const out=path.resolve('../releases/operations-ui-preview.html');
  fs.writeFileSync(out,'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Operations UI layout preview</title><style>body{margin:0;background:#F5F7FA;font-family:Arial,sans-serif}main{padding:24px;max-width:1280px;margin:auto}*{box-sizing:border-box}</style></head><body><main>'+html+'</main></body></html>');
  console.log('PASS: actual rendered CSS includes compact metrics, filter padding/gaps, control height and non-wrapping actions');
  console.log('PASS: document library uses the shared design; standalone HTML preview created');
}finally{await server.close();}
