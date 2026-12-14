from PIL import Image,ImageDraw
import subprocess as sp,sys
times=sys.argv[1:] or '0 .8 1.65 2.5 3.9 5 6.6 7.93 8.95 10.3 11.6 12.35 13.42 14.66 15.93 16.9 17.94 19.2 20.48 21.63 22.39 23.62 24.7 25.1 26 27.1 28.1 29.7 31.7 34.2'.split()
w=832;h=w*9//16
out=sp.Popen(['./render',str(w),'60','1',*[str(float(t)*28/60) for t in times]],stdout=sp.PIPE)
sheet=Image.new('RGB',(3*448,((len(times)+2)//3)*272))
draw=ImageDraw.Draw(sheet)
for i,t in enumerate(times):
 frame=out.stdout.read(w*h*4)
 if not frame:sys.exit(1)
 im=Image.frombytes("RGBA",(w,h),frame)
 im.save('cache/p'+t+'.png')
 sheet.paste(im.resize((448,252)),(i%3*448,i//3*272))
 draw.text((i%3*448,i//3*272+252),t)
sheet.save('cache/story.png')
