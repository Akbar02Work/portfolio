import sys,subprocess as sp
from imageio_ffmpeg import get_ffmpeg_exe
ff=get_ffmpeg_exe()
if sys.argv[1]=='video':
    raw=sp.Popen(['./render','1920','60','10','range','0','1008'],stdout=sp.PIPE)
    encode=sp.run([ff,'-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1920x1080','-r','60','-i','pipe:0','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','fast','-crf','16','-threads','6','cache/picture.mp4'],stdin=raw.stdout)
    raw.stdout.close()
    if raw.wait() or encode.returncode:raise SystemExit(1)
else:
    sp.run([ff,'-v','error','-y','-i','cache/picture.mp4','-i','cache/score.wav','-c:v','copy','-af','volume=-1.85dB','-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=Akbar Azizov • FLIP','-metadata','comment=akbar02work.com','Akbar-Flip-v4-Master.mp4'],check=True)

    sp.run([ff,'-v','error','-y','-i','Akbar-Flip-v4-Master.mp4','-c:v','libx264','-preset','medium','-threads','6','-crf','21','-maxrate','14M','-bufsize','20M','-c:a','copy','-movflags','+faststart','Akbar-Flip-v4.mp4'],check=True)
