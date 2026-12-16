(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const feeds = {
    switchboard: { number:'01', name:'SWITCHBOARD', condition:'INPUT LOCKED · 03:17:00', description:'A bank of empty sockets. One green lamp holds steady, though the board has no incoming line.', anomaly:'The cycle counter has stopped at 03:17. Its paper wheel is warm, but the desk clock advances. The loop is powered locally, not arriving from outside.', clue:'cycle', evidence:'Cycle counter halted at 03:17; signal is local.' },
    pump: { number:'02', name:'PUMP ROOM', condition:'SENSOR BANK · DRY', description:'The sump gauge rests at zero. A clipboard hangs below it, its last page turned face to the wall.', anomaly:'The overnight sheet says every station checked clear at 03:17. The water sensor is dry. Someone entered the same all-clear six times, once for each sector.', clue:'pump', evidence:'Pump-room sheet: all six sectors marked clear; sump is dry.' },
    stairwell: { number:'03', name:'EAST STAIR', condition:'DOOR CLOSED · NO MOTION', description:'A landing light hums over an empty stair. The door is shut, and its wire-glass pane is dark.', anomaly:'A note is pinned beneath the handrail: “If the channel drops, keep the line open. They answer together.” The initials are M.V. No one has used the stair since the station was sealed.', clue:'memo', evidence:'M.V. note: keep the line open until all stations answer.' },
    records: { number:'04', name:'TAPE ROOM', condition:'REEL RUNNING · NO INPUT', description:'Reels turn behind glass. There is no operator in the room and no microphone on the desk.', anomaly:'The machine repeats a final transmission: “North clear. East clear. South clear. We are all out. You can close the line now.” The voice is followed by the relay click, then the same words begin again.', clue:'reel', evidence:'Master reel: six-sector all-clear, then a relay click and identical replay.' },
    relay: { number:'05', name:'RELAY BAY', condition:'BYPASS CIRCUIT · ENGAGED', description:'A service cabinet stands open. Cloth tape crosses one switch; the maintenance diagram is folded behind its door.', anomaly:'The bypass routes the recorder output back into the transmit bus. The diagram marks the safe isolation switch in amber. The latch is still sealed from the outside.', clue:'map', evidence:'Relay diagram confirms recorder-to-transmit bypass and safe isolation switch.' },
    gate: { number:'06', name:'NORTH GATE', condition:'BARRIER DOWN · EXTERIOR EMPTY', description:'Rain tracks down the gate glass. A weather siren points toward the empty access road.', anomaly:'The return switch is intact. Its label reads: RECOVERY CHANNEL — USE ONLY AFTER ALL CLEAR IS VERIFIED. The switch sends one recorded message outward; it does not open a door.', clue:'return', evidence:'North-gate recovery switch can send one verified all-clear; it is not an entry control.' }
  };
  const initial = () => ({ version:1, visited:[], clues:[], ending:null, relay:'HELD / 03:17', recorder:'STANDBY', noise:'-42 dB', journal:[] });
  let state = initial(), selected = 'switchboard', audioContext = null, audioNode = null, saveError = false;
  const key = 'dead-air-night-desk-v1';
  const validIds = new Set(Object.keys(feeds));
  const clueIds = new Set(Object.values(feeds).map(feed => feed.clue));
  const safeStorage = () => { try { return window.localStorage; } catch (_) { return null; } };
  const storage = safeStorage();
  const stamp = () => {
    const base = 17 + state.journal.length * 2;
    return `03:${String(Math.min(59, base)).padStart(2, '0')}:${String((state.journal.length * 7) % 60).padStart(2, '0')}`;
  };
  const log = (message) => { state.journal.push({ time:stamp(), message }); if (state.journal.length > 30) state.journal.shift(); };
  const save = () => {
    if (!storage) { saveError = true; $('#save-status').textContent = 'STORAGE UNAVAILABLE'; $('#save-indicator').textContent = 'NOT SAVED'; return; }
    try { storage.setItem(key, JSON.stringify(state)); saveError = false; $('#save-status').textContent = 'LOCAL SAVE READY'; $('#save-indicator').textContent = 'LOCAL SAVE READY'; }
    catch (_) { saveError = true; $('#save-status').textContent = 'SAVE BLOCKED'; $('#save-indicator').textContent = 'NOT SAVED'; }
  };
  const load = () => {
    if (!storage) return;
    try {
      const raw = storage.getItem(key); if (!raw) return;
      const value = JSON.parse(raw);
      if (!value || value.version !== 1 || !Array.isArray(value.visited) || !Array.isArray(value.clues)) throw new Error('Invalid save');
      state = initial();
      state.visited = [...new Set(value.visited.filter(id => validIds.has(id)))];
      state.clues = [...new Set(value.clues.filter(id => clueIds.has(id)))];
      state.ending = typeof value.ending === 'string' && ['archive','isolate','answer'].includes(value.ending) ? value.ending : null;
      state.relay = typeof value.relay === 'string' ? value.relay.slice(0, 40) : state.relay;
      state.recorder = typeof value.recorder === 'string' ? value.recorder.slice(0, 40) : state.recorder;
      state.noise = typeof value.noise === 'string' ? value.noise.slice(0, 20) : state.noise;
      state.journal = Array.isArray(value.journal) ? value.journal.filter(item => item && typeof item.message === 'string' && typeof item.time === 'string').slice(-30).map(item => ({ time:item.time.slice(0, 8), message:item.message.slice(0, 140) })) : [];
    } catch (_) {
      try { storage.removeItem(key); } catch (__) {}
      state = initial(); saveError = true;
    }
  };
  const addClue = (id) => {
    const item = feeds[Object.keys(feeds).find(name => feeds[name].clue === id)];
    if (!state.clues.includes(id)) {
      state.clues.push(id); state.recorder = 'EVIDENCE COPIED'; log(item.evidence);
      $('#action-feedback').textContent = `EVIDENCE LOGGED: ${item.evidence}`;
    } else $('#action-feedback').textContent = 'This trace is already indexed. No duplicate recording was made.';
  };
  const refresh = () => {
    const feed = feeds[selected], observed = state.visited.length;
    $$('.feed').forEach(button => {
      const id = button.dataset.feed, data = feeds[id], done = state.clues.includes(data.clue);
      const clueAvailable = {
        switchboard: true,
        pump: state.clues.includes('cycle'),
        stairwell: state.clues.includes('pump'),
        records: state.clues.includes('memo'),
        relay: state.clues.includes('reel'),
        gate: state.clues.includes('map')
      };
      button.classList.toggle('selected', id === selected);
      button.classList.toggle('has-anomaly', !done && !state.ending && clueAvailable[id]);
      button.setAttribute('aria-pressed', String(id === selected));
      button.querySelector('i').textContent = done ? 'LOGGED' : (state.visited.includes(id) ? 'SEEN' : 'LIVE');
    });
    $('#selected-feed-name').textContent = `${feed.number} / ${feed.name}`;
    $('#feed-condition').textContent = feed.condition;
    $('#feed-description').textContent = feed.description;
    $('#observed-count').textContent = `OBSERVED ${observed}/6`;
    $('#analysis-count').textContent = state.visited.includes(selected) ? 'TRACE RECHECK AVAILABLE' : 'NO TRACE LOGGED';
    const anomaly = $('#anomaly-copy'); anomaly.hidden = !state.clues.includes('cycle') && selected !== 'switchboard';
    if (state.clues.includes(feed.clue)) { anomaly.hidden = false; anomaly.textContent = feed.anomaly; }
    else if (selected === 'switchboard') { anomaly.hidden = true; }
    else anomaly.textContent = 'The trace is not clear yet. Check the switchboard first, then compare what this room records.';
    $('#evidence-count').textContent = `${state.clues.length} / 6`;
    $('#evidence-list').replaceChildren();
    if (!state.clues.length) { const li=document.createElement('li'); li.className='empty-evidence'; li.textContent='No evidence recorded.'; $('#evidence-list').append(li); }
    state.clues.forEach(id => { const li=document.createElement('li'); li.textContent=Object.values(feeds).find(f=>f.clue===id).evidence; $('#evidence-list').append(li); });
    $('#journal').replaceChildren();
    const entries = [{time:'03:17:00',message:'Night desk online. All six feeds present.'},{time:'03:17:04',message:'A signal repeats beneath the carrier tone.'}, ...state.journal];
    entries.forEach(entry => { const li=document.createElement('li'), time=document.createElement('time'), text=document.createElement('span'); time.textContent=entry.time; text.textContent=entry.message; li.append(time,text); $('#journal').append(li); });
    $('#relay-status').textContent = state.relay; $('#recorder-status').textContent = state.recorder; $('#noise-status').textContent = state.noise;
    $('#case-state').textContent = state.ending ? 'CLOSED' : 'OPEN';
    $('#ending-hint').textContent = state.ending ? endings[state.ending].result : 'Read the line, compare the room, then choose what the desk should do.';
    document.body.classList.toggle('terminal-ended', Boolean(state.ending));
    buildEndings();
  };
  const endings = {
    archive: { title:'[ COPY THE REEL / LEAVE THE LINE SEALED ]', required:['pump','reel'], result:'The original reel is copied and the station is left undisturbed. The loop remains contained in its closed circuit; the record survives without another transmission.', run:() => { state.recorder='ARCHIVE COPIED'; state.relay='SEALED / UNCHANGED'; log('Master reel copied to the desk archive. Relay left sealed.'); } },
    isolate: { title:'[ ISOLATE THE LOCAL BYPASS ]', required:['pump','map'], result:'The dry sump report rules out a live emergency; the diagram identifies the local loop. The documented isolation switch breaks the recorder feedback without cutting the station feed.', run:() => { state.relay='ISOLATED / LOCAL'; state.recorder='LOOP STOPPED'; state.noise='-68 dB'; log('Documented relay isolator opened. Local loop stopped; all six feeds remain powered.'); } },
    answer: { title:'[ SEND THE VERIFIED ALL-CLEAR ]', required:['cycle','pump','memo','reel','map','return'], result:'The timestamp, dry sensor, operator note, master reel, wiring diagram and recovery switch agree. One copy of the verified all-clear is sent outward; the recorder loop is isolated. No live location or person was contacted.', run:() => { state.relay='ISOLATED / REPLIED'; state.recorder='ONE MESSAGE SENT'; state.noise='-68 dB'; log('Verified recorded all-clear sent once on the fictional recovery channel; feedback isolated.'); } }
  };
  function buildEndings() {
    const box=$('#ending-actions'); box.replaceChildren();
    Object.entries(endings).forEach(([id,ending]) => {
      const button=document.createElement('button'); button.type='button'; button.className='terminal-button'; button.textContent=ending.title;
      const allowed=ending.required.every(clue=>state.clues.includes(clue));
      button.disabled=Boolean(state.ending)||!allowed;
      button.title=allowed?'':`Requires ${ending.required.map(clue=>Object.values(feeds).find(f=>f.clue===clue).name).join(', ')} evidence`;
      button.addEventListener('click',()=>finish(id)); box.append(button);
    });
  }
  function finish(id) {
    const ending=endings[id]; if(!ending||state.ending||!ending.required.every(clue=>state.clues.includes(clue))) return;
    ending.run(); state.ending=id; log(`CASE CLOSED: ${ending.result}`); save(); refresh(); $('#action-feedback').textContent='Case disposition recorded. Restart to investigate again.';
  }
  $$('.feed').forEach(button=>button.addEventListener('click',()=>{
    selected=button.dataset.feed;
    if(!state.visited.includes(selected)){state.visited.push(selected);log(`Feed selected: ${feeds[selected].name}.`);save();}
    refresh();
  }));
  $('#inspect-button').addEventListener('click',()=>{
    if(state.ending){$('#action-feedback').textContent='This case is closed. Restart to begin another investigation.';return;}
    const feed=feeds[selected];
    if(selected!=='switchboard'&&!state.clues.includes('cycle')) { $('#action-feedback').textContent='The line is too faint to resolve. Inspect the switchboard trace first.'; return; }
    if(selected==='records'&&!state.clues.includes('memo')){ $('#action-feedback').textContent='The reel index needs an operator reference. Find the stairwell note first.'; return; }
    if(selected==='relay'&&!state.clues.includes('reel')){ $('#action-feedback').textContent='The wiring label is smudged. Compare it with the tape-room relay click first.'; return; }
    if(selected==='gate'&&!state.clues.includes('map')){ $('#action-feedback').textContent='The recovery switch has an unreadable label. Find the relay diagram first.'; return; }
    if(!state.visited.includes(selected))state.visited.push(selected);
    $('#anomaly-copy').hidden=false; $('#anomaly-copy').textContent=feed.anomaly;
    addClue(feed.clue); save(); refresh();
  });
  const docs = [
    {title:'SHIFT HANDOVER // 03:10',body:'<p>Blackwater Relay Station was decommissioned in 1998 after the last scheduled transmission. No crew is assigned tonight. All camera imagery and paperwork in this desk simulation are fictional.</p><p>Night operator Mara Venn signed the final closeout. The line should remain receive-only after the final all-clear.</p>',clue:'cycle',action:'Index timestamp discrepancy'},
    {title:'MAINTENANCE SLIP // 02:50',body:'<p>Recorder relay R-6 has a manual bypass. Never bridge the playback output to transmit after a handover. The amber mark on the cabinet diagram identifies the safe isolator.</p><p>Recovery channel is for one verified all-clear only. Confirm all six sector records before sending.</p>',clue:'map',action:'Index maintenance procedure'},
    {title:'PAPER LOG // FINAL NIGHT',body:'<p>At 03:17 the operator entered a clear report for each sector. The pump sensor read dry. The reel contains the operator’s final recorded message. Treat the repeated transmission as recorded equipment state, not a live distress call.</p><p>Each paper record corroborates the fictional station timeline; none describes a real facility.</p>',clue:'pump',action:'Index paper log'}
  ];
  const openDocuments=()=>{
    const host=$('#documents-copy'), actions=$('#document-actions'); host.replaceChildren(); actions.replaceChildren();
    docs.forEach(doc=>{
      const section=document.createElement('article'), title=document.createElement('h3'), body=document.createElement('div'), button=document.createElement('button');
      title.textContent=doc.title; body.innerHTML=doc.body; section.append(title,body); host.append(section);
      button.className='terminal-button';button.type='button';button.textContent=`[ ${doc.action.toUpperCase()} ]`;
      button.addEventListener('click',()=>{ if(state.ending){$('#action-feedback').textContent='Case closed. Restart to review evidence again.';return;} addClue(doc.clue); save(); refresh(); $('#action-feedback').textContent=`DOCUMENT INDEXED: ${doc.title}`; });
      actions.append(button);
    });
    $('#document-dialog').hidden=false; $('#close-documents').focus();
  };
  $('#document-button').addEventListener('click',openDocuments);
  $('#close-documents').addEventListener('click',()=>{$('#document-dialog').hidden=true;$('#document-button').focus();});
  $('#document-dialog').addEventListener('click',event=>{if(event.target===$('#document-dialog'))$('#document-dialog').hidden=true;});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#document-dialog').hidden){$('#document-dialog').hidden=true;$('#document-button').focus();}});
  $('#restart').addEventListener('click',()=>{
    if(!window.confirm('Restart this fictional investigation and erase its local saved progress?'))return;
    state=initial(); selected='switchboard';
    if(storage){try{storage.removeItem(key);}catch(_){saveError=true;}}
    $('#action-feedback').textContent='Fresh shift started. Inspect the switchboard first.';
    $('#save-status').textContent=saveError?'SAVE BLOCKED':'LOCAL SAVE READY'; $('#save-indicator').textContent=saveError?'NOT SAVED':'LOCAL SAVE READY';
    refresh();
  });
  $('#flash-toggle').addEventListener('click',event=>{
    const enabled=event.currentTarget.getAttribute('aria-pressed')!=='true';
    event.currentTarget.setAttribute('aria-pressed',String(enabled)); event.currentTarget.querySelector('span').textContent=enabled?'FLASH REDUCED':'LOW FLASH';
    document.body.classList.toggle('reduced-motion',enabled);
  });
  $('#audio-toggle').addEventListener('click',async event=>{
    const enabled=event.currentTarget.getAttribute('aria-pressed')!=='true';
    if(!enabled){
      try{
        const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw new Error('Audio unavailable');
        audioContext=audioContext||new Audio();await audioContext.resume();
        audioNode=audioContext.createOscillator();const gain=audioContext.createGain();
        audioNode.type='triangle';audioNode.frequency.value=54;gain.gain.value=.012;
        const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=130;
        audioNode.connect(filter);filter.connect(gain);gain.connect(audioContext.destination);audioNode.start();
        event.currentTarget.setAttribute('aria-pressed','true');event.currentTarget.querySelector('span').textContent='AMBIENCE ON';
      }catch(_){$('#action-feedback').textContent='Ambient tone is unavailable in this browser; the investigation still works without it.';}
    }else{
      if(audioNode){try{audioNode.stop();}catch(_){} audioNode=null;}
      event.currentTarget.setAttribute('aria-pressed','false');event.currentTarget.querySelector('span').textContent='AMBIENCE OFF';
    }
  });
  load(); refresh();
  if(saveError){$('#save-status').textContent='SAVE UNAVAILABLE';$('#save-indicator').textContent='NOT SAVED';}
  if(!storage){$('#save-status').textContent='STORAGE UNAVAILABLE';$('#save-indicator').textContent='NOT SAVED';}
})();
