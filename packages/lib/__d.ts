import fs from "node:fs"; import postgres from "postgres";
const url=fs.readFileSync("../../apps/backend/.env","utf8").match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)/m)![1]!;
const c=postgres(url,{max:1,prepare:false,fetch_types:false});
const Q=()=>c`select kind, sum(calls)::int calls, sum(ms)::float ms from (select case when query ~ 'stamp AS' then 'refresh' when query ~ 'souq_eligible' then 'old' when query ~ 'souq_listed_stores ls' then 'new' else 'other app' end kind, calls, total_exec_time ms from pg_stat_statements where query !~ 'pg_stat') x group by 1`;
(async()=>{const a=Object.fromEntries((await Q()).map(r=>[r.kind,r]));await new Promise(r=>setTimeout(r,540000));for(const r of await Q()){const p:any=a[r.kind]??{calls:0,ms:0};console.log(r.kind,"calls",r.calls-p.calls,"ms",Math.round(r.ms-p.ms))}await c.end()})();
