import sys, time
sys.argv=['x','exerciser.apk']; sys.path.insert(0,'scripts')
t=time.time()
import check_on_emulator as c
print('RESULT full check ok', round(time.time()-t))
for i in range(15):
    t=time.time(); c.reopen(); print('RESULT open',i,round(time.time()-t,1),flush=True)
