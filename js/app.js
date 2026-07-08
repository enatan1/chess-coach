/* ============================== STATE ============================== */
const state = {
  activeTab:'learn',
  opening:'italian',
  variation:'pianissimo',
  learn:{ ply:0, game:null },
  drill:{ ply:0, game:null, selected:null, correct:0, corrected:0, busy:false, variationId:'pianissimo' },
};

/* ============================== HELPERS ============================== */
function currentOpening(){ return OPENINGS[state.opening]; }
function currentVariation(id){
  const o = currentOpening();
  return o.variations.find(v=>v.id===(id||state.variation));
}
function pieceGlyph(letter){
  const map={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'};
  return map[letter.toLowerCase()]||'';
}
function fenBoardMap(fen){
  const rows = fen.split(' ')[0].split('/');
  const map = {};
  for(let r=0;r<8;r++){
    let file=0;
    const rank = 8-r;
    for(const ch of rows[r]){
      if(/\d/.test(ch)){ file += parseInt(ch,10); }
      else{
        const fileChar = 'abcdefgh'[file];
        map[fileChar+rank] = ch;
        file++;
      }
    }
  }
  return map;
}
function squareList(orientation){
  const files='abcdefgh'.split('');
  const ranks=[8,7,6,5,4,3,2,1];
  const list=[];
  if(orientation==='w'){
    for(const r of ranks) for(const f of files) list.push(f+r);
  } else {
    for(const r of ranks.slice().reverse()) for(const f of files.slice().reverse()) list.push(f+r);
  }
  return list;
}

/* Generic board renderer.
   opts: { fen, orientation:'w'|'b', selected, legalTargets:Set, lastMove:{from,to}, interactive:bool, onSquareClick } */
function renderBoard(container, opts){
  container.innerHTML='';
  const boardMap = fenBoardMap(opts.fen);
  const squares = squareList(opts.orientation);
  squares.forEach((sq)=>{
    const file = sq[0], rank = sq[1];
    const fileIdx = 'abcdefgh'.indexOf(file);
    const light = (fileIdx + parseInt(rank,10)) % 2 === 1;
    const div = document.createElement('div');
    div.className = 'sq ' + (light?'light':'dark');
    div.dataset.square = sq;
    if(opts.selected===sq) div.classList.add('selected');
    if(opts.lastMove && (opts.lastMove.from===sq || opts.lastMove.to===sq)) div.classList.add('lastmove');
    if(opts.legalTargets && opts.legalTargets.has(sq)){
      div.classList.add('legal');
      if(boardMap[sq]) div.classList.add('capture');
    }
    if(opts.orientation==='w'){
      if(rank==='1'){ const c=document.createElement('span'); c.className='coord file'; c.textContent=file; div.appendChild(c); }
      if(file==='a'){ const c=document.createElement('span'); c.className='coord rank'; c.textContent=rank; div.appendChild(c); }
    } else {
      if(rank==='8'){ const c=document.createElement('span'); c.className='coord file'; c.textContent=file; div.appendChild(c); }
      if(file==='h'){ const c=document.createElement('span'); c.className='coord rank'; c.textContent=rank; div.appendChild(c); }
    }
    const piece = boardMap[sq];
    if(piece){
      const span=document.createElement('span');
      const isWhite = piece===piece.toUpperCase();
      span.className='piece '+(isWhite?'pc-w':'pc-b');
      span.textContent = pieceGlyph(piece);
      div.appendChild(span);
    }
    if(opts.interactive){
      div.addEventListener('click', ()=>opts.onSquareClick(sq));
    }
    container.appendChild(div);
  });
}

function flashSquares(container, squares, cls){
  squares.forEach(sq=>{
    const el = container.querySelector(`.sq[data-square="${sq}"]`);
    if(el){
      el.classList.add(cls);
      setTimeout(()=>el.classList.remove(cls), 600);
    }
  });
}

/* ============================== TABS ============================== */
document.querySelectorAll('.tabbtn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.tabbtn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    state.activeTab = btn.dataset.tab;
    document.getElementById('tab-learn').classList.toggle('hidden', state.activeTab!=='learn');
    document.getElementById('tab-drill').classList.toggle('hidden', state.activeTab!=='drill');
    document.getElementById('tab-review').classList.toggle('hidden', state.activeTab!=='review');
    document.getElementById('selectorBlock').classList.toggle('hidden', state.activeTab==='review');
    if(state.activeTab==='learn') renderLearn();
    if(state.activeTab==='drill') renderDrillBoard();
  });
});

