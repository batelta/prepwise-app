"""End-to-end check of the local PrepWise server. Creates its own users and removes them.  Run: python api_test.py"""
import json,time,sys,uuid,datetime as d,urllib.request,urllib.error
sys.stdout.reconfigure(encoding='utf-8')
B='http://127.0.0.1:5062'; ok=bad=0
def call(m,p,b=None,raw=None,ct='application/json',t=60):
    data=raw if raw is not None else (json.dumps(b).encode() if b is not None else None)
    r=urllib.request.Request(B+p,data=data,method=m,headers={'Content-Type':ct} if data is not None else {})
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
def login(e,p='Abc12345'): return call('POST','/api/Users/SearchUser',base(UserId=0,Email=e,Password=p))
ids=[]
try:
    s,r=signup(je); chk('sign up job seeker',s==200,(s,r))
    s,r=call('POST','/api/Mentors',base(Email=me,IsMentor=True,Experience="I have extensive experience and lead projects. (8+ years)",MentoringType='Journey ',IsHr=False,Gender='Female')); chk('sign up mentor',s==200,(s,r))
    s,j=login(je); chk('job seeker login',s==200 and j['email']==je,(s,j)); J=j['userID']; ids.append(J)
    s,m=login(me); chk('mentor login',s==200 and m['isMentor'],(s,m)); M=m['userID']; ids.append(M)
    s,r=login(je,'wrong'); chk('wrong password refused',s!=200 or not (isinstance(r,dict) and r.get('userID')),(s,r))
    s,r=signup(je); s2,al=call('GET','/api/users/all'); chk('duplicate email refused',sum(x['email']==je for x in al)==1,(s,r))
    s,r=call('GET',f'/api/Users?userId={M}'); chk('mentor details',r['roles']==['Front-End Developer'] and r['company']==['Wix'] and r['language']==['English','Hebrew'],r)
    prof={k:r[k] for k in ('firstName','lastName','email','password','experience','facebookLink','careerField','roles','language','picture','isMentor','company','gender','mentoringType')}; prof['linkedinLink']=''; prof['lastName']='Changed'
    s,x=call('PUT',f'/api/Users/{M}',prof); s2,r2=call('GET',f'/api/Users?userId={M}'); chk('edit profile',s==200 and r2['lastName']=='Changed' and r2['mentoringType']=='Journey',(s,x,r2))
    tr=dict(socialStyle='Introvert',guidanceStyle='Structured',communicationStyle='Calm',learningStyle='StepByStep',jobExperienceLevel='Beginner')
    s,r=call('POST','/api/Users/traits',{**tr,'userId':J}); s2,_=call('POST','/api/Users/traits',{**tr,'userId':M}); chk('save questionnaire',s==200==s2,(s,r))
    s,r=call('GET',f'/api/Users/{J}/Traits'); chk('read questionnaire',s==200,(s,r))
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
    s,x=call('GET',urllib.request.quote(r[0]['filePath'])); chk('open uploaded file',s==200 and x==b'%PDF-1.4 test',(s,x))
    s,r=call('DELETE',f'/api/Files/unlink-file-from-application?applicationId={A}&fileId={F}'); chk('unlink file',s==200,(s,r))
    s,r=call('POST','/api/Application/link-file-to-application',dict(applicationId=A,fileId=F)); chk('link existing file',s==200,(s,r))
    # matching
    s,r=call('POST','/api/MentorMatching/FindMentor',dict(userID=J,gender='Female',mentorRole=False,guidanceType='journey',preferredLanguages=['Hebrew'],preferredCompanies=['Wix'],isLanguageImportant=True,isCompanyImportant=True,isGenderImportant=True)); chk('find mentor',s==200 and M in [x['userID'] for x in r],(s,r))
    s,r=call('POST','/api/Users/confirm',dict(jobSeekerID=J,mentorID=M)); chk('choose mentor',s==200 and r['matchId']>0,(s,r))
    s,r=call('GET',f'/api/MentorMatching/UserMatches/{J}?userType=jobSeeker'); chk('job seeker matches',len(r)==1 and r[0]['MentorID']==M,(s,r)); Y=r[0]['JourneyID']
    s,r=call('GET',f'/api/MentorMatching/UserMatches/{M}?userType=mentor'); chk('mentor matches',len(r)==1 and r[0]['JobSeekerID']==J,(s,r))
    # sessions
    s,r=call('POST',f'/api/Session/requestSession/{J}/{M}/{Y}'); chk('request session',s==200,(s,r)); S=r['sessionID']
    s,r=call('POST',f'/api/Session/requestSession/{J}/{M}/{Y}'); chk('second request refused',s==400,(s,r))
    s,r=call('GET',f'/api/Session/PendingSessionsForMentor/{M}'); chk('pending for mentor',len(r)==1 and r[0]['jobSeekerFirstName']=='Test',(s,r))
    s,r=call('POST',f'/api/session/approve/{S}'); chk('approve',r is True,(s,r))
    when=(d.datetime.utcnow()+d.timedelta(days=2)).strftime('%Y-%m-%dT%H:%M:00.000Z')
    s,r=call('PUT',f'/api/Session/update/{S}?userType=mentor',dict(journeyID=Y,scheduledAt=when,status='scheduled',meetingUrl='https://x.example/1',notes='mentor note')); chk('schedule session',s==200,(s,r))
    s,r=call('GET',f'/api/Session/{S}'); chk('session time round trip (UTC)',str(r).find(when[:16])>0 and 'Z' in str(r.get('scheduledAt')),(s,r))
    s,r=call('GET',f'/api/Session/UpcomingSessionsForMentor/{M}'); chk('upcoming with link',len(r)==1 and r[0]['meetingUrl']=='https://x.example/1',(s,r))
    s,r=call('POST',f'/api/Session/userAddSessions/{J}/{M}?userType=mentor&sessionMode=add',dict(journeyID=Y,scheduledAt=when,status='scheduled',meetingUrl='',notes='n')); chk('mentor adds session',s==200,(s,r)); S2=r['sessionID']
    s,r=call('GET',f'/api/Session/userSessions/{J}/{M}'); chk('sessions list',len(r)==2,(s,r))
    s,r=call('POST',f'/api/Session/{S}/tasks',dict(title='T1',description='',jobSeekerID=J)); chk('add task',s==200,(s,r)); T=r['taskID']
    s,r=call('PUT',f'/api/Session/{S}/tasks/{T}',dict(title='T2',description='x')); chk('edit task',s==200,(s,r))
    s,r=call('POST','/api/Session/TaskCompletion',dict(taskID=T,jobSeekerID=J,isCompleted=True)); s2,r2=call('GET',f'/api/Session/CompletedTasks?sessionId={S}&jobSeekerId={J}'); chk('complete task',s==200 and r2==[T],(s,r,r2))
    s,r=call('GET',f'/api/Session/TaskProgress/{J}'); chk('task progress',r=={'total':1,'completed':1},(s,r))
    s,r=call('DELETE',f'/api/Session/{S}/tasks/{T}'); s2,r2=call('GET',f'/api/Session/{S}/tasks'); chk('delete task',s==200 and r2==[],(s,r,r2))
    s,r=call('POST',f'/api/Session/feedback?sessionId={S}&submittedBy={J}&rating=4.5&comment=good'); s2,r2=call('GET',f'/api/Session/feedback/{S}/{J}'); chk('feedback',s==200 and r2['rating']==4.5,(s,r,r2))
    raw,ct=form('task.pdf',b'hello','application/pdf')
    s,r=call('POST',f'/api/Files/upload-file?userId={J}&sessionId={S}&saveToFileList=false',raw=raw,ct=ct); s2,r2=call('GET',f'/api/Files/GetSessionFiles?sessionId={S}'); chk('session file upload',s==200 and len(r2['files'])==1,(s,r,r2))
    s,r=call('POST',f'/api/Files/UploadSessionFile?sessionId={S}&saveToFileList=false',dict(FileID=F,UserID=J,FileName='cv test.pdf',FilePath='x',FileType='Resume',UploadedAt=when,IsDefault=False)); chk('attach existing file to session',s==200,(s,r))
    s,r=call('DELETE',f'/api/Files/DeleteSessionFile?sessionId={S}&fileId={F}'); chk('remove session file',s==200,(s,r))
    s,r=call('PUT',f'/api/Session/archive/{S2}'); s2,r2=call('GET',f'/api/Session/userSessions/{J}/{M}'); chk('archive session',s==200 and len(r2)==1,(s,r,r2))
    s,r=call('POST',f'/api/Session/requestSession/{J}/{M}/{Y}'); s,r=call('POST',f"/api/session/reject/{r['sessionID']}"); chk('reject',r is True,(s,r))
    # offers
    dt=(d.datetime.now()+d.timedelta(days=5)).strftime('%Y-%m-%dT%H:%M:00')
    of=dict(title='Meet',description='',offerType='Group',durationMinutes=60,isOnline=True,location='',meetingLink='',careerFieldIDs=[1],dateTime=dt,maxParticipants=1,MentorUserID=M)
    s,r=call('POST','/api/Mentors/MentorOffer',of); chk('create offer',s==200,(s,r)); O=r['offerId']
    s,r=call('PUT','/api/Mentors/MentorOfferUpdate',{**of,'offerID':O,'title':'Meet 2'}); s2,r2=call('GET',f'/api/Mentors/api/GetAllMentorsOffers?mentorUserId={M}'); chk('edit offer',s==200 and r2[0]['title']=='Meet 2' and r2[0]['dateTime'][:16]==dt[:16],(s,r,r2))
    s,r=call('GET',f'/api/Mentors/mentorOffersforJS/{J}'); chk('relevant offers',O in [x['offerID'] for x in r],(s,r))
    s,r=call('POST','/api/Users/RegisterToOffer',dict(OfferID=O,UserID=J)); chk('register to offer',r.get('success'),(s,r))
    s,r=call('POST','/api/Users/RegisterToOffer',dict(OfferID=O,UserID=ids[1])); chk('full offer refused',r.get('success') is False,(s,r))
    s,r=call('GET',f'/api/Users/MentorOffer/MyRegistrations?userId={J}'); chk('my registrations',len(r)==1,(s,r))
    s,r=call('DELETE',f'/api/Users/{J}/mentorOffers/{O}/unregister'); s2,r2=call('GET',f'/api/Users/MentorOffer/MyRegistrations?userId={J}'); chk('unregister',r2==[],(s,r,r2))
    s,r=call('DELETE',f'/api/Mentors/MentorOffer/{O}'); chk('delete offer',s==204,(s,r))
    # admin (read only here)
    s,r=call('GET','/api/MentorMatching/get-all-versions'); chk('weight versions',s==200 and r['versions'],(s,r))
    s,r=call('GET',f"/api/MentorMatching/get-graphs/{r['versions'][0]}"); chk('graphs',s==200 and r['graphList'],(s,str(r)[:200]))
    s,r=call('GET','/api/MentorMatching/get-active-version'); chk('active version',s==200 and r['activeVersion']>0,(s,r))
    s,r=call('GET','/api/MentorMatching/export-feature-data'); chk('features csv',s==200 and b'Success' in r,(s,r))
    s,r=call('POST','/api/Gemini/chat',dict(text='Say hello')); chk('gemini chat',s==200 and r['text'],(s,r))
    s,r=call('DELETE',f'/api/Files/delete-user-file?userId={J}&fileId={F}'); chk('delete user file',s==200,(s,r))
except Exception as e: chk('script finished',False,repr(e)+' line '+str(e.__traceback__.tb_lineno))
finally:
    for i in ids: call('DELETE',f'/api/Users/Deletebyid?userid={i}')
    al=[x['userID'] for x in call('GET','/api/users/all')[1]]; chk('delete users',not set(ids)&set(al))
print(f'\n{ok} passed, {bad} failed')
