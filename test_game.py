from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':960,'height':627})
 p.on('pageerror',lambda e: print(e))
 p.goto('http://127.0.0.1:8123/Hiiumaa.html')
 p.wait_for_timeout(300)
 result=p.evaluate('''()=>{
 const visit=i=>{
 go(...places[i]);let n=0
 while(route.length&&n++<1000)update(.03)
 if(nearest()!==i||n>=1000) throw Error("failed "+i+" "+s.x+" "+s.y)
 act()
 }
 for(let i of [0,1,2,4,8,5,9,3])visit(i)
 if(!s.ride)throw Error('horse')
 visit(6);visit(7);visit(0)
 return s
 }''')
 p.reload()
 assert p.evaluate('s.stage===5&&s.seen.length===10')
 print('OK',result)
