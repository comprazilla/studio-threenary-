import sys
if len(sys.argv)<2: sys.argv.append("NaraCachos")
exec(open("test.py").read().split(' for k in')[0].replace("1300","960").replace("1050","660")+"""
 p.evaluate('()=>{test.view(3);document.querySelector("aside").hidden=true;document.querySelector("aside").style.display="none";document.querySelector("header").style.display="none"}')
 for i,(a,b) in enumerate([(0,0),(1.57,0),(-.7,0),(0,1.23),(3.14,0),(.59,-.52),(0,0)]):
  p.evaluate('([a,b,i])=>{test.group.rotation.set(b,a,0);test.group.position.set(0,1584*(1-Math.cos(b)),-1584*Math.sin(b));if(i==6)test.expression(1,0);test.draw()}',[a,b,i])
  p.screenshot(path=f'/tmp/{sys.argv[1]}{i}.png',clip={'x':170,'y':38,'width':620,'height':510})
""")
