"""Simulate the complete post-dynamo campaign with a virtual clock and player inputs."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_arcade import OBSERVE, PLAY

# Reuse the arcade player's steering loop, mapping the pointer into the dialog.
steering = PLAY[PLAY.index("  let ms = 0"):PLAY.index("  const released")].replace(
    "!victories", "activeRound"
)
simulation = r"""
() => {
  const assert = (ok,msg) => {if(!ok) throw Error(msg+' at '+JSON.stringify(progress()))}
  assert(renderer,'3D required for route test')
  let now=0,timers=[],nextFrame,seq=0
  window.requestAnimationFrame = f => {nextFrame=f;return 1}
  window.cancelAnimationFrame = () => {nextFrame=null}
  window.setTimeout=(f,delay)=>{timers.push({f,at:now+delay,id:++seq});return seq}
  window.clearTimeout=id=>{timers=timers.filter(t=>t.id!==id)}
  const stats={},travel=[]
  function tick(){
    timers.sort((a,b)=>a.at-b.at)
    const t=timers.shift()
    assert(t,'timer missing')
    now=t.at;t.f()
  }
  function solve(kind,round) {
    const field=book.querySelector('#playfield')
    let moves=0
    const buttons=[...field.querySelectorAll('button')]
    if(field.querySelector('canvas') && ['boat','fish','horse','photo'].includes(kind)){
      const canvas=field.querySelector('canvas'),rect=canvas.getBoundingClientRect()
      // Reduce the raster workload while retaining the actual inputs and simulation.
      canvas.width=380;canvas.height=180;canvas.getContext("2d").scale(.5,.5)
      const pointer=(type,x,y)=>canvas.dispatchEvent(new PointerEvent(type,{
        clientX:rect.x+x*rect.width/760, clientY:rect.y+y*rect.height/360
      }))
      STEERING
      now+=ms
    }else if(kind==='cafe'){
      while(activeRound && moves++<160){
        const bill=field.querySelector('.receipt').textContent.split('　')[0].split('× ')[1]
        buttons.find(b=>b.textContent===bill).click()
      }
    }else if(kind==='signal'){
      while(activeRound && moves++<12){
        const seen=[]
        while(buttons[4].disabled){
          tick()
          const lit=buttons.find(b=>b.classList.contains('lit'))
          if(lit)seen.push(lit)
        }
        seen.forEach(b=>b.click())
      }
    }else if(kind==='pairs'){
      const known=new Map()
      while(activeRound&&moves++<80){
        const pending=buttons.filter(b=>!b.disabled)
        const pair=pending.find(b=>known.has(b)&&pending.some(a=>a!==b&&known.get(a)===known.get(b)))
        const first=pair||pending.find(b=>!known.has(b))
        first.click();known.set(first,first.textContent)
        const second=pending.find(b=>b!==first&&known.get(b)===first.textContent)
          ||pending.find(b=>!known.has(b))||pending.find(b=>b!==first)
        second.click();known.set(second,second.textContent)
        if(timers.length)tick()
      }
    }else{
      const hint=field.querySelectorAll('.tools button')[kind==='knit'?1:0]
      while(activeRound&&moves++<150)hint.click()
    }
    assert(!activeRound,'unsolved '+kind)
    return moves
  }
  s.stage=5;s.power=100;s.x=754;s.y=258
  for(let n=0;n<60;n++){
    if(n%6===0) console.log("Chapter",n/6+1)
    const goal=target()
    let frames=0
    if(nearest()!==goal){
      go(...places[goal])
      while(route.length && ++frames<12000)update(.02) // A bicycle crosses the island in about four minutes.
    }
    travel.push(frames*.02)
    assert(nearest()===goal,'route failed to '+goal+' from '+s.x+','+s.y)
    act()
    for(let r=0;r<4;r++){
      const kind=roundKind(mission(),r)
      book.querySelector('footer .primary').click()
      assert(activeRound,'round missing')
      const start=now,moves=solve(kind,r)
      const entry=stats[kind]??={rounds:0,seconds:0,actions:0}
      entry.rounds++;entry.seconds+=(now-start)/1000;entry.actions+=moves
      assert(progress().task*4+progress().round===n*4+r+1,'progress')
    }
    if(n===59)assert(book.textContent.includes('NÄITUS ON AVATUD'),'ending')
    leaveBook()
  }
  return {stats,travel:travel.reduce((a,b)=>a+b),trips:travel.filter(Boolean).length}
}
""".replace("STEERING", steering)

if __name__ == "__main__":
    html = (Path(__file__).resolve().parents[1] / "Hiiumaa.html").read_text(encoding="utf-8")
    marker = "function tick(stamp)"
    assert html.count(marker) == 1
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
                                    args=["--enable-unsafe-swiftshader"])
        page = browser.new_page()
        # These scenarios test gameplay, not the startup film.
        page.add_init_script("localStorage.hiiuSettings = JSON.stringify({...JSON.parse(localStorage.hiiuSettings || '{}'), opening:false, menu:false})")
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("console", lambda m: print(m.text, flush=True) if m.text.startswith("Chapter") else None)
        page.route("http://localhost/game", lambda r: r.fulfill(
            content_type="text/html; charset=utf-8", body=html.replace(marker, OBSERVE + marker)))
        page.goto("http://localhost/game#classic", timeout=120000)
        result = page.evaluate(simulation)
        print(result)
        assert sum(v["rounds"] for v in result["stats"].values()) == 240
        assert page.evaluate("validateAlbum({version:1,game:s}).journal.task===60")
        page.reload(timeout=120000)
        assert page.evaluate("progress().task===60 && !mission() && s.stage===5")
        assert not errors, errors
        browser.close()
