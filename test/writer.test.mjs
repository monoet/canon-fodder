import test from 'node:test'
import assert from 'node:assert/strict'
import { complete } from '../examples/local-writer.mjs'

test('the optional writer stays on loopback and requests one complete message',async()=>{
  const result = await complete('local','1234','Walk to the landing.',async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:1234/v1/chat/completions')
    assert.equal(options.redirect,'error')
    const body = JSON.parse(options.body)
    assert.equal(body.stream,false)
    assert.equal(body.model,'local')
    assert.equal(body.messages[1].content,'Walk to the landing.')
    return Response.json({choices:[{message:{content:'  The steps are wet.  '},finish_reason:'stop'}]})
  })
  assert.equal(result,'The steps are wet.')
})
test('bad ports and incomplete model replies fail without submitting text',async()=>{
  for (const port of ['0','-1','65536','1234/bad']) {
    await assert.rejects(complete('local',port,'test'),/port/)
  }
  for (const response of [
    new Response('',{status:503}), Response.json({choices:[]}),
    Response.json({choices:[{message:{content:'a fragment'},finish_reason:'length'}]})
  ]) await assert.rejects(complete('local','8000','test',async()=>response))
})
