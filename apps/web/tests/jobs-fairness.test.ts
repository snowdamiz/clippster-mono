import { expect, it, vi } from 'vitest'
import { Jobs } from '../server/jobs'

it('caps owner backlog and runs three separate owners even behind a full first queue', async () => {
  const jobs: {owner:string, status:string}[] = []
  const store = {activeJobs:()=>jobs, saveJob:(job:typeof jobs[number])=>jobs.push(job)}
  const worker = new Jobs(store as never, {} as never, {} as never)
  const started:string[] = []
  vi.spyOn(worker as unknown as {execute:(job:typeof jobs[number])=>Promise<void>},'execute')
    .mockImplementation(async job => {
      job.status='running'
      started.push(job.owner)
      await new Promise<void>(()=>{})
    })
  const enqueue = (owner:string,kind:'import'|'detect'='import') =>
    worker.enqueue(String(jobs.length),{owner,id:owner} as never,kind,{})
  for(let i=0;i<5;i++) enqueue('a')
  expect(()=>enqueue('a')).toThrow(/five downloads/)
  enqueue('a','detect')
  enqueue('a','detect')
  expect(()=>enqueue('a','detect')).toThrow(/two AI/)
  for (const owner of ['b','c','d']) enqueue(owner)
  await Promise.resolve()
  expect(started).toEqual(['a','b','c'])
  for(let i=0;i<10;i++) enqueue('extra'+i)
  expect(()=>enqueue('overflow')).toThrow(/queue is full/)
})
