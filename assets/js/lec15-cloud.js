/* Lecture 15: asynchronous quiz, existing Hub identity and session ownership. */
(async()=>{
if(location.protocol==='file:')return;
const P=window.LecturePlatform,ID='lec15',form=document.querySelector('#async-quiz');
const gate=document.createElement('div');gate.style.cssText='position:fixed;inset:0;z-index:999;background:#f7f4f0;display:grid;place-items:center';gate.innerHTML='<div class="card"><h2>Lecture 15</h2><p id="join-status">Loading…</p><form id="join-form" hidden><label>Class password<input type="password" id="join-code" required></label><button class="btn btn-accent">Confirm name & join</button></form><a href="Lecture-hub.html">Return to Hub</a></div>';document.body.append(gate);
const msg=t=>document.querySelector('#join-status').textContent=t;
let student,session,policy,config,role='review';
const open=()=>role==='student'&&policy?.hubStatus==='student'&&policy.hubSections?.[student.section]&&config?.sessionActive&&config.activeSections?.[student.section]&&session===config.sessionId;
function lock(){form.querySelectorAll('input,select,button').forEach(e=>e.disabled=!open());}
async function load(src){await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Firebase could not load. Reload to retry.'));document.head.append(s);});}
async function enter(){config=(await P.lecture(ID).get()).data()||{};session=config.sessionId;
 P.hub().onSnapshot(s=>{policy=(s.data()?.lectures||[]).find(x=>x.id===ID);lock();});P.lecture(ID).onSnapshot(s=>{config=s.data()||{};lock();});
 if(role==='student'){
  P.heartbeat(ID,student.id,session,e=>{document.querySelector('#quiz-feedback').textContent=e.message;});
  P.sessions(ID).doc(session).collection('results').doc(student.id).onSnapshot(s=>{if(s.data()?.premiumQuiz)window.Lec15Quiz.restore(s.data().premiumQuiz);},e=>{document.querySelector('#quiz-feedback').textContent='Unable to load saved quiz: '+e.message;});
 }
 document.querySelector('.draft-banner').textContent=role==='student'?student.name+' · '+student.section+' · Asynchronous · Quiz available now':role==='instructor'?'Instructor · View attendance and scores in Hub Settings':'Review · Quiz closed';
 for(const el of document.querySelectorAll('.source'))if(el.textContent.includes('Local preview:'))el.textContent=role==='student'?'Attempts are saved to Firebase. Retries allowed.':'Quiz submissions require student access.';
 lock();gate.remove();
}
window.Lec15Cloud={save:async result=>{
 if(!open())throw Error('Quiz is closed. Re-enter through the Hub.');
 const user=firebase.auth().currentUser;if(!user||P.teacher(user))throw Error('Student login required.');
 const ref=P.sessions(ID).doc(session).collection('results').doc(student.id);
 await P.init().runTransaction(async tx=>{
 const [h,c,l,r]=await Promise.all([tx.get(P.hub()),tx.get(P.claimRef(ID,student.id)),tx.get(P.lecture(ID)),tx.get(ref)]);
 const pol=(h.data()?.lectures||[]).find(x=>x.id===ID),claim=c.data(),cfg=l.data();P.assertOpen(pol,student.section);
 if(claim?.ownerUid!==user.uid||claim.sessionId!==session||cfg?.sessionId!==session||!cfg.sessionActive||!cfg.activeSections?.[student.section])throw Error('Access or session changed. Rejoin through the Hub.');
 const graded=window.Lec15Quiz.grade(result.values);
 tx.set(ref,{name:student.name,section:student.section,ownerUid:user.uid,premiumQuiz:{...result,...graded,model:'premium-drivers-v1'},attemptsPremium:(r.data()?.attemptsPremium||0)+1,updatedAt:P.stamp()},{merge:true});
 });
}};
try{
 const entry=JSON.parse(sessionStorage.getItem('lecture-hub-entry')||'null');if(!entry||entry.lectureId!==ID||Date.now()-entry.issuedAt>12*3600000||entry.issuedAt>Date.now()+60000){location.replace('Lecture-hub.html');return;}
 for(const name of ['app','auth','firestore'])await load('https://www.gstatic.com/firebasejs/10.14.1/firebase-'+name+'-compat.js');await P.ready();policy=await P.config(ID);
 if(entry.role==='instructor'&&P.teacher(firebase.auth().currentUser)){role='instructor';await enter();}
 else if(policy.hubStatus==='guest'){role='review';await enter();}
 else{student=entry.student;if(!student)throw Error('Choose your section and name in the Hub.');P.assertOpen(policy,student.section);msg(student.name+' · '+student.section+' — confirm this is your name.');document.querySelector('#join-form').hidden=false;document.querySelector('#join-form').onsubmit=async e=>{e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;try{await P.join(ID,student,document.querySelector('#join-code').value);role='student';await enter();}catch(err){msg(err.message);btn.disabled=false;}};}
}catch(e){msg(e.message);}
})();
