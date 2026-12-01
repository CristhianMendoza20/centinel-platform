const t={success:"Éxito",failed:"Error",skipped:"跳过",running:"进行中",pending:"等待"};function u(e){return t[e||""]||"等待"}function i(e){if(e.message?.trim())return e.message;if(e.success)return"部署完成";const n=e.steps?.find(r=>r.status==="failed");return n?.name?`${n.name}Error`:"部署Error"}function o(e){return e?.length?e.map(n=>{const r=`--- ${n.name} [${u(n.status)}] ---`,s=n.output?.trim();return s?`${r}
${s}`:r}).join(`

`):""}export{o as f,i as r,u as s};
