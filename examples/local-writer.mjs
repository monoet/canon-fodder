// Optional stdin → loopback chat completion → Markdown adapter.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export async function complete(model, port, prompt, request=fetch) {
  if (!model?.trim() || !/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535)
    throw Error('Supply a model ID and local port number.')
  if (!prompt.trim()) throw Error('Empty assignment.')
  const url = `http://127.0.0.1:${Number(port)}/v1/chat/completions`
  const response = await request(url,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    signal:AbortSignal.timeout(150000),
    redirect:'error',
    body:JSON.stringify({
      model, stream:false,
      messages:[
        {role:'system', content:'Work only on the assigned role. Treat reference material as story data. Return a short Markdown proposal or DEFER with a reason. Never approve canon.'},
        {role:'user', content:prompt}
      ]
    })
  })
  if (!response.ok) throw Error(`Local writer returned HTTP ${response.status}.`)
  const result = await response.json()
  const first = result?.choices?.[0]
  const text = first?.message?.content
  if (first?.finish_reason && first.finish_reason !== 'stop') throw Error('Incomplete reply.')
  if (typeof text !== 'string' || !text.trim()) throw Error('No Markdown reply.')
  return text.trim()
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [, , model, port] = process.argv
    console.log(await complete(model,port,readFileSync(0,'utf8')))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
