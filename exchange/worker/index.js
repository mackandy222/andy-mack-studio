const week = 604800000;
function requireThat(ok, message) {
  if (!ok) throw new Error("Input: " + message);
}
export async function exchange(db, user, data, now = Date.now()) {
  const sql = (q, ...args) =>
    args.length ? db.prepare(q).bind(...args) : db.prepare(q);
  await db.batch([
    sql(
      "CREATE TABLE IF NOT EXISTS proposals (id INTEGER PRIMARY KEY AUTOINCREMENT,owner TEXT UNIQUE, title TEXT, method TEXT, metric TEXT, created INTEGER)",
    ),
    sql(
      "CREATE TABLE IF NOT EXISTS feedback (giver TEXT, recipient TEXT, judgement TEXT, comment TEXT, sent INTEGER, PRIMARY KEY(giver,recipient), CHECK(giver<>recipient))",
    ),
  ]);
  const self = () =>
    sql(
      "SELECT rowid AS id,title,method,metric,created FROM proposals WHERE owner=?",
      user,
    ).first();
  const mine = await self();
  if (data) {
    const field = (k, min, max) => {
      const s = typeof data[k] === "string" ? data[k].trim() : "";
      requireThat(
        s.length >= min && s.length <= max,
        "Check the length of " + k + ".",
      );
      return s;
    };
    switch (data.action) {
      case "join":
        requireThat(
          !mine && data.consent === true,
          "Consent is required. One plan per account.",
        );
        await sql(
          "INSERT INTO proposals(owner,title,method,metric,created) VALUES (?,?,?,?,?)",
          user,
          field("title", 10, 140),
          field("method", 30, 650),
          field("metric", 5, 200),
          now,
        ).run();
        break;
      case "review": {
        requireThat(
          mine && Number.isSafeInteger(data.id) && mine.id !== data.id,
          "Choose another active plan.",
        );
        requireThat(
          ["Testable", "Needs detail", "Rethink the test"].includes(
            data.judgement,
          ),
          "Choose a judgement.",
        );
        const r = await sql(
          "INSERT OR IGNORE INTO feedback SELECT ?,p.owner,?,?,? FROM proposals p WHERE p.rowid=? AND p.owner<>? AND EXISTS (SELECT 1 FROM proposals WHERE owner=?)",
          user,
          data.judgement,
          field("comment", 25, 500),
          now,
          data.id,
          user,
          user,
        ).run();
        requireThat(
          r.meta.changes === 1,
          "Already reviewed or no longer available. Reload the page.",
        );
        break;
      }
      case "leave":
        await db.batch([
          sql("DELETE FROM feedback WHERE giver=? OR recipient=?", user, user),
          sql("DELETE FROM proposals WHERE owner=?", user),
        ]);
        break;
      default:
        requireThat(false, "Unknown action.");
    }
  }
  const me = await self();
  const threshold = now - week;
  // Only the earlier review in each pair opens a seven-day observation window.
  const stats = await sql(
    `WITH pairs AS (
 SELECT a.sent AS started, b.sent AS returned FROM feedback a
 LEFT JOIN feedback b ON a.giver=b.recipient AND a.recipient=b.giver
 WHERE b.sent IS NULL OR a.sent<b.sent OR (a.sent=b.sent AND a.giver<b.giver))
 SELECT (SELECT count(*) FROM proposals) AS people,
 (SELECT count(*) FROM feedback) AS reviews, count(*) AS pairs,
 count(CASE WHEN started<=? THEN 1 END) AS mature,
 count(CASE WHEN started<=? AND returned-started<=? THEN 1 END) AS reciprocated
 FROM pairs`,
    threshold,
    threshold,
    week,
  ).first();
  if (!me) return { stats };
  const others = (
    await sql(
      `SELECT p.rowid AS id,p.title,p.method,p.metric,
 a.sent AS given,b.sent AS received,b.judgement,b.comment
 FROM proposals p LEFT JOIN feedback a ON a.recipient=p.owner AND a.giver=?
 LEFT JOIN feedback b ON b.giver=p.owner AND b.recipient=?
 WHERE p.owner<>? ORDER BY given IS NULL DESC, received IS NOT NULL DESC, p.created`,
      user,
      user,
      user,
    ).all()
  ).results;
  return { stats, me, others };
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    const headers = {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (path === "/" && req.method === "GET")
      return new Response(html, {
        headers: { ...headers, "Content-Type": "text/html;charset=utf-8" },
      });
    if (path != "/api" || !["GET", "POST"].includes(req.method))
      return new Response("", { status: 404 });
    const user = req.headers.get("oai-authenticated-user-id");
    if (!user)
      return new Response("Sign in to participate.", { status: 401, headers });
    try {
      let body = null;
      if (req.method === "POST") {
        if (
          req.headers.get("X-Exchange") !== "1" ||
          req.headers.get("Sec-Fetch-Site") === "cross-site"
        )
          return new Response("", { status: 403 });
        const raw = await req.text();
        requireThat(raw.length <= 5000, "Request too large.");
        body = JSON.parse(raw);
      }
      return Response.json(await exchange(env.DB, user, body), { headers });
    } catch (e) {
      let bad = e.message.startsWith("Input: ");
      return new Response(
        bad
          ? e.message.slice(7)
          : "Unable to update the exchange. Reload and try again.",
        { status: bad ? 400 : 500, headers },
      );
    }
  },
};
const html = `<!doctype html><html lang="en-GB"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>100X · Research Exchange</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f5ee;color:#153e37;font:16px/1.55 system-ui,sans-serif}main{max-width:980px;margin:auto;padding:20px}header,.row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}header{margin-bottom:20px}strong{font:bold italic 30px Arial;letter-spacing:-2px}h1,h2,h3{font:normal 34px/1.12 Georgia;margin:10px 0 16px;letter-spacing:-.7px}h1{font-size:clamp(34px,5vw,56px)}h3{font-size:25px}p{margin:8px 0 16px}article,section{padding:clamp(18px,3vw,32px);border:1px solid #d5dfd4;background:#fffefa;border-radius:20px;margin:14px 0;overflow-wrap:anywhere}section{background:#123f37;color:#fffef0;display:grid;grid-template-columns:2fr 1fr;align-items:center;gap:14px}svg{width:100%}.tag{font-weight:700;font-size:12px;letter-spacing:1.6px;text-transform:uppercase}section .tag{color:#def894}small{font-size:14px;color:#51665e}button,input,textarea,select{font:inherit;border:1px solid #b1c6be;padding:11px 15px;border-radius:11px;color:inherit;max-width:100%}button{background:white;cursor:pointer;font-weight:650}button:hover{border-color:#123f37}button:disabled{opacity:.55}.go{background:#164f42;color:white}section button{background:#dff798;color:#123f37;border:0}label{display:block;font-weight:600;margin:16px 0}textarea,input:not([type=checkbox]),select{display:block;width:100%;margin-top:5px;font-weight:400}input[type=checkbox]{width:19px;height:19px;vertical-align:middle}summary{cursor:pointer;font-weight:650}details{margin:16px 0}nav{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0}nav button{font-size:14px;padding:9px 12px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.stats div,blockquote{background:#e5eee4;padding:16px;border-radius:14px;margin:0}b.num{display:block;font:32px Georgia}a{color:inherit}#error{background:#ffe5cf;padding:10px}#error:empty{display:none}button:focus-visible{outline:3px solid orange}footer{margin-top:28px} @media(max-width:620px){section{display:block}svg{display:none}.stats div{padding:10px;font-size:13px}b.num{font-size:24px}main{padding:14px}nav button{padding:8px}}
@media print{header,footer,section,nav,button,details,#error,.noprint{display:none!important}body,article{background:white;color:black;border:none;padding:0}blockquote{break-inside:avoid}main{padding:0}}
</style>
<main><header><div><strong>100X</strong> &nbsp; Research Exchange</div><span class="tag">Andy Mack · Pilot 01</span></header>
<section><div><div class="tag">A study of reciprocity</div><h1>Will researchers return the favour?</h1><p>Share one experiment. Give someone a useful second opinion. See whether they review yours within seven days.</p><button id="start">Submit a plan ↗</button></div>
<svg viewBox="0 0 260 220" aria-hidden="true"><g fill="none" stroke="#88bc9f" opacity=".5"><circle cx="130" cy="110" r="106"/><circle cx="130" cy="110" r="90"/></g><g stroke-width="16" fill="none"><path stroke="#dbf694" d="M56 128A76 76 0 0 1 188 61"/><path stroke="#ffb772" d="M204 92A76 76 0 0 1 72 159"/></g><path fill="#dbf694" d="M162 68L207 83 200 36Z"/><path fill="#ffb772" d="M98 152L53 137 60 184Z"/><circle cx="111" cy="110" r="15" fill="#dbf694"/><circle cx="149" cy="110" r="15" fill="#ffb772"/></svg></section>
<nav id="tabs"></nav><div role="alert" id="error"></div><div id="view">Opening the research desk…</div>
<footer><small>100X by Andy Mack · Experimental peer feedback. Drafts are unpublished and have no journal review or certification.</small><details id="settings"><summary>Participation and withdrawal</summary><p>Adults only. Use original, non-sensitive ideas. Members can see your plan and participant number. The recipient sees your comments. The site operator can access records, including site account IDs, plans, reviews and timestamps. Aggregate results appear in downloadable papers. No emails are collected by this app.</p><p>Withdrawal deletes your plan and reviews given and received from the live study. Earlier downloads cannot be recalled. No automatic expiry. To withdraw, remove your records here.</p><button id="leave" hidden>Withdraw and delete records</button></details></footer></main>
<script>
const $=id=>document.getElementById(id)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let state,tab='plan',busy=false
async function send(data,next){
 if(busy)return
 busy=true;$('error').textContent=''
 try{
 const r=await fetch('/api',data?{method:'POST',headers:{'X-Exchange':'1','Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(r.status===401){$('view').innerHTML='<a href="/signin-with-chatgpt?returnTo=%2F" target="_top">Sign in with ChatGPT to continue</a>';return}
 if(!r.ok)throw Error(await r.text())
 state=await r.json();show(next||(state.me?'review':'plan'))
 }catch(e){$('error').textContent=e.message;$('error').scrollIntoView()}finally{busy=false}
}
const act=(t,label)=>'<button data-go="'+t+'" class="'+(tab===t?'go':'')+'">'+label+'</button>'
function form(){return '<article><div class="tag">01 · Start with a question</div><h2>Share a testable idea</h2><p>One plan per participant. Start with a comparison, a method and a measurable outcome. Your plan stays fixed once submitted.</p><form id="join"><label>Research question<input name="title" minlength="10" maxlength="140" placeholder="Does a shorter prompt improve accuracy?" required></label><label>How will you test it?<textarea name="method" rows="4" minlength="30" maxlength="650" placeholder="Use the same 20 questions with two prompt lengths. Score the replies without seeing which prompt was used." required></textarea></label><label>What will you measure?<input name="metric" minlength="5" maxlength="200" placeholder="Number of correct answers out of 20" required></label><small>We study whether reviews are returned within seven days. Reviews are voluntary. Your plan is shared with members. Your review goes to its recipient. The operator stores your site account ID, submissions and times until withdrawal. Results are reported in aggregate. Avoid personal or confidential details. Withdrawal is available below. You get a paper draft even if nobody responds. Participation conveys no authorship or publication rights to the group study.</small><label><input type="checkbox" required name="consent"> I am 18 or over and agree to participate.</label><button class="go">Share my plan</button></form></article>'}
function plan(p){return '<h3>'+esc(p.title)+'</h3><p>'+esc(p.method)+'</p><b>Measure</b> · '+esc(p.metric)}
function panel(p){return '<article><div class="tag">Plan '+p.id+(p.received?' · This member reviewed yours':'')+'</div>'+plan(p)+(p.given?'<p>✓ Your review was sent.</p>':'<details><summary>Review this plan</summary><form data-id="'+p.id+'"><label>Is the design testable?<select name="judgement"><option>Testable</option><option>Needs detail</option><option>Rethink the test</option></select></label><label>Suggest one specific improvement<textarea required minlength="25" maxlength="500" rows="3" name="comment" placeholder="What might change the result, and how could they check it?"></textarea></label><small>Shared with the researcher. Check the design only. A positive verdict is never required.</small><p><button class="go">Send review</button></p></form></details>')+'</article>'}
function show(next){
 tab=next
 const {stats:s,me:m,others=[]}=state,received=others.filter(p=>p.received)
 $('start').textContent=m?'Review a plan ↗':'Submit a plan ↗'
 $('leave').hidden=!m
 $('tabs').innerHTML=(m?act('review','Review desk')+act('mine','My paper · '+received.length):act('plan','Join pilot'))+act('results','Study paper')+'<button id="reload">Refresh</button>'
 let out=''
 const printBtn='<button class="go" onclick="window.print()">Print / save PDF</button>'
 const stamp='<div class="tag">Unpublished draft · '+new Date().toISOString().slice(0,10)+'</div>'
 if(tab==='plan')out=form()
 if(tab==='review')out='<article><div class="tag">Your next small action</div><h2>Read one plan. Suggest one change.</h2><p>After you open the desk, choose one idea. Check whether the proposed measure answers the question. Return reviews are optional. Come back within a week to see new feedback.</p>'+(!others.length?'<p>You are the first participant. Once others join, their plans will appear here. Your own draft is ready.</p>':'')+act('mine','Read my draft')+'</article>'+others.map(panel).join('')
 if(tab==='mine')out='<article>'+stamp+'<h2>Study protocol · '+m.id+'</h2>'+plan(m)+'<h3>Design feedback</h3>'+(received.map(p=>'<blockquote><b>'+esc(p.judgement)+'</b><p>'+esc(p.comment)+'</p></blockquote>').join('<br>')||'<p>Awaiting an independent assessment.</p>')+'<h3>Scope</h3><p>This document describes a proposed experiment. No outcome data have been submitted. Feedback assesses the design only. Ask permission before quoting reviewers publicly.</p>'+printBtn+'</article>'
 if(tab==='results')out='<article>'+stamp+'<h2>Do researchers return a review?</h2><p>100X Research Exchange · Observational pilot</p><div class="stats"><div><b class="num">'+s.people+'</b>Participants</div><div><b class="num">'+s.reviews+'</b>Reviews</div><div><b class="num">'+(s.mature?(100*s.reciprocated/s.mature).toFixed(1)+'%':'—')+'</b>Returned</div></div><h3>Method</h3><p>Each distinct pair enters the sample on its first review. A return means the recipient reviewed the original reviewer’s plan within 168 hours. Both plans had to exist. Only pairs observed for a full seven days enter the rate, including early successes at the end of their window.</p><h3>Results</h3><p>'+(s.mature?s.reciprocated+' of '+s.mature+' completed windows contained a return review.':'No complete seven-day windows yet. There is no estimate to report.')+' '+(s.pairs-s.mature)+' windows are still open.</p><h3>Limitations</h3><p>Participants volunteer and may review several plans. Seeing a return request, available time and withdrawals can affect this rate. Only active records count. The measure captures behaviour, not review quality or the causal effect of offering a paper.</p>'+printBtn+'</article>'
 $('view').innerHTML=out
}
$('start').onclick=()=>{if(state){show(state.me?'review':'plan');$('tabs').scrollIntoView()}}
document.addEventListener('click',e=>{if(e.target.dataset.go)show(e.target.dataset.go);if(e.target.id==='reload')send(null,tab)})
$('leave').onclick=()=>{if(confirm('Delete your plan and all reviews involving you? This cannot be undone.'))send({action:'leave'},'plan')}
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,data=Object.fromEntries(new FormData(f))
 if(f.id==='join')await send({...data,action:'join',consent:data.consent==='on'},'mine')
 else await send({...data,action:'review',id:Number(f.dataset.id)},'review')
 if(!$('error').textContent){$('tabs').scrollIntoView();if(f.id!=='join')$('view').insertAdjacentHTML('afterbegin','<p role="status">✓ Review delivered. You gave another researcher a practical next step.</p>')}
})
send()
</script></html>`;