/* ============================== SELECTORS ============================== */
function buildSelectors(){
  const openingEl = document.getElementById('openingSelector');
  openingEl.innerHTML='';
  Object.values(OPENINGS).forEach(o=>{
    const card = document.createElement('div');
    card.className='opening-card'+(o.id===state.opening?' active':'');
    card.innerHTML = `<div class="side-tag">${o.sideLabel}</div><h3>${o.name}</h3><p>${o.tagline}</p>`;
    card.addEventListener('click', ()=>{
      state.opening = o.id;
      state.variation = o.variations[0].id;
      buildSelectors();
      resetLearn(); resetDrill();
    });
    openingEl.appendChild(card);
  });

  const varEl = document.getElementById('variationSelector');
  varEl.innerHTML='';
  currentOpening().variations.forEach(v=>{
    const chip = document.createElement('div');
    chip.className='varchip'+(v.id===state.variation?' active':'');
    chip.textContent = v.name;
    chip.title = v.desc;
    chip.addEventListener('click', ()=>{
      state.variation = v.id;
      buildSelectors();
      resetLearn(); resetDrill();
    });
    varEl.appendChild(chip);
  });
}

/* ============================== LEARN MODE ============================== */
function resetLearn(){
  state.learn.ply = 0;
  state.learn.game = new Chess();
  renderLearn();
}
function renderLearn(){
  const v = currentVariation();
  const o = currentOpening();
  const game = new Chess();
  for(let i=0;i<state.learn.ply;i++) game.move(v.moves[i].san);
  const lastMove = state.learn.ply>0 ? lastMoveOf(game) : null;

  renderBoard(document.getElementById('learnBoard'), {
    fen: game.fen(), orientation: o.side, interactive:false, lastMove
  });

  const ledger = document.getElementById('learnLedger');
  ledger.innerHTML='';
  for(let i=0;i<v.moves.length;i+=2){
    const num = document.createElement('div'); num.className='lnum'; num.textContent=(i/2+1)+'.';
    ledger.appendChild(num);
    [i, i+1].forEach(idx=>{
      const cell = document.createElement('div');
      if(idx < v.moves.length){
        cell.className='lmove'+(idx===state.learn.ply-1?' current':(idx<state.learn.ply-1?' done':''));
        cell.textContent = v.moves[idx].san;
        cell.addEventListener('click', ()=>{ state.learn.ply = idx+1; renderLearn(); });
      } else { cell.className='lmove'; }
      ledger.appendChild(cell);
    });
  }

  const noteEl = document.getElementById('learnNote');
  if(state.learn.ply===0){
    noteEl.innerHTML = `<div class="mv">${v.name}</div><p>${v.desc} Tap <b>Next</b> to step through the theory, one move at a time.</p>`;
  } else {
    const m = v.moves[state.learn.ply-1];
    const moveNo = Math.floor((state.learn.ply-1)/2)+1;
    const side = (state.learn.ply-1)%2===0 ? 'White' : 'Black';
    noteEl.innerHTML = `<div class="mv">${moveNo}${side==='White'?'.':'...'} ${m.san}</div><p>${m.note}</p>`;
  }

  document.getElementById('learnPrev').disabled = state.learn.ply===0;
  document.getElementById('learnNext').disabled = state.learn.ply>=v.moves.length;
  document.getElementById('learnNext').textContent = state.learn.ply>=v.moves.length ? 'Line complete' : 'Next ▶';
}
function lastMoveOf(game){
  const h = game.history({verbose:true});
  if(!h.length) return null;
  const m = h[h.length-1];
  return {from:m.from, to:m.to};
}
document.getElementById('learnStart').addEventListener('click', ()=>{ state.learn.ply=0; renderLearn(); });
document.getElementById('learnPrev').addEventListener('click', ()=>{ if(state.learn.ply>0){ state.learn.ply--; renderLearn(); } });
document.getElementById('learnNext').addEventListener('click', ()=>{
  const v = currentVariation();
  if(state.learn.ply<v.moves.length){ state.learn.ply++; renderLearn(); }
});

