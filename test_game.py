import os, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
root=os.path.dirname(os.path.abspath(__file__))
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':960,'height':627})
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(f'http://127.0.0.1:{server.server_port}/Hiiumaa.html')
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
 assert not errors,errors
 print('OK',result)
