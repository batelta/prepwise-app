"""End-to-end check of the local PrepWise server. Creates its own users and removes them.  Run: python api_test.py"""
import json,os,time,sys,uuid,datetime as d,urllib.request,urllib.error
sys.stdout.reconfigure(encoding='utf-8')
B='http://127.0.0.1:5062'; ok=bad=0
tok={}; cur=None   # the token of every user, and whose token is sent now
def by(x):
    global cur; cur=x
def call(m,p,b=None,raw=None,ct='application/json',t=60):
    data=raw if raw is not None else (json.dumps(b).encode() if b is not None else None)
    r=urllib.request.Request(B+p,data=data,method=m,headers={**({'Content-Type':ct} if data is not None else {}),**({'Authorization':'Bearer '+tok[cur]} if cur in tok else {})})
    try:
        with urllib.request.urlopen(r,timeout=t) as x: s,o=x.status,x.read()
    except urllib.error.HTTPError as e: s,o=e.code,e.read()
    try: return s,json.loads(o)
    except Exception: return s,o
def chk(n,c,info=''):
    global ok,bad
    if c: ok+=1; print('PASS',n)
    else: bad+=1; print('FAIL',n,str(info)[:300])
def form(name,content,mime):
    b='x'+uuid.uuid4().hex
    return (f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\nContent-Type: {mime}\r\n\r\n').encode()+content+f'\r\n--{b}--\r\n'.encode(),'multipart/form-data; boundary='+b
def fields(x):
    b='x'+uuid.uuid4().hex; o=''
    for k,v in x.items(): o+=f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{",".join(v) if isinstance(v,list) else v}\r\n'
    return (o+f'--{b}--\r\n').encode(),'multipart/form-data; boundary='+b
def signup(e):
    raw,ct=fields(base(Email=e,IsHr=False,MentoringType='',Gender='Male',Company=['string'])); return call('POST','/api/Users',raw=raw,ct=ct)
u=uuid.uuid4().hex[:8]; je,me=f'js{u}@prepwise.test',f'mt{u}@prepwise.test'
base=lambda **k:{**dict(FirstName='Test',LastName='User',Password='Abc12345',CareerField=['Software Development'],Roles=['Front-End Developer'],Company=['Wix'],Experience="I have some experience, but I'm still learning! (1-2 years)",Picture='string',Language=['English','Hebrew'],FacebookLink='',LinkedInLink='',IsMentor=False),**k}
def login(e,p='Abc12345'):
    s,r=call('POST','/api/Users/SearchUser',base(UserId=0,Email=e,Password=p))
    if s==200: tok[r['userID']]=r['token']
    return s,r
ids=[]
s,r=login('admin@gmail.com','Admin123'); AD=r['userID']; chk('admin login',r['isAdmin'],(s,'no token'))
try:
    s,r=signup(je); chk('sign up job seeker',s==200,(s,r))
    s,r=call('POST','/api/Mentors',base(Email=me,IsMentor=True,Experience="I have extensive experience and lead projects. (8+ years)",MentoringType='Journey ',IsHr=False,Gender='Female')); chk('sign up mentor',s==200,(s,r))
    s,j=login(je); chk('job seeker login',s==200 and j['email']==je,(s,j)); J=j['userID']; ids.append(J)
    s,m=login(me); chk('mentor login',s==200 and m['isMentor'],(s,m)); M=m['userID']; ids.append(M)
    s,r=login(je,'wrong'); chk('wrong password refused',s!=200 or not (isinstance(r,dict) and r.get('userID')),(s,r))
    s,r=signup(je); by(AD); s2,al=call('GET','/api/users/all'); chk('duplicate email refused',sum(x['email']==je for x in al)==1,(s,r))
    by(M); s,r=call('GET',f'/api/Users?userId={M}'); chk('no password in the answer','password' not in r and 'password' not in j,list(r)); chk('mentor details',r['roles']==['Front-End Developer'] and r['company']==['Wix'] and r['language']==['English','Hebrew'],r)
    prof={k:r[k] for k in ('firstName','lastName','email','experience','facebookLink','careerField','roles','language','picture','isMentor','company','gender','mentoringType')}; prof['linkedinLink']=''; prof['lastName']='Changed'
    s,x=call('PUT',f'/api/Users/{M}',prof); s2,r2=call('GET',f'/api/Users?userId={M}'); chk('edit profile',s==200 and r2['lastName']=='Changed' and r2['mentoringType']=='Journey',(s,x,r2))
    tr=dict(socialStyle='Introvert',guidanceStyle='Structured',communicationStyle='Calm',learningStyle='StepByStep',jobExperienceLevel='Beginner')
    by(J); s,r=call('POST','/api/Users/traits',{**tr,'userId':J}); by(M); s2,_=call('POST','/api/Users/traits',{**tr,'userId':M}); chk('save questionnaire',s==200==s2,(s,r))
    by(J); s,r=call('GET',f'/api/Users/{J}/Traits'); chk('read questionnaire',s==200,(s,r))
    s,r=call('GET','/api/Mentors/companies'); chk('companies list',s==200 and any(c['companyName']=='Wix' for c in r),(s,r))
    # applications
    app=dict(Title='QA Engineer',CompanyName='Acme',Location='',Url='',CompanySummary='',JobDescription='d',Notes='',JobType='FullTime',IsHybrid=False,IsRemote=True,ApplicationStatus='Applied',Contacts=[dict(ContactName='Al',ContactEmail='a@b.co',ContactPhone='0501234567',ContactNotes='')])
    s,r=call('POST',f'/api/JobSeekers/{J}/applications',app); chk('add application',s==200 and r.get('applicationID'),(s,r)); A=r['applicationID']
    s,a=call('GET',f'/api/JobSeekers/{J}/applications/{A}'); chk('read application + contact',a['title']=='QA Engineer' and len(a['contacts'])==1,(s,a))
    s,r=call('PUT',f'/api/JobSeekers/{J}/applications/{A}',{**a,'title':'QA Lead','contacts':[]}); s2,a2=call('GET',f'/api/JobSeekers/{J}/applications/{A}'); chk('update application keeps contact',s==200 and a2['title']=='QA Lead' and len(a2['contacts'])==1,(s,r,a2))
    s,c=call('POST',f'/api/JobSeekers/{J}/applications/{A}/contacts',dict(contactName='Bo',contactEmail='',contactPhone='',contactNotes='')); chk('add contact',s==200 and c.get('contactID'),(s,c)); C=c['contactID']
    s,r=call('PUT',f'/api/JobSeekers/{J}/applications/{A}/contacts/{C}',{**c,'contactName':'Bob'}); chk('update contact',s==200,(s,r))
    s,r=call('DELETE',f'/api/JobSeekers/deleteContact/{J}/applications/{A}/contacts/{C}'); s2,a2=call('GET',f'/api/JobSeekers/{J}/applications/{A}'); chk('delete contact',s==200 and len(a2['contacts'])==1,(s,r))
    s,r=call('PUT',f'/api/JobSeekers/updateStatus/{J}/{A}','Interviewed'); s2,a2=call('GET',f'/api/JobSeekers/{J}/applications/{A}'); chk('update status',s==200 and a2['applicationStatus']=='Interviewed',(s,r,a2['applicationStatus']))
    lst=lambda ar:[x['applicationID'] for x in call('GET',f'/api/JobSeekers/{J}/applications?showArchived={ar}')[1]]
    call('DELETE',f'/api/JobSeekers/deleteById/{J}/{A}'); chk('archive application',A not in lst('false') and A in lst('true'))
    call('PUT',f'/api/JobSeekers/unarchiveById/{J}/{A}'); chk('restore application',A in lst('false'))
    # files
    raw,ct=form('cv test.pdf',b'%PDF-1.4 test','application/pdf')
    s,r=call('POST',f'/api/Files/upload-file?userId={J}&applicationId={A}',raw=raw,ct=ct); chk('upload resume',s==200 and r['fileId'],(s,r)); F=r['fileId']
    s,r=call('GET',f'/api/Files/get-user-files?userId={J}&applicationId={A}'); chk('files of application',len(r)==1,(s,r))
    link=r[0]['filePath']; by(None); s,x=call('GET',r[0]['filePath']); chk('open uploaded file',s==200 and x==b'%PDF-1.4 test',(s,x)); by(J)
    s,r=call('DELETE',f'/api/Files/unlink-file-from-application?applicationId={A}&fileId={F}'); chk('unlink file',s==200,(s,r))
    s,r=call('POST','/api/Application/link-file-to-application',dict(applicationId=A,fileId=F)); chk('link existing file',s==200,(s,r))
    # matching
    s,r=call('POST','/api/MentorMatching/FindMentor',dict(userID=J,gender='Female',mentorRole=False,guidanceType='journey',preferredLanguages=['Hebrew'],preferredCompanies=['Wix'],isLanguageImportant=True,isCompanyImportant=True,isGenderImportant=True)); chk('find mentor',s==200 and M in [x['userID'] for x in r],(s,r))
    s,r=call('POST','/api/Users/confirm',dict(jobSeekerID=J,mentorID=M)); chk('choose mentor',s==200 and r['matchId']>0,(s,r))
    s,r=call('GET',f'/api/MentorMatching/UserMatches/{J}?userType=jobSeeker'); chk('job seeker matches',len(r)==1 and r[0]['MentorID']==M,(s,r)); Y=r[0]['JourneyID']
    by(M); s,r=call('GET',f'/api/MentorMatching/UserMatches/{M}?userType=mentor'); chk('mentor matches',len(r)==1 and r[0]['JobSeekerID']==J,(s,r))
    # sessions
    by(J); s,r=call('POST',f'/api/Session/requestSession/{J}/{M}/{Y}'); chk('request session',s==200,(s,r)); S=r['sessionID']
    s,r=call('POST',f'/api/Session/requestSession/{J}/{M}/{Y}'); chk('second request refused',s==400,(s,r))
    by(M); s,r=call('GET',f'/api/Session/PendingSessionsForMentor/{M}'); chk('pending for mentor',len(r)==1 and r[0]['jobSeekerFirstName']=='Test',(s,r))
    s,r=call('POST',f'/api/session/approve/{S}'); chk('approve',r is True,(s,r))
    when=(d.datetime.now(d.timezone.utc)+d.timedelta(days=2)).strftime('%Y-%m-%dT%H:%M:00.000Z')
    s,r=call('PUT',f'/api/Session/update/{S}?userType=mentor',dict(journeyID=Y,scheduledAt=when,status='scheduled',meetingUrl='https://x.example/1',notes='mentor note')); chk('schedule session',s==200,(s,r))
    s,r=call('GET',f'/api/Session/{S}'); chk('session time round trip (UTC)',str(r).find(when[:16])>0 and 'Z' in str(r.get('scheduledAt')),(s,r))
    s,r=call('GET',f'/api/Session/UpcomingSessionsForMentor/{M}'); chk('upcoming with link',len(r)==1 and r[0]['meetingUrl']=='https://x.example/1',(s,r))
    s,r=call('POST',f'/api/Session/userAddSessions/{J}/{M}?userType=mentor&sessionMode=add',dict(journeyID=Y,scheduledAt=when,status='scheduled',meetingUrl='',notes='n')); chk('mentor adds session',s==200,(s,r)); S2=r['sessionID']
    s,r=call('GET',f'/api/Session/userSessions/{J}/{M}'); chk('sessions list',len(r)==2,(s,r))
    s,r=call('POST',f'/api/Session/{S}/tasks',dict(title='T1',description='',jobSeekerID=J)); chk('add task',s==200,(s,r)); T=r['taskID']
    s,r=call('PUT',f'/api/Session/{S}/tasks/{T}',dict(title='T2',description='x')); chk('edit task',s==200,(s,r))
    by(J); s,r=call('POST','/api/Session/TaskCompletion',dict(taskID=T,jobSeekerID=J,isCompleted=True)); s2,r2=call('GET',f'/api/Session/CompletedTasks?sessionId={S}&jobSeekerId={J}'); chk('complete task',s==200 and r2==[T],(s,r,r2))
    s,r=call('GET',f'/api/Session/TaskProgress/{J}'); chk('task progress',r=={'total':1,'completed':1},(s,r))
    by(M); s,r=call('DELETE',f'/api/Session/{S}/tasks/{T}'); s2,r2=call('GET',f'/api/Session/{S}/tasks'); chk('delete task',s==200 and r2==[],(s,r,r2))
    T3=call('POST',f'/api/Session/{S}/tasks',dict(title='T3',description='',jobSeekerID=J))[1]['taskID']
    by(J); s,r=call('POST',f'/api/Session/feedback?sessionId={S}&submittedBy={J}&rating=4.5&comment=good'); s2,r2=call('GET',f'/api/Session/feedback/{S}/{J}'); chk('feedback',s==200 and r2['rating']==4.5,(s,r,r2))
    raw,ct=form('task.pdf',b'hello','application/pdf')
    s,r=call('POST',f'/api/Files/upload-file?userId={J}&sessionId={S}&saveToFileList=false',raw=raw,ct=ct); s2,r2=call('GET',f'/api/Files/GetSessionFiles?sessionId={S}'); chk('session file upload',s==200 and len(r2['files'])==1,(s,r,r2))
    s,r=call('POST',f'/api/Files/UploadSessionFile?sessionId={S}&saveToFileList=false',dict(FileID=F,UserID=J,FileName='cv test.pdf',FilePath='x',FileType='Resume',UploadedAt=when,IsDefault=False)); chk('attach existing file to session',s==200,(s,r))
    s,r=call('DELETE',f'/api/Files/DeleteSessionFile?sessionId={S}&fileId={F}'); chk('remove session file',s==200,(s,r))
    s,r=call('PUT',f'/api/Session/archive/{S2}'); s2,r2=call('GET',f'/api/Session/userSessions/{J}/{M}'); chk('archive session',s==200 and len(r2)==1,(s,r,r2))
    s,r=call('POST',f'/api/Session/requestSession/{J}/{M}/{Y}'); by(M); s,r=call('POST',f"/api/session/reject/{r['sessionID']}"); chk('reject',r is True,(s,r))
    # offers
    dt=(d.datetime.now()+d.timedelta(days=5)).strftime('%Y-%m-%dT%H:%M:00')
    of=dict(title='Meet',description='',offerType='Group',durationMinutes=60,isOnline=True,location='',meetingLink='',careerFieldIDs=[1],dateTime=dt,maxParticipants=1,MentorUserID=M)
    s,r=call('POST','/api/Mentors/MentorOffer',of); chk('create offer',s==200,(s,r)); O=r['offerId']
    s,r=call('PUT','/api/Mentors/MentorOfferUpdate',{**of,'offerID':O,'title':'Meet 2'}); s2,r2=call('GET',f'/api/Mentors/api/GetAllMentorsOffers?mentorUserId={M}'); chk('edit offer',s==200 and r2[0]['title']=='Meet 2' and r2[0]['dateTime'][:16]==dt[:16],(s,r,r2))
    by(J); s,r=call('GET',f'/api/Mentors/mentorOffersforJS/{J}'); chk('relevant offers',O in [x['offerID'] for x in r],(s,r))
    s,r=call('POST','/api/Users/RegisterToOffer',dict(OfferID=O,UserID=J)); chk('register to offer',r.get('success'),(s,r))
    by(M); s,r=call('POST','/api/Users/RegisterToOffer',dict(OfferID=O,UserID=M)); chk('full offer refused',r.get('success') is False,(s,r))
    by(J); s,r=call('GET',f'/api/Users/MentorOffer/MyRegistrations?userId={J}'); chk('my registrations',len(r)==1,(s,r))
    s,r=call('DELETE',f'/api/Users/{J}/mentorOffers/{O}/unregister'); s2,r2=call('GET',f'/api/Users/MentorOffer/MyRegistrations?userId={J}'); chk('unregister',r2==[],(s,r,r2))
    # security: a signed-in stranger, a user in the wrong role, no sign-in, a forged token
    xe=f'xx{u}@prepwise.test'; signup(xe); s,x=login(xe); X=x['userID']; ids.append(X)
    prof2={**prof,'email':je,'password':'Hacked123'}; raw,ct=form('a.pdf',b'x','application/pdf')
    stranger=[('GET',f'/api/Users?userId={J}'),('GET',f'/api/Users/{J}/Traits'),('GET','/api/users/all'),('PUT',f'/api/Users/{J}',prof2),('PUT',f'/api/Mentors/{M}',{**prof2,'isHr':False}),('DELETE',f'/api/Users/Deletebyid?userid={J}'),
      ('POST','/api/Users/traits',{**tr,'userId':J}),('POST','/api/Users/confirm',dict(jobSeekerID=J,mentorID=M)),('GET',f'/api/Users/MentorOffer/MyRegistrations?userId={J}'),('POST','/api/Users/RegisterToOffer',dict(OfferID=O,UserID=J)),('DELETE',f'/api/Users/{J}/mentorOffers/{O}/unregister'),
      ('GET','/api/Application'),('POST','/api/Application/link-file-to-application',dict(applicationId=A,fileId=F)),('GET',f'/api/JobSeekers/{J}/applications'),('GET',f'/api/JobSeekers/{J}/applications/{A}'),('POST',f'/api/JobSeekers/{J}/applications',app),('PUT',f'/api/JobSeekers/{J}/applications/{A}',app),
      ('POST',f'/api/JobSeekers/{J}/applications/{A}/contacts',dict(contactName='x',contactEmail='',contactPhone='',contactNotes='')),('PUT',f'/api/JobSeekers/{J}/applications/{A}/contacts/1',dict(contactName='x',contactEmail='',contactPhone='',contactNotes='')),('PUT',f'/api/JobSeekers/updateStatus/{J}/{A}','x'),('PUT',f'/api/JobSeekers/unarchiveById/{J}/{A}'),('DELETE',f'/api/JobSeekers/deleteById/{J}/{A}'),('DELETE',f'/api/JobSeekers/deleteContact/{J}/applications/{A}/contacts/1'),
      ('GET',f'/api/Files/get-user-files?userId={J}'),('GET',f'/api/Files/GetSessionFiles?sessionId={S}'),('DELETE',f'/api/Files/delete-user-file?userId={J}&fileId={F}'),('DELETE',f'/api/Files/unlink-file-from-application?applicationId={A}&fileId={F}'),('DELETE',f'/api/Files/DeleteSessionFile?sessionId={S}&fileId={F}'),
      ('POST',f'/api/Files/upload-file?userId={J}',None,raw,ct),('POST',f'/api/Files/upload-file?userId={X}&applicationId={A}',None,raw,ct),('POST',f'/api/Files/upload-file?userId={X}&sessionId={S}',None,raw,ct),('POST',f'/api/Files/UploadSessionFile?sessionId={S}&saveToFileList=false',dict(FileID=F,UserID=X,FileName='a',FilePath='x',FileType='Resume')),
      ('GET',f'/api/MentorMatching/UserMatches/{J}?userType=jobSeeker'),('POST','/api/MentorMatching/FindMentor',dict(userID=J,gender='Female',mentorRole=False,guidanceType='journey',preferredLanguages=[],preferredCompanies=[],isLanguageImportant=False,isCompanyImportant=False,isGenderImportant=False)),
      *[('GET','/api/MentorMatching/'+q) for q in ('export-feature-data','get-graphs/45','get-latest-version','get-all-versions','is-version-imported/45','get-active-version')],('POST','/api/MentorMatching/set-active-version/44'),('POST','/api/MentorMatching/import-weights/45'),('POST','/api/MentorMatching/run-analysis',None,raw,ct),
      ('GET',f'/api/Session/userSessions/{J}/{M}'),('POST',f'/api/Session/userAddSessions/{J}/{M}?userType=jobSeeker&sessionMode=add',dict(journeyID=Y,status='scheduled')),('POST',f'/api/Session/requestSession/{J}/{M}/{Y}'),('GET',f'/api/Session/PendingSessionsForMentor/{M}'),('GET',f'/api/Session/UpcomingSessionsForMentor/{M}'),('POST',f'/api/Session/approve/{S}'),('POST',f'/api/Session/reject/{S}'),
      ('GET',f'/api/Session/{S}'),('PUT',f'/api/Session/update/{S}?userType=jobSeeker',dict(journeyID=Y,status='x')),('GET',f'/api/Session/feedback/{S}/{J}'),('POST',f'/api/Session/feedback?sessionId={S}&submittedBy={J}&rating=1'),('GET',f'/api/Session/{S}/tasks'),('POST',f'/api/Session/{S}/tasks',dict(title='x',jobSeekerID=J)),('PUT',f'/api/Session/{S}/tasks/{T3}',dict(title='x')),('DELETE',f'/api/Session/{S}/tasks/{T3}'),('POST','/api/Session/TaskCompletion',dict(taskID=T3,jobSeekerID=X,isCompleted=True)),
      ('GET',f'/api/Session/CompletedTasks?sessionId={S}&jobSeekerId={J}'),('GET',f'/api/Session/TaskProgress/{J}'),('PUT',f'/api/Session/archive/{S}'),('POST','/api/Mentors/MentorOffer',{**of,'MentorUserID':X}),('PUT','/api/Mentors/MentorOfferUpdate',{**of,'offerID':O}),('DELETE',f'/api/Mentors/MentorOffer/{O}'),('GET',f'/api/Mentors/mentorOffersforJS/{J}')]
    by(X); wrong=[(c[0],c[1],s) for c in stranger for s in [call(*c)[0]] if s!=403]; chk(f'a stranger is refused ({len(stranger)} requests)',not wrong,wrong)
    by(None); wrong=[(c[0],c[1],s) for c in stranger for s in [call(*c)[0]] if s!=401]; chk('the same requests without signing in are refused',not wrong,wrong)
    paths=call('GET','/swagger/v1/swagger.json')[1]['paths']; free={('/api/Users','post'),('/api/Mentors','post'),('/api/Users/SearchUser','post'),('/api/Mentors/companies','get'),('/api/Files/open/{fileId}','get')}
    import re; ops=[(m.upper(),re.sub(r'\{.*?\}','0',q)) for q,o in paths.items() for m in o if (q,m) not in free]
    wrong=[(m,q,s) for m,q in ops for s in [call(m,q)[0]] if s!=401]; chk(f'every address on the server needs sign-in ({len(ops)})',not wrong and len(ops)>60,wrong)
    by(J); chk('job seeker cannot approve',call('POST',f'/api/Session/approve/{S}')[0]==403); chk('job seeker sees the matched mentor',call('GET',f'/api/Users?userId={M}')[0]==200); chk('job seeker is not admin',call('GET','/api/users/all')[0]==403)
    chk('note cannot be written as the mentor',call('PUT',f'/api/Session/update/{S}?userType=mentor',dict(journeyID=Y,status='scheduled',notes='x'))[0]==400)
    by(M); chk('mentor sees the matched job seeker',call('GET',f'/api/Users?userId={J}')[0]==200); chk('mentor cannot see applications',call('GET',f'/api/JobSeekers/{J}/applications')[0]==403)
    by(None); s,x=call('GET',link.replace(f'/open/{F}',f'/open/{F+1}')); chk('file link works for one file only',s==403,s); s,x=call('GET',re.sub('expires=\\d+','expires=9999999999',link)); chk('file link cannot be extended',s==403,s)
    import base64; b64=lambda x:base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
    good=tok[J].split('.'); pay=json.loads(base64.urlsafe_b64decode(good[1]+'==')); tok['none']=b64(dict(alg='none',typ='JWT'))+'.'+good[1]+'.'; tok['other']=good[0]+'.'+b64({**pay,'uid':str(AD)})+'.'+good[2]
    for x in ('none','other'): by(x); chk(f'forged token refused ({x})',call('GET','/api/users/all')[0]==401)
    by(J); s,r=call('GET',f'/api/Users?userId={J}'); mine={k:r[k] for k in ('firstName','lastName','email','experience','facebookLink','careerField','roles','language','picture','isMentor','company')}; mine.update(linkedinLink='',gender='',mentoringType='')
    s,x=call('PUT',f'/api/Users/{J}',{**mine,'password':''}); chk('empty password keeps the old one',s==200 and login(je)[0]==200,(s,x))
    s,x=call('PUT',f'/api/Users/{J}',{**mine,'password':'New12345'}); chk('password change signs out old tokens',s==200 and call('GET',f'/api/Users?userId={J}')[0]==401,(s,x)); chk('old password refused',login(je)[0]==401); chk('new password works',login(je,'New12345')[0]==200)
    by(M)
    s,r=call('DELETE',f'/api/Mentors/MentorOffer/{O}'); chk('delete offer',s==204,(s,r))
    # admin (read only here)
    by(AD)
    s,r=call('GET','/api/MentorMatching/get-all-versions'); chk('weight versions',s==200 and r['versions'],(s,r))
    s,r=call('GET',f"/api/MentorMatching/get-graphs/{r['versions'][0]}"); chk('graphs',s==200 and r['graphList'],(s,str(r)[:200]))
    s,r=call('GET','/api/MentorMatching/get-active-version'); chk('active version',s==200 and r['activeVersion']>0,(s,r))
    s,r=call('GET','/api/MentorMatching/export-feature-data'); chk('features csv',s==200 and b'Success' in r,(s,r))
    by(J); s,r=call('GET','/api/Users/FirebaseToken'); fb=json.loads(base64.urlsafe_b64decode(r['token'].split('.')[1]+'==')) if s==200 else {}
    chk('firebase token is of the signed-in user',s==404 or (fb['uid']==str(J) and fb['claims']==dict(userId=J,mail=je.lower())),(s,fb.get('uid')))
    by(J); s,r=call('POST','/api/Gemini/chat',dict(text='Say hello')); chk('gemini chat',s==200 and r['text'],(s,r))
    # career chat
    s,r=call('GET','/api/Onboarding/status'); chk('career chat not done yet',s==200 and not r['completed'] and not r['inProgress'] and r['titles']==[],(s,r))
    s,r=call('POST','/api/Onboarding/start'); C=r['sessionId']; chk('career chat opens in Hebrew for a Hebrew speaker',s==200 and len(r['messages'])==1 and 'היי Test' in r['messages'][0]['text'],(s,r))
    say=lambda t:call('POST',f'/api/Onboarding/{C}/message',dict(text=t))
    s,r=say('I finished a computer science degree and I have worked for 3 years as a data analyst with SQL and Python'); chk('career chat answers in the language of the user',s==200 and r['reply'] and not re.search('[א-ת]',r['reply']),(s,r))
    n=1
    while s==200 and not r['suggestedTitles'] and n<6: n+=1; s,r=say('I enjoy finding patterns in data and explaining them. I want a similar job. Please suggest titles now')
    T=r.get('suggestedTitles') or []; chk('career chat suggests titles',0<len(T)<=3 and all(x['title'] and x['reason'] for x in T),(s,r))
    s,r=call('POST','/api/Onboarding/start'); chk('career chat continues where it stopped',r['sessionId']==C and len(r['messages'])==1+2*n and r['messages'][-1]['suggestedTitles']==T and call('GET','/api/Onboarding/status')[1]['inProgress'],(s,r))
    s,r=call('POST',f'/api/Onboarding/{C}/title',dict(text='Head nurse')); chk('title from another profession has no role',s==200 and r['role'] is None,(s,r))
    s,r=call('POST',f'/api/Onboarding/{C}/title',dict(text='מפתחת פרונט')); chk('Hebrew title gets a role',s==200 and (r['role'],r['careerField'])==('Front-End Developer','Software Development'),(s,r))
    ti=lambda t,r=None,p=False:dict(title=t,role=r,isPrimary=p)
    good=[ti(T[0]['title'],'Data Analyst',True),ti('My own title','Front-End Developer'),ti('Head nurse')]
    save=lambda t,e=None:call('POST',f'/api/Onboarding/{C}/confirm',dict(titles=t,experience=e))[0]
    wrong=[x for x in ([],good+[ti('x')],[ti('x')],[ti('x',p=True),ti('y',p=True)],[ti('x','Astronaut',True)],[ti('x',p=True),ti('X')],[ti(' ',p=True)],[ti('x'*101,p=True)]) if save(x)!=400]; chk('wrong titles are refused',not wrong and save(good,'99')==400,wrong)
    chk('empty and long messages are refused',[say(t)[0] for t in ('',' ','x'*1501)]==[400]*3)
    # CV
    cvs=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs','sample-cv')
    def cv(name,content):
        raw,ct=form(name,content,'application/octet-stream'); return call('POST',f'/api/Onboarding/{C}/cv',raw=raw,ct=ct,t=120)
    s,r=cv('cv.pdf',open(os.path.join(cvs,'sample-cv-en.pdf'),'rb').read()); V=r.get('cv') or {}
    chk('PDF CV is read',s==200 and [(x['company'],x['years']) for x in V['experience']]==[('Orange Grove Retail','2022-2024'),('Blue Line Telecom','2018-2019')] and 'SQL' in V['tools'] and len(V['education'])==1 and r['reply'],(s,r))
    chk('no personal details are taken from the CV',not re.search('maya|levi|example|050',json.dumps(r).lower()),r)
    s,r=cv('cv.docx',open(os.path.join(cvs,'sample-cv-he.docx'),'rb').read()); chk('Hebrew Word CV is read',s==200 and r['cv']['experience'][0]['years']=='2023-2024' and 'Selenium' in r['cv']['tools'],(s,r))
    bad_files=[cv('a',x) for x in (b'I am a developer '*30,b'%PDF-1.4 nothing here',b'%PDF-'+b'0'*(5*1024*1024+1))]; chk('wrong files are refused',[(s,r.get('code')) for s,r in bad_files]==[(400,'type'),(400,'unreadable'),(400,'size')],bad_files)
    s,r=call('POST',f'/api/Onboarding/{C}/cv/correct',dict(cv=V,text='I left Orange Grove Retail in 2025, not 2024')); chk('CV details are corrected',s==200 and '2025' in r['cv']['experience'][0]['years'] and r['cv']['education']==V['education'] and set(r['cv']['tools'])==set(V['tools']),(s,r)); V=r.get('cv') or V
    before=len(call('POST','/api/Onboarding/start')[1]['messages'])
    confirm=lambda v:call('POST',f'/api/Onboarding/{C}/cv/confirm',dict(fileName='my cv.pdf',cv=v))
    chk('an empty CV is not saved',confirm({})[0]==400 and confirm(None)[0]==400)
    s,r=confirm(V); chk('approved CV is saved',s==200 and r['reply'] and len(call('POST','/api/Onboarding/start')[1]['messages'])==before+2,(s,r))
    s,r=say('Which company did I work for last, according to my CV? Answer with its name'); chk('the chat knows the approved CV',s==200 and 'orange' in r['reply'].lower(),(s,r))
    by(X); chk('a stranger cannot use the CV of the chat',[cv('cv.pdf',b'%PDF-1.4')[0],call('POST',f'/api/Onboarding/{C}/cv/correct',dict(cv=V,text='x'))[0],confirm(V)[0]]==[403]*3); by(J)
    by(X); chk('a stranger cannot use the chat',[call('POST',f'/api/Onboarding/{C}/{q}',b)[0] for q,b in (('message',dict(text='x')),('title',dict(text='x')),('confirm',dict(titles=good)))]==[403]*3)
    by(M); chk('mentors have no career chat',call('POST','/api/Onboarding/start')[0]==403); by(J)
    chk('approve titles',save(good,'2-4')==200); s,r=call('GET','/api/Onboarding/status'); chk('approved titles are saved',r['completed'] and [(x['title'],x['source'],x['isPrimary']) for x in r['titles']]==[(T[0]['title'],'bot',True),('Head nurse','manual',False),('My own title','manual',False)],(s,r))
    s,r=call('GET',f'/api/Users?userId={J}'); chk('the profile is filled from the approved titles',r['careerField']==['Data & AI'] and r['roles']==['Data Analyst'] and '(2-4 years)' in r['experience'] and sorted(r['language'])==['English','Hebrew'],(s,r))
    chk('a finished chat is closed',save(good)==403 and say('x')[0]==403)
    s,r=call('DELETE',f'/api/Files/delete-user-file?userId={J}&fileId={F}'); chk('delete user file',s==200,(s,r))
except Exception as e: chk('script finished',False,repr(e)+' line '+str(e.__traceback__.tb_lineno))
finally:
    by(AD)
    folder=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','prepWiseServer','uploadedFiles','userFiles'); had=len(os.listdir(folder))
    for i in ids: call('DELETE',f'/api/Users/Deletebyid?userid={i}')
    chk('files are deleted with their user',len(os.listdir(folder))<had)
    al=[x['userID'] for x in call('GET','/api/users/all')[1]]; chk('delete users',not set(ids)&set(al))
print(f'\n{ok} passed, {bad} failed')