/* ============================== DRILL MODE ============================== */
function resetDrill(){
  state.drill.variationId = state.variation;
  state.drill.ply = 0;
  state.drill.game = new Chess();
  state.drill.selected = null;
  state.drill.correct = 0;
  state.drill.corrected = 0;
  state.drill.busy = false;
  document.getElementById('drillFeedback').innerHTML = '';
  renderDrillBoard();
  updateDrillStats();
  maybeAutoOpponentMove();
}
function drillVariation(){ return currentVariation(state.drill.variationId); }
function userColor(){ return currentOpening().side; }

function renderDrillBoard(){
  const v = drillVariation();
  const o = currentOpening();
  const game = state.drill.game;
  const lastMove = state.drill.ply>0 ? lastMoveOf(game) : null;
  let legalTargets = new Set();
  if(state.drill.selected){
    game.moves({square:state.drill.selected, verbose:true}).forEach(m=>legalTargets.add(m.to));
  }
  renderBoard(document.getElementById('drillBoard'), {
    fen: game.fen(), orientation: o.side, interactive:true,
    selected: state.drill.selected, legalTargets, lastMove,
    onSquareClick: onDrillSquareClick
  });

  const ledger = document.getElementById('drillLedger');
  ledger.innerHTML='';
  for(let i=0;i<v.moves.length;i+=2){
    const num = document.createElement('div'); num.className='lnum'; num.textContent=(i/2+1)+'.';
    ledger.appendChild(num);
    [i, i+1].forEach(idx=>{
      const cell = document.createElement('div');
      if(idx < v.moves.length){
        cell.className='lmove'+(idx===state.drill.ply-1?' current':(idx<state.drill.ply-1?' done':''));
        cell.textContent = idx<state.drill.ply ? v.moves[idx].san : '·····';
      } else { cell.className='lmove'; }
      ledger.appendChild(cell);
    });
  }
  updateDrillStats();
}
function updateDrillStats(){
  document.getElementById('statCorrect').textContent = state.drill.correct;
  document.getElementById('statMiss').textContent = state.drill.corrected;
  const v = drillVariation();
  if(state.drill.ply>=v.moves.length){
    document.getElementById('statTurn').textContent = 'Done';
  } else {
    const turnColor = state.drill.ply%2===0 ? 'w' : 'b';
    document.getElementById('statTurn').textContent = (turnColor===userColor()) ? 'You' : 'Opponent';
  }
}
function onDrillSquareClick(sq){
  const v = drillVariation();
  if(state.drill.busy || state.drill.ply>=v.moves.length) return;
  const turnColor = state.drill.ply%2===0 ? 'w' : 'b';
  if(turnColor !== userColor()) return;

  const game = state.drill.game;
  const boardMap = fenBoardMap(game.fen());
  const piece = boardMap[sq];

  if(state.drill.selected===null){
    if(piece && ((piece===piece.toUpperCase())===(userColor()==='w'))){
      state.drill.selected = sq;
      renderDrillBoard();
    }
    return;
  }
  if(state.drill.selected===sq){
    state.drill.selected=null; renderDrillBoard(); return;
  }
  if(piece && ((piece===piece.toUpperCase())===(userColor()==='w'))){
    state.drill.selected = sq;
    renderDrillBoard();
    return;
  }
  const from = state.drill.selected;
  const moveObj = game.move({from, to:sq, promotion:'q'});
  state.drill.selected = null;
  if(!moveObj){
    renderDrillBoard();
    return;
  }
  const expected = v.moves[state.drill.ply].san;
  if(moveObj.san === expected){
    state.drill.correct++;
    state.drill.ply++;
    document.getElementById('drillFeedback').innerHTML = '';
    renderDrillBoard();
    flashSquares(document.getElementById('drillBoard'), [moveObj.from, moveObj.to], 'flash-good');
    if(state.drill.ply>=v.moves.length){
      showDrillComplete();
    } else {
      maybeAutoOpponentMove();
    }
  } else {
    game.undo();
    flashSquares(document.getElementById('drillBoard'), [moveObj.from, moveObj.to], 'flash-bad');
    state.drill.corrected++;
    const m = v.moves[state.drill.ply];
    document.getElementById('drillFeedback').innerHTML =
      `<div class="hint-card"><b>Not quite.</b> The book move here is <b>${m.san}</b>.<div class="expl">${m.note}</div></div>`;
    renderDrillBoard();
  }
}
function maybeAutoOpponentMove(){
  const v = drillVariation();
  if(state.drill.ply>=v.moves.length) return;
  const turnColor = state.drill.ply%2===0 ? 'w' : 'b';
  if(turnColor===userColor()) return;
  state.drill.busy = true;
  setTimeout(()=>{
    const game = state.drill.game;
    const mv = game.move(v.moves[state.drill.ply].san);
    state.drill.ply++;
    state.drill.busy = false;
    renderDrillBoard();
    if(mv) flashSquares(document.getElementById('drillBoard'), [mv.from, mv.to], 'flash-good');
    if(state.drill.ply>=v.moves.length) showDrillComplete();
  }, 550);
}
function showDrillComplete(){
  document.getElementById('drillFeedback').innerHTML =
    `<div class="complete-banner"><b>Line complete!</b> ${state.drill.correct} correct on the first try, ${state.drill.corrected} needed a second look. Restart or try another variation.</div>`;
}
document.getElementById('drillRestart').addEventListener('click', resetDrill);
document.getElementById('drillRandom').addEventListener('click', ()=>{
  const vars = currentOpening().variations;
  const pick = vars[Math.floor(Math.random()*vars.length)];
  state.drill.variationId = pick.id;
  state.drill.ply = 0;
  state.drill.game = new Chess();
  state.drill.selected = null;
  state.drill.correct = 0;
  state.drill.corrected = 0;
  document.getElementById('drillFeedback').innerHTML = `<div class="note-card"><p>Random line loaded. Play your side's moves — you'll find out which variation it is as the opponent responds.</p></div>`;
  renderDrillBoard();
  maybeAutoOpponentMove();
});
document.getElementById('drillReveal').addEventListener('click', ()=>{
  const v = drillVariation();
  if(state.drill.ply>=v.moves.length) return;
  const turnColor = state.drill.ply%2===0 ? 'w' : 'b';
  if(turnColor!==userColor()) return;
  const game = state.drill.game;
  const mv = game.move(v.moves[state.drill.ply].san);
  state.drill.ply++;
  state.drill.corrected++;
  renderDrillBoard();
  if(mv) flashSquares(document.getElementById('drillBoard'), [mv.from, mv.to], 'flash-good');
  if(state.drill.ply>=v.moves.length) showDrillComplete();
  else maybeAutoOpponentMove();
});

