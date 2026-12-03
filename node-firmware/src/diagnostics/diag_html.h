#ifndef DIAG_HTML_H
#define DIAG_HTML_H

#if FEATURE_HW_DIAGNOSTICS

#include <Arduino.h>

static const char HW_DIAG_HTML[] PROGMEM = R"rawliteral(<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DEV Hardware Diagnostics - PCF8574 Monitor</title>
<style>
  :root{--bg:#0b111a;--card:#131c29;--bdr:#223044;--txt:#e2e8f0;--mut:#94a3b8;--ok:#10b981;--warn:#f59e0b;--bad:#ef4444;--acc:#3b82f6;}
  *{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;}
  body{margin:0;background:var(--bg);color:var(--txt);padding:14px;font-size:14px;}
  .wrap{max-width:1180px;margin:0 auto;}
  .top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;}
  .badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;}
  .b-dev{background:#7c3aed33;color:#c4b5fd;border:1px solid #7c3aed;}
  .b-ok{background:#10b98122;color:#34d399;border:1px solid #10b981;}
  .b-warn{background:#f59e0b22;color:#fbbf24;border:1px solid #f59e0b;}
  .b-bad{background:#ef444422;color:#f87171;border:1px solid #ef4444;}
  .banner{padding:12px 16px;border-radius:10px;margin-bottom:14px;font-weight:700;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px;margin-bottom:12px;}
  .card{background:var(--card);border:1px solid var(--bdr);border-radius:10px;padding:14px;}
  .card h3{margin:0 0 10px 0;font-size:14px;color:#93c5fd;text-transform:uppercase;letter-spacing:.4px;}
  .kv{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #1c2838;gap:8px;}
  .kv:last-child{border-bottom:none;}
  .k{color:var(--mut);}.v{font-weight:600;font-family:Consolas,monospace;text-align:right;}
  .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
  button,select,input{background:#0f1722;color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:7px 11px;font-size:13px;}
  button{cursor:pointer;font-weight:600;}
  button:hover{border-color:var(--acc);}
  .btn-p{background:var(--acc);border-color:var(--acc);color:#fff;}
  .btn-ok{background:#059669;border-color:#059669;color:#fff;}
  .btn-bad{background:#b91c1c;border-color:#b91c1c;color:#fff;}
  table{width:100%;border-collapse:collapse;font-size:13px;}
  th,td{padding:7px 8px;border-bottom:1px solid #1c2838;text-align:left;}
  th{color:var(--mut);font-weight:600;}
  .mono{font-family:Consolas,monospace;}
  .logs{max-height:280px;overflow-y:auto;background:#080d14;border:1px solid var(--bdr);border-radius:8px;padding:8px;font-family:Consolas,monospace;font-size:12px;}
  .log-line{padding:3px 4px;border-bottom:1px solid #131c29;}
  .sev-FAULT{color:#f87171;}.sev-WARN{color:#fbbf24;}.sev-INFO{color:#cbd5e1;}
  .note{color:var(--mut);font-size:12px;line-height:1.4;}
  a{color:#60a5fa;text-decoration:none;}
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div>
      <span class="badge b-dev">DEV DIAGNOSTIC MODE</span>
      <strong style="font-size:18px;margin-left:8px;">ESP8266 + PCF8574 Hardware Fault Monitor</strong>
    </div>
    <div class="row">
      <a href="/">← Main Dashboard</a>
      <button onclick="setRail('3v3')" id="btn3v3">Tag: 3.3V Test</button>
      <button onclick="setRail('5v')" id="btn5v">Tag: 5V Test</button>
      <button class="btn-p" onclick="resyncPcf()">Re-Sync PCF8574</button>
      <button class="btn-bad" onclick="resetStats()">Clear Counters/Logs</button>
    </div>
  </div>

  <div id="banner" class="banner b-ok">
    <span id="bannerTxt">Initializing live monitor...</span>
    <span id="pollMeta" class="mono" style="font-size:12px;"></span>
  </div>

  <div class="grid">
    <div class="card">
      <h3>1. ESP8266 Operating Status</h3>
      <div class="kv"><span class="k">IP / RSSI</span><span class="v" id="espIp">-</span></div>
      <div class="kv"><span class="k">Uptime / Boot#</span><span class="v" id="espUp">-</span></div>
      <div class="kv"><span class="k">Reset Reason</span><span class="v" id="espRst">-</span></div>
      <div class="kv"><span class="k">Free Heap</span><span class="v" id="espHeap">-</span></div>
      <div class="kv"><span class="k">Node Time</span><span class="v" id="espTime">-</span></div>
    </div>

    <div class="card">
      <h3>2. PCF8574 & I²C Bus Health</h3>
      <div class="kv"><span class="k">Address / Pins</span><span class="v" id="pcfAddr">-</span></div>
      <div class="kv"><span class="k">I²C ACK Status</span><span class="v" id="pcfAck">-</span></div>
      <div class="kv"><span class="k">Idle Bus Lines</span><span class="v" id="pcfLines">-</span></div>
      <div class="kv"><span class="k">Expected Output Byte</span><span class="v" id="pcfExp">-</span></div>
      <div class="kv"><span class="k">Actual Readback Byte</span><span class="v" id="pcfAct">-</span></div>
    </div>

    <div class="card">
      <h3>3. A0 Supply Voltage Monitor</h3>
      <div class="kv"><span class="k">Raw ADC (0-1023)</span><span class="v" id="adcRaw">-</span></div>
      <div class="kv"><span class="k">Pin / Scaled Voltage</span><span class="v" id="adcVolt">-</span></div>
      <div class="row" style="margin-top:8px;">
        <label class="note">Scale: <input id="adcScale" type="number" step="0.01" value="1.00" style="width:72px;"></label>
        <label class="note">Dip &lt;V: <input id="adcThresh" type="number" step="0.1" value="0.0" style="width:68px;"></label>
        <label class="note"><input id="autoResync" type="checkbox"> Auto-ReSync</label>
        <button onclick="saveCfg()">Apply</button>
      </div>
      <p class="note" style="margin:8px 0 0 0;">Requires external resistor divider wired to A0 to measure 3.3V/5V rails; otherwise A0 floats.</p>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <h3>4. Real-Time P0–P3 (IN1–IN4) Expected vs Readback</h3>
      <table>
        <thead><tr><th>Pin</th><th>Exp Level</th><th>Act Readback</th><th>Relay State</th><th>Control</th></tr></thead>
        <tbody id="pinRows"></tbody>
      </table>
      <p class="note" style="margin:8px 0 0 0;">If PCF8574 resets internally (POR) when GND is touched, Actual Readback jumps to HIGH (0xFF = OFF) while Expected stays LOW (ON).</p>
    </div>

    <div class="card">
      <h3>5. 3.3V vs 5V Test Comparison</h3>
      <table>
        <thead><tr><th>Metric</th><th>3.3V Session</th><th>5V Session</th></tr></thead>
        <tbody id="cmpRows"></tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h3>6. Timestamped Fault & State Change Log (Newest First)</h3>
    <div id="logs" class="logs">Waiting for events...</div>
  </div>
</div>

<script>
let busy=false, lastAuthPrompt=0;
function bin8(v){return '0b'+v.toString(2).padStart(8,'0');}

async function postApi(url){
  let r = await fetch(url,{method:'POST'});
  if(r.status===401 && Date.now()-lastAuthPrompt>3000){
    lastAuthPrompt=Date.now();
    const pw = prompt('Enter admin password (default: admin) to run control action:','admin');
    if(pw!==null){
      await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:pw})});
      r = await fetch(url,{method:'POST'});
    }
  }
  return r.json();
}
function setRail(m){postApi('/api/diag/mode?rail='+m).then(poll);}
function resyncPcf(){postApi('/api/diag/resync').then(poll);}
function resetStats(){if(confirm('Clear 3.3V/5V counters and logs?'))postApi('/api/diag/reset').then(poll);}
function togglePin(bit){postApi('/api/diag/toggle?bit='+bit).then(poll);}
function saveCfg(){
  const s=document.getElementById('adcScale').value;
  const t=document.getElementById('adcThresh').value;
  const a=document.getElementById('autoResync').checked?1:0;
  postApi(`/api/diag/config?scale=${encodeURIComponent(s)}&thresh=${encodeURIComponent(t)}&autoResync=${a}`).then(poll);
}

async function poll(){
  if(busy)return; busy=true;
  const t0=performance.now();
  try{
    const r=await fetch('/api/diag',{cache:'no-store'});
    const d=await r.json();
    const dt=Math.round(performance.now()-t0);

    document.getElementById('btn3v3').className = d.activeRail==='3.3V' ? 'btn-ok' : '';
    document.getElementById('btn5v').className = d.activeRail==='5V' ? 'btn-ok' : '';
    document.getElementById('pollMeta').innerText = `Active Tag: ${d.activeRail} | Poll: 50ms HW / ${dt}ms HTTP`;

    const bn=document.getElementById('banner'), bt=document.getElementById('bannerTxt');
    if(!d.pcf.i2cOk){
      bn.className='banner b-bad';
      bt.innerText=`I²C COMMUNICATION ERROR (${d.pcf.lastWireErrDesc}) on ${d.pcf.addressHex}!`;
    }else if(d.pcf.porDetectedNow){
      bn.className='banner b-bad';
      bt.innerText=`PCF8574 POWER-ON RESET (0xFF) DETECTED! Expected ${d.pcf.expectedHex}, chip reset to 0xFF (All relays OFF)!`;
    }else if(d.pcf.inFaultState){
      bn.className='banner b-warn';
      bt.innerText=`PIN MISMATCH DETECTED! Expected ${d.pcf.expectedHex} vs Actual ${d.pcf.actualHex}`;
    }else{
      bn.className='banner b-ok';
      bt.innerText=`HEALTHY — PCF8574 @ ${d.pcf.addressHex} matches expected (${d.pcf.actualHex})`;
    }

    document.getElementById('espIp').innerText=`${d.esp.ip} (${d.esp.rssi} dBm)`;
    document.getElementById('espUp').innerText=`${d.esp.uptimeSec}s | Boot #${d.esp.bootCount}`;
    document.getElementById('espRst').innerText=d.esp.resetReason;
    document.getElementById('espHeap').innerText=`${d.esp.freeHeap} B`;
    document.getElementById('espTime').innerText=d.esp.formattedTime;

    document.getElementById('pcfAddr').innerText=`${d.pcf.addressHex} (SDA=${d.pcf.sdaPin}, SCL=${d.pcf.sclPin})`;
    document.getElementById('pcfAck').innerHTML=d.pcf.i2cOk?'<span class="badge b-ok">ONLINE (ACK)</span>':`<span class="badge b-bad">ERR ${d.pcf.lastWireErr} (${d.pcf.lastWireErrDesc})</span>`;
    document.getElementById('pcfLines').innerText=`SDA=${d.pcf.sdaIdleHigh?'HIGH':'LOW!'} SCL=${d.pcf.sclIdleHigh?'HIGH':'LOW!'}`;
    document.getElementById('pcfExp').innerText=`${d.pcf.expectedHex} (${bin8(d.pcf.expectedByte)})`;
    document.getElementById('pcfAct').innerText=`${d.pcf.actualHex} (${bin8(d.pcf.actualByte)})`;

    document.getElementById('adcRaw').innerText=d.adc.raw;
    document.getElementById('adcVolt').innerText=`Pin ${d.adc.pinVolt.toFixed(2)}V | Scaled ${d.adc.scaledVolt.toFixed(2)}V`;
    if(document.activeElement.id!=='adcScale') document.getElementById('adcScale').value=d.adc.scale.toFixed(2);
    if(document.activeElement.id!=='adcThresh') document.getElementById('adcThresh').value=d.adc.dipThreshold.toFixed(1);
    document.getElementById('autoResync').checked=!!d.autoResync;

    let pr='';
    for(let i=0;i<4;i++){
      const p=d.pins[i];
      const stBadge = p.mismatch ? `<span class="badge b-bad">MISMATCH</span>` : (p.actualRelayOn ? `<span class="badge b-ok">ON</span>` : `<span class="badge b-warn">OFF</span>`);
      pr+=`<tr>
        <td class="mono"><strong>${p.pinName}</strong>${p.name?' ('+p.name+')':''}</td>
        <td class="mono">${p.expectedPinHigh?'HIGH':'LOW'}</td>
        <td class="mono">${p.actualPinHigh?'HIGH':'LOW'}</td>
        <td>${stBadge}</td>
        <td><button onclick="togglePin(${p.bit})">${p.expectedRelayOn?'Turn OFF':'Turn ON'}</button></td>
      </tr>`;
    }
    document.getElementById('pinRows').innerHTML=pr;

    const a=d.comparison.rail3v3, b=d.comparison.rail5v;
    const rows=[
      ['Samples (50ms)',a.samples,b.samples],
      ['PCF8574 0xFF POR Resets',a.porResets,b.porResets],
      ['P0-P3 Pin Mismatches',a.pinMismatches,b.pinMismatches],
      ['I²C ACK/Bus Errors',a.i2cErrors,b.i2cErrors],
      ['SDA / SCL Stuck LOW',`${a.sdaStuckCount}/${a.sclStuckCount}`,`${b.sdaStuckCount}/${b.sclStuckCount}`],
      ['Native GPIO Glitches',a.gpioGlitches,b.gpioGlitches],
      ['A0 Voltage Dips',a.voltageDips,b.voltageDips],
      ['A0 Min / Max (V)',`${a.minVolt.toFixed(2)} / ${a.maxVolt.toFixed(2)}`,`${b.minVolt.toFixed(2)} / ${b.maxVolt.toFixed(2)}`],
    ];
    document.getElementById('cmpRows').innerHTML=rows.map(r=>`<tr><td>${r[0]}</td><td class="mono">${r[1]}</td><td class="mono">${r[2]}</td></tr>`).join('');

    document.getElementById('logs').innerHTML=d.events.length
      ? d.events.map(e=>`<div class="log-line sev-${e.severity}">[${e.time} | +${e.uptimeMs}ms] [${e.rail}] [${e.severity}] ${e.msg}</div>`).join('')
      : '<div class="note">No events recorded yet.</div>';
  }catch(e){
    document.getElementById('banner').className='banner b-bad';
    document.getElementById('bannerTxt').innerText='HTTP CONNECTION LOST / ESP8266 REBOOTING... ('+e.message+')';
  }finally{busy=false;}
}
poll();
setInterval(poll, 300);
</script>
</body>
</html>)rawliteral";

#endif // FEATURE_HW_DIAGNOSTICS
#endif // DIAG_HTML_H