/* ============================== GAME REVIEW ============================== */
let sfWorker = null;
let sfReady = null;
function initStockfish(){
  if(sfWorker) return sfReady;
  sfWorker = new Worker('https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js');
  sfReady = new Promise((resolve)=>{
    let uciOk=false;
    sfWorker.onmessage = (e)=>{
      const line = e.data;
      if(line==='uciok'){ uciOk=true; sfWorker.postMessage('isready'); }
      else if(line==='readyok' && uciOk){ sfWorker.onmessage=null; resolve(); }
    };
    sfWorker.postMessage('uci');
  });
  return sfReady;
}
let sfQueue = Promise.resolve();
function evalFEN(fen, movetimeMs){
  sfQueue = sfQueue.then(()=>runEval(fen, movetimeMs));
  return sfQueue;
}
function runEval(fen, movetimeMs){
  return new Promise((resolve)=>{
    let lastCp = null, lastMate = null, bestMove = null;
    sfWorker.onmessage = (e)=>{
      const line = e.data;
      if(typeof line !== 'string') return;
      if(line.startsWith('info')){
        const cpMatch = line.match(/score cp (-?\d+)/);
        const mateMatch = line.match(/score mate (-?\d+)/);
        if(cpMatch) { lastCp = parseInt(cpMatch[1],10); lastMate=null; }
        if(mateMatch) { lastMate = parseInt(mateMatch[1],10); lastCp=null; }
      } else if(line.startsWith('bestmove')){
        bestMove = line.split(' ')[1];
        sfWorker.onmessage = null;
        resolve({cp:lastCp, mate:lastMate, bestMove});
      }
    };
    sfWorker.postMessage('position fen '+fen);
    sfWorker.postMessage('go movetime '+movetimeMs);
  });
}
function whitePerspectiveCp(evalResult, sideToMove){
  let cp;
  if(evalResult.mate!==null){
    cp = evalResult.mate>0 ? 3000 : -3000;
  } else {
    cp = evalResult.cp || 0;
  }
  return sideToMove==='w' ? cp : -cp;
}

document.getElementById('reviewLoad').addEventListener('click', loadChessComGames);

async function loadChessComGames(){
  const username = document.getElementById('reviewUsername').value.trim();
  const statusEl = document.getElementById('reviewStatus');
  const resultsEl = document.getElementById('reviewResults');
  resultsEl.innerHTML = '';
  if(!username){
    statusEl.textContent = 'Enter a Chess.com username first.';
    statusEl.className='review-status err';
    return;
  }
  statusEl.className='review-status';
  statusEl.textContent = 'Looking up '+username+'…';

  let archives;
  try{
    const archRes = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/archives`);
    if(!archRes.ok) throw new Error('not found');
    const archJson = await archRes.json();
    archives = archJson.archives;
    if(!archives || !archives.length) throw new Error('no games');
  } catch(err){
    statusEl.textContent = "Couldn't find recent games for that username. Double check the spelling, or Chess.com's API might be unreachable from here.";
    statusEl.className='review-status err';
    return;
  }

  let games = [];
  let i = archives.length-1;
  while(games.length<3 && i>=0 && i>archives.length-4){
    try{
      const res = await fetch(archives[i]);
      const json = await res.json();
      const chessGames = (json.games||[]).filter(g=>g.rules==='chess' && g.pgn);
      games = chessGames.concat(games);
    } catch(err){ /* skip month on error */ }
    i--;
  }
  games = games.slice(-3).reverse();

  if(!games.length){
    statusEl.textContent = 'No recent standard games found for that account.';
    statusEl.className='review-status err';
    return;
  }

  statusEl.textContent = `Found ${games.length} recent game(s). Loading the engine…`;
  try{
    await initStockfish();
  } catch(err){
    statusEl.textContent = "Couldn't load the analysis engine in this browser.";
    statusEl.className='review-status err';
    return;
  }

  statusEl.textContent = 'Analyzing games — this can take a minute…';

  for(let gi=0; gi<games.length; gi++){
    const card = document.createElement('div');
    card.className='game-card';
    card.innerHTML = `<div class="gh"><h4>Game ${gi+1}</h4><span>Loading…</span></div><div class="progressbar"><div id="prog${gi}"></div></div>`;
    resultsEl.appendChild(card);
    await analyzeGame(games[gi], username, card, gi);
  }
  statusEl.textContent = `Done — analyzed ${games.length} game(s).`;
}

async function analyzeGame(gameData, username, card, gi){
  const parsed = new Chess();
  parsed.load_pgn(gameData.pgn, {sloppy:true});
  const header = parsed.header();
  const sanList = parsed.history();
  const whiteName = (header.White||'White');
  const blackName = (header.Black||'Black');
  const userIsWhite = whiteName.toLowerCase()===username.toLowerCase();
  const userColorLabel = userIsWhite ? 'w' : 'b';
  const opponent = userIsWhite ? blackName : whiteName;
  const result = header.Result || '?';

  card.querySelector('.gh span').textContent = `vs ${opponent} · you played ${userIsWhite?'White':'Black'} · ${result}`;

  const maxPlies = Math.min(sanList.length, 60);
  const replay = new Chess();
  const evals = [];
  const moveRecords = [];

  let beforeEval = whitePerspectiveCp(await evalFEN(replay.fen(), 300), replay.turn());
  evals.push(beforeEval);

  const progEl = document.getElementById('prog'+gi);

  for(let idx=0; idx<maxPlies; idx++){
    const mover = replay.turn();
    const beforeFen = replay.fen();
    const moveObj = replay.move(sanList[idx]);
    if(!moveObj) break;
    const afterFen = replay.fen();
    const afterRes = await evalFEN(afterFen, 300);
    const afterEval = whitePerspectiveCp(afterRes, replay.turn());
    evals.push(afterEval);

    if(mover===userColorLabel){
      const cpLoss = mover==='w' ? (beforeEval - afterEval) : (afterEval - beforeEval);
      moveRecords.push({
        ply: idx+1,
        moveNo: Math.floor(idx/2)+1,
        color: mover,
        san: moveObj.san,
        cpLoss: cpLoss,
        beforeFen: beforeFen
      });
    }
    beforeEval = afterEval;
    if(progEl) progEl.style.width = Math.round(((idx+1)/maxPlies)*100)+'%';
  }

  moveRecords.forEach(m=>{
    if(m.cpLoss>=300) m.severity='blunder';
    else if(m.cpLoss>=100) m.severity='mistake';
    else if(m.cpLoss>=50) m.severity='inaccuracy';
    else m.severity=null;
  });
  const flagged = moveRecords.filter(m=>m.severity).sort((a,b)=>b.cpLoss-a.cpLoss).slice(0,5);

  for(const m of flagged){
    try{
      const res = await evalFEN(m.beforeFen, 300);
      if(res.bestMove && res.bestMove.length>=4){
        const scratch = new Chess(m.beforeFen);
        const uci = res.bestMove;
        const mv = scratch.move({from:uci.slice(0,2), to:uci.slice(2,4), promotion:uci[4]||'q'});
        m.suggestion = mv ? mv.san : null;
      }
    } catch(err){ /* ignore */ }
  }

  const svgNS = 'http://www.w3.org/2000/svg';
  const w = 600, h = 56;
  const capped = evals.map(v=>Math.max(-800,Math.min(800,v)));
  const pts = capped.map((v,i)=>{
    const x = (i/(capped.length-1||1))*w;
    const y = h/2 - (v/800)*(h/2-4);
    return x+','+y;
  }).join(' ');
  const svg = document.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('class','sparkline');
  svg.setAttribute('preserveAspectRatio','none');
  const mid = document.createElementNS(svgNS,'line');
  mid.setAttribute('x1',0); mid.setAttribute('x2',w); mid.setAttribute('y1',h/2); mid.setAttribute('y2',h/2);
  mid.setAttribute('stroke','rgba(245,244,242,0.15)'); mid.setAttribute('stroke-width','1');
  svg.appendChild(mid);
  const poly = document.createElementNS(svgNS,'polyline');
  poly.setAttribute('points', pts);
  poly.setAttribute('fill','none');
  poly.setAttribute('stroke', '#81b64c');
  poly.setAttribute('stroke-width','2');
  svg.appendChild(poly);
  card.appendChild(svg);

  const body = document.createElement('div');
  if(!flagged.length){
    body.innerHTML = `<div class="clean-row">No moves crossed the inaccuracy threshold (50cp) in the first ${maxPlies} plies — clean game.</div>`;
  } else {
    flagged.forEach(m=>{
      const row = document.createElement('div');
      row.className='mistake-row';
      const sideTxt = m.color==='w' ? '.' : '...';
      row.innerHTML = `<div class="sev-chip ${m.severity}">${m.severity}</div>
        <div class="mistake-body"><b>${m.moveNo}${sideTxt} ${m.san}</b> — lost about ${m.cpLoss} centipawns.
        ${m.suggestion ? `<span class="sug">Engine preferred ${m.suggestion} instead.</span>`:''}</div>`;
      body.appendChild(row);
    });
  }
  card.appendChild(body);
  const progWrap = card.querySelector('.progressbar');
  if(progWrap) progWrap.remove();
}

/* ============================== INIT ============================== */
buildSelectors();
resetLearn();
resetDrill();
